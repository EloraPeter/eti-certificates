"use client";

import { useState } from "react";

export function DownloadButton({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    setBusy(true); setError("");
    const response = await fetch(`/api/test-claim/${token}`, { method: "POST" });
    if (!response.ok) { const data = await response.json().catch(() => ({})); setError(data.error ?? "This link can no longer be used."); setBusy(false); return; }
    const blob = await response.blob(); const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "ETI-certificate-test.pdf"; anchor.click(); URL.revokeObjectURL(url); setBusy(false);
  }
  return <><button onClick={download} disabled={busy} className="mt-6 min-h-[48px] w-full rounded-lg bg-brand-royal sm:w-auto px-5 py-3 text-sm font-medium text-white disabled:opacity-60">{busy ? "Preparing download…" : "Download test certificate"}</button>{error ? <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p> : null}</>;
}
