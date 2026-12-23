import { ArrowRight, BadgeCheck, CircleAlert, Mail, ScanLine, Search } from "lucide-react";
import type { PublicVerificationResult } from "@/lib/certificates/types";
import { PublicSiteShell } from "./PublicSiteShell";

export function VerificationView({ result, code = "", unavailable = false }: { result?: PublicVerificationResult; code?: string; unavailable?: boolean }) {
  const revoked = result?.status === "revoked";
  const date = result?.issuedAt && !Number.isNaN(Date.parse(result.issuedAt))
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(result.issuedAt))
    : null;
  return (
    <PublicSiteShell>
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div aria-hidden="true" className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(ellipse at 90% 0%, #1D4ED8 0%, transparent 50%), linear-gradient(#ffffff18 1px, transparent 1px), linear-gradient(90deg, #ffffff18 1px, transparent 1px)", backgroundSize: "auto, 42px 42px, 42px 42px" }} />
        <div className="relative mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-20">
          <a href="https://www.eloratechinstitute.com/certificates" className="text-sm text-sky-400 hover:underline">Certificates</a>
          <p className="mt-5 font-mono text-xs uppercase tracking-[0.2em] text-gold-400">ETI credential services</p>
          <h1 className="mt-3 max-w-2xl text-3xl font-semibold sm:text-5xl">Verify a certificate</h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">Check an Elora Tech Institute certificate using its certificate number or the QR code printed on it.</p>
        </div>
      </section>
      <div className="mx-auto grid max-w-5xl gap-5 px-5 py-8 sm:px-8 sm:py-12 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-signal-600"><Search size={22} aria-hidden="true" /></div>
          <h2 className="mt-4 text-xl font-semibold">Search by certificate code</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">Enter the certificate number or verification code shown on the certificate to view its ETI record.</p>
          <form method="get" action="https://www.eloratechinstitute.com/certificates/verify" className="mt-5">
            <label htmlFor="certificate-code" className="text-sm font-semibold">Certificate code</label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input id="certificate-code" name="code" defaultValue={code} required maxLength={80}
                placeholder="e.g. ETI-CERT-2026-00001" autoComplete="off" spellCheck={false}
                className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base text-ink-900 placeholder:text-slate-400" />
              <button className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-signal-500 px-5 text-sm font-semibold text-white hover:bg-signal-600" type="submit">
                Verify <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          </form>
          {unavailable && <p role="alert" className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Certificate lookup is temporarily unavailable. Please try again later.</p>}
          {result && !unavailable && <div aria-live="polite" className="mt-6 border-t border-slate-200 pt-5">
            {!result.valid ? <div className="flex gap-3 rounded-xl bg-rose-50 p-4 text-rose-800">
              <CircleAlert size={20} className="shrink-0" /><div><p className="font-semibold">Certificate not found</p><p className="mt-1 text-sm">Check the number for typing errors and try again.</p></div>
            </div> : <>
              <span className={revoked ? "inline-flex items-center gap-2 rounded-full bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-800" : "inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800"}>
                <BadgeCheck size={16} /> {revoked ? "Revoked certificate" : "Valid certificate"}
              </span>
              <h3 className="mt-4 break-words text-2xl font-semibold">{result.recipientName || "Certificate holder"}</h3>
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                {[[ "Certificate type", result.certificateType ], [ "Programme", result.cohortName ], [ "Issue date", date ], [ "Certificate number", result.certificateNumber ]].map(([label, value]) =>
                  <div key={label} className="min-w-0"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold">{value || "—"}</dd></div>)}
              </dl>
              {!revoked && result.certificateNumber && <a
                href={"https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent("https://www.eloratechinstitute.com/certificates/verify?code=" + result.certificateNumber)}
                className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-signal-500 px-4 text-sm font-semibold text-white"
                target="_blank" rel="noopener noreferrer">Share verification on LinkedIn</a>}
            </>}
          </div>}
        </section>
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-gold-600"><ScanLine size={23} aria-hidden="true" /></div>
          <h2 className="mt-4 text-xl font-semibold">Use a QR code</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">Open your phone camera, point it at the QR code on the certificate, and tap the link to view the record.</p>
          <p className="mt-5 border-t border-slate-200 pt-4 text-sm text-slate-600">Need help? <a href="https://www.eloratechinstitute.com/certificates/recovery" className="inline-flex items-center gap-1 font-medium text-signal-600 hover:underline"><Mail size={15} /> Recover your link</a></p>
        </aside>
      </div>
    </PublicSiteShell>
  );
}
