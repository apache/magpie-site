import { useState } from "react";
import { Check, Copy } from "lucide-react";
import "./copy-block.css";

// A request or command shown in full, with a button that copies it. Shared by
// the start guide and the repository task pages.
function CopyText({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState("");
  return <button type="button" className="button button-secondary button-small copy-command" aria-label={label} onClick={async () => {
    try { await navigator.clipboard.writeText(text); setStatus("Copied"); }
    catch { setStatus("Select and copy the text below"); }
    setTimeout(() => setStatus(""), 2500);
  }}>{status === "Copied" ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}<span aria-live="polite">{status || "Copy"}</span></button>;
}

export default function CopyBlock({ text, label, code = false }: { text: string; label: string; code?: boolean }) {
  return <div className={`surface-card copy-block ${code ? "install-code" : "start-request"}`}>
    {code ? <pre tabIndex={0} aria-label="Installation commands"><code>{text}</code></pre> : <p>{text}</p>}
    <CopyText key={text} text={text} label={label} />
  </div>;
}
