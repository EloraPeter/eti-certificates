"use client";

import { useState } from "react";

export function CertificateDownloadButton({ endpoint, filename, label }: { endpoint: string; filename: string; label: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function download() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, { method: "POST" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setMessage(data.error ?? "This link can no longer be used. Contact ETI support for help.");
        return;
      }
      const blob = await response.blob();
      const file = new File([blob], filename, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] }) && navigator.share) {
        try {
          await navigator.share({ files: [file], title: "ETI certificate" });
          return;
        } catch (error) {
          // The claim is consumed by the intentional Download action already.
          // If the visitor dismisses the share sheet, preserve access to the
          // downloaded PDF by falling back to the browser's normal download.
          if (!(error instanceof DOMException && error.name === "AbortError")) {
            setMessage("Opening the standard PDF download instead.");
          }
        }
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = "noopener";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setMessage("Download started. On iPhone or iPad, use Share then Save to Files if prompted.");
    } catch {
      setMessage("We couldn’t prepare the certificate. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="mt-6">
    <button type="button" onClick={download} disabled={busy}
      className="min-h-12 w-full rounded-xl bg-signal-500 px-5 py-3 text-base font-semibold text-white transition hover:bg-signal-600 disabled:cursor-wait disabled:opacity-60">
      {busy ? "Preparing your PDF…" : label}
    </button>
    {message && <p role="status" aria-live="polite" className="mt-3 text-sm leading-relaxed text-slate-600">{message}</p>}
  </div>;
}
