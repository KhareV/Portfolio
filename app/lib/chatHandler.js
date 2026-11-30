// Framework-agnostic implementation of POST /api/chat. The Next.js route in
// app/api/chat/route.jsx wires in env, prompt and the shared rate limiter;
// unit tests inject a mock fetch so the real Groq API is never called.

import {
  CHAT_ERRORS,
  MAX_CHAT_BODY_BYTES,
  MAX_QUESTION_CHARS,
  exceedsContentLength,
  getClientKey,
  parseChatPayload,
  readBodyWithLimit,
} from "./chatValidation.js";

export const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
// gpt-oss reasons before it answers. Low effort keeps replies near a second,
// and the reasoning text is not returned, so it never reaches max_tokens' share.
const reasoningOptions = (model) =>
  /^openai\/gpt-oss/.test(model)
    ? { reasoning_effort: "low", include_reasoning: false }
    : {};
export const GROQ_TIMEOUT_MS = 15000;
// Longest rate-limit wait worth sitting through before answering from the fallback.
const MAX_RETRY_WAIT_S = 6;
export const CHAT_SOURCE_HEADER = "x-chat-source";

export const escapeHtml = (input) => {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

// The model writes Markdown. Render the handful of shapes it produces
// (paragraphs, section headings, bullet and numbered lists, "Label – detail"
// items, pipe tables, links) as a small, fixed set of tags. Every piece of model
// text is escaped before it is wrapped, so no model output becomes markup.
const URL_OR_EMAIL =
  /\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]|\b[\w.%+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi;
const HEADING = /^\s*#{1,6}\s+(.+?)\s*#*\s*$/;
const BOLD_LINE = /^\s*\*\*([^*]+?)\*\*\s*:?\s*$/;
const BULLET = /^\s*[-*•‣]\s+(.*)$/;
const NUMBERED = /^\s*\d{1,2}[.)]\s+(.*)$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_RULE = /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*(:?-{2,}:?)?\s*\|?\s*$/;
const DASH_LABEL = /^([^–—:*]{2,48}?)\s+[–—-]\s+(.+)$/;
const COLON_LABEL = /^([^:/*]{2,32}):\s+(.+)$/;

// The voice's party tricks ("say it in red", "talk really loud"): a small,
// fixed vocabulary of styles the model may ask for as {{red,big:text}}. Only
// listed names become classes, and the text inside is already escaped.
const FX = new Set([
  "red", "green", "blue", "purple", "orange", "pink", "teal", "gold", "indigo",
  "big", "loud", "small", "bold", "italic", "foil", "stamp", "mono", "spaced",
  "underline", "highlight", "tilt", "strike",
]);
const styled = (safe) =>
  safe.replace(/\{\{([a-z]+(?:\s*[,+ ]\s*[a-z]+)*)\s*:\s*(.+?)\}\}/g, (whole, names, text) => {
    const classes = names.split(/[\s,+]+/).filter((name) => FX.has(name));
    return classes.length
      ? `<span class="${["ask-fx", ...classes.map((name) => `ask-fx-${name}`)].join(" ")}">${text}</span>`
      : text;
  });

const emphasis = (safe) =>
  styled(safe)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*(?!\s)([^*]+?)\*(?!\w)/g, "$1<em>$2</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");

const inline = (raw) => {
  let html = "",
    last = 0;
  for (const match of raw.matchAll(URL_OR_EMAIL)) {
    const [text] = match;
    const web = /^https?:/i.test(text);
    const href = web ? text : `mailto:${text}`;
    const label = web ? text.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "") : text;
    html += emphasis(escapeHtml(raw.slice(last, match.index)));
    html += `<a href="${escapeHtml(href)}"${web ? ' target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(label)}</a>`;
    last = match.index + text.length;
  }
  return html + emphasis(escapeHtml(raw.slice(last)));
};

// "MedWE – telemedicine…" or "Email: …" lead with their label.
const item = ([first, ...more]) => {
  const plain = !first.startsWith("**");
  const split = plain && (first.match(DASH_LABEL) || first.match(COLON_LABEL));
  const head = split
    ? `<span class="ask-label">${inline(split[1].trim())}</span> ${inline(split[2])}`
    : inline(first);
  const notes = more.map((line) => `<span class="ask-sub">${inline(line)}</span>`).join("");
  return `<li>${head}${notes}</li>`;
};

// Longest phrase still set as a tag ("Zero-Knowledge proof concepts").
const TAG_MAX = 44;
// "**Frontend** – React, Next.js" / "Databases: MongoDB, SQL": a labelled list.
const SPEC_LINE =
  /^\s*(?:[-*•‣]\s+)?(?:\*\*([^*]{2,34}?)\*\*\s*:?|([^:–—*|]{2,32}?)\s*:)\s*(?:[–—-]\s+)?(.+)$/;
const listParts = (value) =>
  value.split(/,\s*(?![^()]*\))/).map((part) => part.trim().replace(/\.$/, "")).filter(Boolean);
const specLine = (line) => {
  const match = line.match(SPEC_LINE);
  if (!match) return null;
  const parts = listParts(match[3]);
  return parts.length > 1 && parts.every((part) => part.length <= TAG_MAX)
    ? { label: (match[1] || match[2]).trim().replace(/:$/, ""), value: match[3] }
    : null;
};

const cells = (row) =>
  row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());

// Comma lists of short names read as a tray of tags; anything else stays prose.
const tags = (cell) => {
  const parts = listParts(cell);
  return parts.length > 1 && parts.every((part) => part.length <= TAG_MAX)
    ? `<span class="ask-tags">${parts.map((part) => `<span class="ask-tag">${inline(part)}</span>`).join("")}</span>`
    : inline(cell);
};

// A pipe table becomes a specimen: each column name beside its values.
const table = (rows) => {
  const [header, ...body] = rows;
  if (!body.length) return `<p>${tags(header.join(", "))}</p>`;
  return body
    .map(
      (row) =>
        `<dl class="ask-spec">${header
          .map((name, i) => (row[i] ? `<dt>${inline(name)}</dt><dd>${tags(row[i])}</dd>` : ""))
          .join("")}</dl>`,
    )
    .join("");
};

export const formatAnswer = (answer) => {
  const lines = String(answer).replace(/\r\n?/g, "\n").trim().split("\n");
  const html = [];
  let paragraph = [];
  let list = null;
  const endParagraph = () => {
    if (paragraph.length) html.push(`<p>${paragraph.map(inline).join("<br>")}</p>`);
    paragraph = [];
  };
  const endList = () => {
    if (list) html.push(`<${list.tag}>${list.items.map(item).join("")}</${list.tag}>`);
    list = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) {
      endParagraph();
      endList();
      continue;
    }
    if (TABLE_ROW.test(line)) {
      endParagraph();
      endList();
      const rows = [];
      for (; i < lines.length && TABLE_ROW.test(lines[i]); i++) {
        if (!TABLE_RULE.test(lines[i])) rows.push(cells(lines[i]));
      }
      i--;
      if (rows.length) html.push(table(rows));
      continue;
    }
    // Two or more labelled lists in a row read as one specimen of tags.
    const run = [];
    for (let j = i; j < lines.length; j++) {
      const spec = lines[j].trim() && specLine(lines[j]);
      if (!spec) break;
      run.push(spec);
    }
    if (run.length > 1) {
      endParagraph();
      endList();
      html.push(
        `<dl class="ask-spec">${run.map(({ label, value }) => `<dt>${inline(label)}</dt><dd>${tags(value)}</dd>`).join("")}</dl>`,
      );
      i += run.length - 1;
      continue;
    }
    const heading = line.match(HEADING) || line.match(BOLD_LINE);
    if (heading) {
      endParagraph();
      endList();
      html.push(`<h4>${inline(heading[1].replace(/:$/, ""))}</h4>`);
      continue;
    }
    const bullet = line.match(BULLET),
      numbered = !bullet && line.match(NUMBERED);
    if (bullet || numbered) {
      endParagraph();
      const tag = bullet ? "ul" : "ol";
      if (list?.tag !== tag) {
        endList();
        list = { tag, items: [] };
      }
      list.items.push([(bullet || numbered)[1].trim()]);
      continue;
    }
    // A line straight after a list item (dates, a second sentence) belongs to it.
    if (list) list.items[list.items.length - 1].push(line.trim());
    else paragraph.push(line.trim());
  }
  endParagraph();
  endList();
  return `<div class="ask-md">${html.join("")}</div>`;
};

export function getFallbackResponse(question) {
  // Used when the model is unreachable: the same voice, with the emoji
  // openers these canned replies have always had.
  const responseMap = {
    hello: "👋 hey there!\nwhat do you want to know? projects, skills, walmart, or how to reach me.",
    "who are you":
      "🤖 i'm vedant's ai, the version of me that answers on this site.\nask about my projects, skills, or experience.",
    "who r u": "hey! 👋 i'm vedant's virtual assistant. i chat about his projects, skills, and background, in his casual style.",
    "what projects":
      "🚀 the ones i'd show you first:\n- MedWE – telemedicine and medicine delivery (SIH finalist)\n- SkillBridge – education lending on ethereum smart contracts\n- Voyageur – ai travel recommendations\n- PropertyDhundo – real estate marketplace with price prediction",
    contact:
      "📬 let's talk.\n- Email: kharevedant05@gmail.com\n- LinkedIn: https://www.linkedin.com/in/kharevedant05",
    walmart:
      "i did the sparkplug internship at Walmart Global Tech (May 2026 - Jul 2026), and i'm joining full-time as a software development engineer in Jan 2027.",
    default:
      "✨ hey there! i'm vedant's ai. ask me about:\n- my projects and hackathons\n- skills and experience\n- walmart\n- how to get in touch",
  };

  let answer = responseMap.default;
  const normalizedQuestion = question.toLowerCase();

  Object.keys(responseMap).forEach((key) => {
    if (normalizedQuestion.includes(key)) {
      answer = responseMap[key];
    }
  });

  return formatAnswer(answer);
}

const jsonError = (status, error, extraHeaders) =>
  Response.json({ error }, { status, headers: extraHeaders });

const answerResponse = (answer, source) =>
  Response.json(
    { answer, source },
    { status: 200, headers: { [CHAT_SOURCE_HEADER]: source } },
  );

class UpstreamError extends Error {
  constructor(reason) {
    super(reason);
    this.name = "UpstreamError";
  }
}

export const createChatHandler = ({
  apiKey,
  model = DEFAULT_GROQ_MODEL,
  getPrompt,
  fetchImpl = (...args) => fetch(...args),
  rateLimiter,
  timeoutMs = GROQ_TIMEOUT_MS,
  maxBodyBytes = MAX_CHAT_BODY_BYTES,
  maxQuestionChars = MAX_QUESTION_CHARS,
  logger = console,
}) => {
  const callModel = async (question) => {
    const prompt = getPrompt();

    // One deadline covers the first attempt and a possible retry.
    const signal = AbortSignal.timeout(timeoutMs);
    const send = () =>
      fetchImpl(GROQ_CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.6,
          max_tokens: 800,
          ...reasoningOptions(model),
          messages: [
            {
              role: "system",
              content: prompt,
            },
            {
              role: "user",
              content: question,
            },
          ],
        }),
        signal,
      });

    let response = await send();
    // Groq's per-minute token budget refills continuously. When it asks for a
    // short wait, wait once and retry rather than dropping to a canned reply.
    if (response.status === 429) {
      const wait = Number.parseFloat(response.headers.get("retry-after"));
      if (wait > 0 && wait <= MAX_RETRY_WAIT_S) {
        await new Promise((resolve) => setTimeout(resolve, wait * 1000));
        response = await send();
      }
    }

    if (!response.ok) {
      // Status only: the upstream body is not logged.
      throw new UpstreamError(`Groq request failed with status ${response.status}`);
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new UpstreamError("Groq returned a non-JSON body");
    }

    const answer = payload?.choices?.[0]?.message?.content;

    if (typeof answer !== "string" || !answer.trim()) {
      throw new UpstreamError("Invalid response format from Groq");
    }

    return formatAnswer(answer);
  };

  return async function handleChat(request) {
    try {
      if (rateLimiter) {
        const verdict = rateLimiter.check(getClientKey(request.headers));
        if (!verdict.allowed) {
          return jsonError(429, CHAT_ERRORS.rateLimited, {
            "Retry-After": String(verdict.retryAfterSeconds),
          });
        }
      }

      if (exceedsContentLength(request.headers.get("content-length"), maxBodyBytes)) {
        return jsonError(413, CHAT_ERRORS.bodyTooLarge);
      }

      const body = await readBodyWithLimit(request, maxBodyBytes);
      if (!body.ok) {
        return body.reason === "too_large"
          ? jsonError(413, CHAT_ERRORS.bodyTooLarge)
          : jsonError(400, CHAT_ERRORS.invalidBody);
      }

      const parsed = parseChatPayload(body.text, maxQuestionChars);
      if (!parsed.ok) {
        return jsonError(parsed.status, parsed.error);
      }

      const { question } = parsed;

      if (!apiKey) {
        logger.warn("Groq API key not found, using fallback responses");
        return answerResponse(getFallbackResponse(question), "fallback");
      }

      try {
        const answer = await callModel(question);
        return answerResponse(answer, "model");
      } catch (aiError) {
        const reason =
          aiError?.name === "TimeoutError"
            ? `Groq request timed out after ${timeoutMs} ms`
            : aiError?.name === "UpstreamError"
              ? aiError.message
              : `Groq request error (${aiError?.name || "Error"})`;
        logger.error("AI Error (serving fallback):", reason);
        // Keep HTTP 200 + friendly text (the chat UI depends on it); the
        // `source` field / x-chat-source header make degradation observable.
        return answerResponse(getFallbackResponse(question), "fallback");
      }
    } catch (error) {
      logger.error("Error processing chat request:", error?.name || "Error");
      return jsonError(500, CHAT_ERRORS.internal);
    }
  };
};
