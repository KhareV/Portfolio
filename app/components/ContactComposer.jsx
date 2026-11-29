"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Briefcase01Icon,
  Copy01Icon,
  GithubIcon,
  Idea01Icon,
  LaptopProgrammingIcon,
  Tick02Icon,
  WavingHand01Icon,
} from "@hugeicons/core-free-icons";
import PromptBar from "./PromptBar.jsx";

const GITHUB_URL = "https://github.com/KhareV";

// Topics swap the note's subject line and what it is about.
const TOPICS = [
  { id: "role", label: "A role", icon: Briefcase01Icon, line: "an engineering role on my team", subject: "Opportunity for you" },
  { id: "project", label: "A project", icon: Idea01Icon, line: "a project I'm building", subject: "Project idea" },
  { id: "hackathon", label: "A hackathon", icon: LaptopProgrammingIcon, line: "teaming up for a hackathon", subject: "Hackathon team-up" },
  { id: "hello", label: "Just hi", icon: WavingHand01Icon, line: "nothing in particular, just saying hi", subject: "Hello from your portfolio" },
];

// Tone rewrites the opening and the sign-off.
const TONES = [
  {
    id: "casual",
    label: "Casual",
    open: (line) => `Hey Vedant! Saw your portfolio and I'd love to chat about ${line}.`,
    close: "Cheers,",
  },
  {
    id: "friendly",
    label: "Friendly",
    open: (line) => `Hi Vedant, I came across your portfolio and would love to talk about ${line}.`,
    close: "Best,",
  },
  {
    id: "formal",
    label: "Formal",
    open: (line) => `Dear Vedant, I recently went through your portfolio and would welcome the chance to discuss ${line}.`,
    close: "Kind regards,",
  },
];

// The effort slider becomes "Enthusiasm"; each step adds a P.S. (the top step also
// lights PromptBar's sparks).
const ENTHUSIASM = ["Chill", "Warm", "Keen", "Hyped"];
const POSTSCRIPTS = {
  Chill: "",
  Warm: "P.S. Hope you're having a good week.",
  Keen: "P.S. Looking forward to hearing from you.",
  Hyped: "P.S. Really enjoyed going through your work, hope to hear back soon!",
};

// "/" quick notes, expanded into a sentence when sent.
const COMMANDS = TOPICS.map((topic) => ({ key: topic.id, name: `/${topic.id}`, description: topic.line }));

// The model picker becomes the delivery picker.
const DELIVERY = [
  { key: "mail", name: "Send by email", tag: "Mail app" },
  { key: "copy", name: "Copy message", tag: "Clipboard" },
];

const SENDING_MS = 650;
const STATUS_MS = 4500;

const expandCommands = (text) =>
  TOPICS.reduce(
    (body, topic) =>
      body.replace(new RegExp(`(^|\\s)/${topic.id}\\b`, "g"), (match, lead) => `${lead}I'd love to talk about ${topic.line}.`),
    text,
  );

/**
 * "Message Vedant": a chat-style composer that opens with a ready-written note.
 * Topic and tone rewrite the note, the enthusiasm slider adds a P.S., an optional
 * name signs it, and the picker chooses the visitor's mail app (subject and body
 * filled in, note also copied) or the clipboard.
 */
