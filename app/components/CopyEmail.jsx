"use client";

import { useEffect, useRef, useState } from "react";
import SlideCommit from "./SlideCommit";

export default function CopyEmail({ email, copyToClipboard }) {
  const [manual, setManual] = useState(false);
  const manualInput = useRef(null);

  useEffect(() => {
    if (manual) {
      manualInput.current.focus({ preventScroll: true });
      manualInput.current.select();
    }
  }, [manual]);

  if (manual) return (
    <label className="flex flex-col gap-1 text-xs text-stone-700">
      Copy email manually
      <input ref={manualInput} readOnly value={email} onFocus={event => event.target.select()}
        className="rounded-md bg-slate-950 px-2 py-2 font-mono text-sm text-white" />
    </label>
  );

  return (
    <SlideCommit
      label="Slide to copy email"
      doneLabel="Email copied"
      errorLabel="Copy unavailable"
      onConfirm={() => copyToClipboard(email)}
      onError={() => setManual(true)}
      width="100%"
      height={48}
      radius={24}
      trackColor="#222923"
      handleColor="#f4f4eb"
      successColor="#a9daba"
      holdMs={2000}
    />
  );
}
