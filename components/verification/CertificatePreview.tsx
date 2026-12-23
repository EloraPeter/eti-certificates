"use client";

import { useEffect, useState } from "react";

export function CertificatePreview({ defaultProgramme = "AI Agent Masterclass" }: { defaultProgramme?: string }) {
  const [name, setName] = useState("Sample Graduate");
  const [programme, setProgramme] = useState(defaultProgramme);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function preview(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/certificate-preview", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, programme }),
      });
      if (!response.ok) throw new Error("The preview could not be prepared. Please try again.");
      setUrl(URL.createObjectURL(await response.blob()));
    } catch {
      setError("The preview could not be prepared. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="space-y-4">
    <form onSubmit={preview} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Name for preview
          <input required value={name} maxLength={70} onChange={e => setName(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3" />
        </label>
        <label className="text-sm font-medium">Programme
          <input required value={programme} maxLength={80} onChange={e => setProgramme(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3" />
        </label>
      </div>
      <button disabled={busy} className="min-h-11 rounded-lg bg-signal-500 px-4 font-semibold text-white disabled:opacity-60">{busy ? "Preparing preview…" : "Generate PDF preview"}</button>
    </form>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {url && <div className="space-y-2">
      <iframe title="Personalized sample certificate PDF" src={url} className="h-[55dvh] min-h-64 w-full rounded-lg border border-slate-300" />
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-signal-600 underline">Open PDF preview in a new tab</a>
    </div>}
    <p className="text-xs text-slate-600">This sample uses the certificate artwork and your entered details. It has a preview number and a QR code linking to the certificate hub.</p>
  </div>;
}
