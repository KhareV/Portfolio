"use client";

import { useEffect, useRef, useState } from "react";
import SlideCommit from "./SlideCommit";
import "./CopyEmail.css";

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
      className="foil-slide"
      label="Slide to copy my email"
      doneLabel={<span className="foil-copied"><b>Copied</b><span>{email}</span></span>}
      errorLabel="Copy unavailable"
      onConfirm={() => copyToClipboard(email)}
      onError={() => setManual(true)}
      width="100%"
      height={52}
      radius={26}
      trackColor="#13283a"
      handleColor="#d6b46f"
      successColor="#fffaf0"
      dangerColor="#8d3b31"
      holdMs={2600}
    />
  );
}