export default function ContactComposer({ email, copyToClipboard }) {
  const [topicId, setTopicId] = useState(TOPICS[0].id);
  const [toneId, setToneId] = useState("friendly");
  const [enthusiasm, setEnthusiasm] = useState("Warm");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // { tone: "ok" | "info", text }
  const timers = useRef([]);
  const topic = TOPICS.find((item) => item.id === topicId) ?? TOPICS[0];
  const tone = TONES.find((item) => item.id === toneId) ?? TONES[1];

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const later = useCallback((fn, ms) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const announce = useCallback(
    (text) => {
      setStatus({ text });
      later(() => setStatus(null), STATUS_MS);
    },
    [later],
  );

  const handleSend = useCallback(
    async (text, { model, effort }) => {
      const postscript = POSTSCRIPTS[effort] ?? "";
      const signature = `${tone.close}\n${name.trim()}`.trim();
      const body = [expandCommands(text), postscript, signature].filter(Boolean).join("\n\n");
      setBusy(true);
      try {
        await copyToClipboard(body);
      } catch {
        // copying is a convenience; the mail app path still works
      }
      later(() => {
        setBusy(false);
        if (model?.key === "copy") {
          announce(`Note copied. Paste it into an email to ${email}.`);
          return;
        }
        window.location.href = `mailto:${email}?subject=${encodeURIComponent(
          topic.subject,
        )}&body=${encodeURIComponent(body)}`;
        announce("Opening your mail app… the note is on your clipboard too.");
      }, SENDING_MS);
    },
    [announce, copyToClipboard, email, later, name, tone.close, topic.subject],
  );

  const copyEmail = useCallback(async () => {
    try {
      await copyToClipboard(email);
      announce(`${email} copied to your clipboard.`);
    } catch (error) {
      console.error("Copy failed", error);
    }
    return undefined; // no attachment chip
  }, [announce, copyToClipboard, email]);

  return (
    <div className="relative rounded-[24px] bg-[radial-gradient(120%_90%_at_0%_0%,#2b3a2e_0%,#1d231e_55%,#161b17_100%)] p-4 text-[#eef2ea] shadow-[0_18px_40px_-18px_rgba(20,30,20,0.55),inset_0_1px_0_rgba(255,255,255,0.06)] ring-1 ring-white/5 sm:p-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#86efac] to-[#22c55e] text-[0.78rem] font-bold tracking-wide text-[#122016] shadow-[0_0_0_3px_rgba(134,239,172,0.15)]">
          VK
        </span>
        <div className="min-w-0">
          <p className="text-[0.95rem] font-semibold leading-tight text-white">Message Vedant</p>
          <p className="truncate text-xs text-white/55">Pick a topic and tone, tweak the note, send.</p>
        </div>
        <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/5 px-2.5 py-1 text-[0.7rem] text-white/70">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400/60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-green-400" />
          </span>
          Inbox open
        </span>
      </div>

      {/* Topic */}
      <p className="mt-5 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-white/45">Topic</p>
      <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="What would you like to talk about?">
        {TOPICS.map((item) => {
          const selected = item.id === topicId;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTopicId(item.id)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-all ${
                selected
                  ? "border-[#86efac]/70 bg-[#86efac]/15 text-white shadow-[0_0_0_1px_rgba(134,239,172,0.25)]"
                  : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25 hover:text-white"
              }`}
            >
              <HugeiconsIcon icon={item.icon} size={15} strokeWidth={1.8} />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tone */}
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-white/45">Tone</p>
        <div className="flex rounded-full bg-white/5 p-0.5" role="radiogroup" aria-label="Tone of the note">
          {TONES.map((item) => {
            const selected = item.id === toneId;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setToneId(item.id)}
                className={`rounded-full px-3 py-1 text-[0.72rem] font-medium transition-colors ${
                  selected ? "bg-[#eef2ea] text-[#1d231e]" : "text-white/60 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* The note (remounts when topic or tone changes so it starts with that note) */}
      <div className="mt-4">
        <PromptBar
          key={`${topicId}-${toneId}`}
          defaultDraft={tone.open(topic.line)}
          placeholder="Write Vedant a note… (type / for quick notes)"
          sources={[
            { key: "email", name: "Copy my email", description: email, icon: Copy01Icon, attach: true },
          ]}
          commands={COMMANDS}
          models={DELIVERY}
          efforts={ENTHUSIASM}
          defaultEffort={enthusiasm}
          onEffortChange={setEnthusiasm}
          effortTitle="Enthusiasm"
          effortEnds={["Chill", "Hyped"]}
          effortHint="Adds a P.S. to the note; Hyped also lights the sparks"
          busy={busy}
          onSend={handleSend}
          onStop={() => setBusy(false)}
          onAttach={copyEmail}
          background="#252d26"
          color="#eef2ea"
          menuBackground="#2f3830"
          sparkColor="#86efac"
          width={2000}
          radius={18}
          maxRows={8}
        />
      </div>

      {/* Sign-off and what gets added */}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-white/55">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 focus-within:border-[#86efac]/50">
          <span className="shrink-0 text-white/45">{tone.close}</span>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            placeholder="your name (optional)"
            aria-label="Your name for the sign-off"
            className="min-w-0 flex-1 bg-transparent text-white placeholder:text-white/35 focus:outline-none"
          />
        </label>
      </div>
      {POSTSCRIPTS[enthusiasm] ? (
        <p className="mt-2 text-[0.72rem] italic text-white/45">Adds: “{POSTSCRIPTS[enthusiasm]}”</p>
      ) : null}

      {/* Quick actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={copyEmail}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white/80 transition-colors hover:border-white/25 hover:text-white"
          aria-label={`Copy email address ${email}`}
        >
          <HugeiconsIcon icon={Copy01Icon} size={14} strokeWidth={1.8} />
          {email}
        </button>
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white/80 transition-colors hover:border-white/25 hover:text-white"
        >
          <HugeiconsIcon icon={GithubIcon} size={14} strokeWidth={1.8} />
          GitHub
        </a>
        <span className="ml-auto hidden text-[0.7rem] text-white/35 sm:inline">Enter to send · Shift+Enter for a new line</span>
      </div>

      {/* Status */}
      <div className="mt-3 min-h-[2rem]" aria-live="polite">
        {status ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-[#86efac]/15 px-3 py-1.5 text-xs text-[#bbf7d0]">
            <HugeiconsIcon icon={Tick02Icon} size={13} strokeWidth={2.2} />
            {status.text}
          </span>
        ) : null}
      </div>
    </div>
  );
}
