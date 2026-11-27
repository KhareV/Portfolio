"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, Send } from "lucide-react";
import ElectricBorder from "./ElectricBorder.jsx";
import useIsClient from "../hooks/useIsClient";

// Topics a visitor can pick; each fills the blank in the pre-written note.
const TOPICS = [
  { id: "role", label: "A role", line: "an engineering role on my team" },
  { id: "project", label: "A project", line: "a project I'm building" },
  { id: "hackathon", label: "A hackathon", line: "teaming up for a hackathon" },
  { id: "hello", label: "Just hi", line: "nothing in particular, just saying hi" },
];

const SUBJECTS = {
  role: "Opportunity for you",
  project: "Project idea",
  hackathon: "Hackathon team-up",
  hello: "Hello from your portfolio",
};

const RESET_MS = 3600;

const composeBody = (topic) =>
  `Hi Vedant,\n\nI came across your portfolio and would love to talk about ${topic.line}.\n\nBest,\n`;

/**
 * A ready-to-send note inside an electric border. Pick a topic, then "Send" opens
 * the visitor's mail app with the note filled in (and copies it as a fallback);
 * "Copy email" copies the address. The click itself sends a jolt around the border.
 */
export default function ContactComposer({ email, copyToClipboard, electric }) {
  const isClient = useIsClient();
  const [topicId, setTopicId] = useState(TOPICS[0].id);
  const [status, setStatus] = useState(null); // "sent" | "copied" | null
  const resetRef = useRef(null);
  const topic = TOPICS.find((item) => item.id === topicId) ?? TOPICS[0];
  const body = composeBody(topic);

  useEffect(() => () => window.clearTimeout(resetRef.current), []);

  const flash = useCallback((next) => {
    setStatus(next);
    window.clearTimeout(resetRef.current);
    resetRef.current = window.setTimeout(() => setStatus(null), RESET_MS);
  }, []);

  const handleSend = useCallback(async () => {
    try {
      await copyToClipboard(body);
    } catch {
      // the mail app still opens; copying is only a fallback
    }
    const href = `mailto:${email}?subject=${encodeURIComponent(
      SUBJECTS[topic.id],
    )}&body=${encodeURIComponent(body)}`;
    window.location.href = href;
    flash("sent");
  }, [body, copyToClipboard, email, flash, topic.id]);

  const handleCopyEmail = useCallback(async () => {
    try {
      await copyToClipboard(email);
      flash("copied");
    } catch (error) {
      console.error("Copy failed", error);
    }
  }, [copyToClipboard, email, flash]);

  const card = (
    <div className="relative rounded-[20px] border border-[#cfd8c4] bg-[#fbfcf8] p-4 sm:p-5">
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-[#7b8476]">
        A note, ready to send
      </p>

      <div
        className="mt-3 flex flex-wrap gap-2"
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
                  ? "border-green-600 bg-green-600 text-white"
                  : "border-[#cfd8c4] bg-white text-[#4f574c] hover:border-green-500/60"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <p className="mt-4 whitespace-pre-line rounded-xl bg-[#f0f3ea] px-4 py-3 font-mono text-[0.82rem] leading-relaxed text-[#2f362d]">
        {"Hi Vedant,\n\nI came across your portfolio and would love to talk about "}
        <span className="rounded bg-green-100 px-1 text-green-800">{topic.line}</span>
        {".\n\nBest,"}
        <span className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse bg-[#2f362d]" />
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSend}
          className="inline-flex items-center gap-2 rounded-full bg-[#1f2a1f] px-4 py-2 text-sm font-medium text-white transition-transform hover:scale-[1.03] active:scale-95"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Send
        </button>
        <button
          type="button"
          onClick={handleCopyEmail}
          className="inline-flex items-center gap-2 rounded-full border border-[#cfd8c4] bg-white px-4 py-2 text-sm font-medium text-[#3f473c] transition-colors hover:border-green-500/60"
          aria-label={`Copy email address ${email}`}
        >
          {status === "copied" ? (
            <Check className="h-4 w-4 text-green-600" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4" aria-hidden="true" />
          )}
          {status === "copied" ? "Copied!" : "Copy email"}
        </button>
      </div>

      <p className="mt-3 min-h-[1.25rem] text-xs text-green-700" aria-live="polite">
        {status === "sent"
          ? "Opening your mail app… the note is on your clipboard too."
          : status === "copied"
            ? `${email} copied to your clipboard.`
            : ""}
      </p>
    </div>
  );

  // The WebGL border only after hydration and when heavy visuals are allowed.
  if (!electric || !isClient) return card;

  return (
    <ElectricBorder
      color="#22c55e"
      glowColor="#86efac"
      theme="light"
      speed={0.9}
      chaos={0.45}
      spread={0.5}
      strands={3}
      thickness={1.4}
      glow={0.7}
      intensity={0.85}
      arcs={0.8}
      borderRadius={20}
    >
      {card}
    </ElectricBorder>
  );
}
