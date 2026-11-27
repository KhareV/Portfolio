"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Copy01Icon } from "@hugeicons/core-free-icons";
import PromptBar from "./PromptBar.jsx";

// Topics a visitor can pick; each swaps in a ready-written note.
const TOPICS = [
  { id: "role", label: "A role", line: "an engineering role on my team", subject: "Opportunity for you" },
  { id: "project", label: "A project", line: "a project I'm building", subject: "Project idea" },
  { id: "hackathon", label: "A hackathon", line: "teaming up for a hackathon", subject: "Hackathon team-up" },
  { id: "hello", label: "Just hi", line: "nothing in particular, just saying hi", subject: "Hello from your portfolio" },
];

const noteFor = (topic) =>
  `Hi Vedant, I came across your portfolio and would love to talk about ${topic.line}.`;

// "/" quick notes: typed or picked, then expanded into a sentence when sent.
const COMMANDS = TOPICS.map((topic) => ({
  key: topic.id,
  name: `/${topic.id}`,
  description: topic.line,
}));

// The model picker becomes the delivery picker.
const DELIVERY = [
  { key: "mail", name: "Send by email", tag: "Mail app" },
  { key: "copy", name: "Copy message", tag: "Clipboard" },
];

const SENDING_MS = 650;
const STATUS_MS = 4200;

const expandCommands = (text) =>
  TOPICS.reduce(
    (body, topic) =>
      body.replace(new RegExp(`(^|\\s)/${topic.id}\\b`, "g"), (match, lead) => `${lead}I'd love to talk about ${topic.line}.`),
    text,
  );

/**
 * A chat-style bar that opens with a ready-written note to Vedant. Topic chips
 * swap the note, "/" offers quick notes, "+" copies the email address, and the
 * picker chooses how it goes out: the visitor's mail app (subject and body filled
 * in, note also copied as a fallback) or straight to the clipboard.
 */
export default function ContactComposer({ email, copyToClipboard }) {
  const [topicId, setTopicId] = useState(TOPICS[0].id);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const timers = useRef([]);
  const topic = TOPICS.find((item) => item.id === topicId) ?? TOPICS[0];

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const later = useCallback((fn, ms) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const announce = useCallback(
    (message) => {
      setStatus(message);
      later(() => setStatus(""), STATUS_MS);
    },
    [later],
  );

  const handleSend = useCallback(
    async (text, { model }) => {
      const body = `${expandCommands(text)}\n\n`;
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
    [announce, copyToClipboard, email, later, topic.subject],
  );

  const handleCopyEmail = useCallback(async () => {
    try {
      await copyToClipboard(email);
      announce(`${email} copied to your clipboard.`);
    } catch (error) {
      console.error("Copy failed", error);
    }
    return undefined; // no attachment chip
  }, [announce, copyToClipboard, email]);

  return (
    <div className="space-y-3">
      <div
        className="flex flex-wrap justify-center gap-2"
        role="radiogroup"
        aria-label="What would you like to talk about?"
      >
        {TOPICS.map((item) => {
          const selected = item.id === topicId;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTopicId(item.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                selected
                  ? "border-[#1f2420] bg-[#1f2420] text-[#f3f5ef]"
                  : "border-[#cfd8c4] bg-white text-[#4f574c] hover:border-[#1f2420]/40"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Remounts per topic so the field starts with that topic's note. */}
      <PromptBar
        key={topicId}
        defaultDraft={noteFor(topic)}
        placeholder="Write Vedant a note… (type / for quick notes)"
        sources={[
          {
            key: "email",
            name: "Copy my email",
            description: email,
            icon: Copy01Icon,
            attach: true,
          },
        ]}
        commands={COMMANDS}
        models={DELIVERY}
        efforts={[]}
        busy={busy}
        onSend={handleSend}
        onStop={() => setBusy(false)}
        onAttach={handleCopyEmail}
        background="#1f2420"
        color="#f3f5ef"
        menuBackground="#2a302b"
        sparkColor="#86efac"
        width={640}
        radius={18}
        maxRows={6}
        className="mx-auto"
      />

      <p className="min-h-[1.25rem] text-center text-xs text-green-700" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
