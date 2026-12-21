import { Award, BadgeCheck, CircleAlert, Mail, ShieldCheck } from "lucide-react";
import type { PublicVerificationResult } from "@/lib/certificates/types";

export function VerificationView({ result }: { result?: PublicVerificationResult }) {
  const valid = result?.valid === true;
  const revoked = valid && result.status === "revoked";
  const title = !result ? "Verify a certificate" : !valid ? "Certificate not found" : revoked ? "Certificate revoked" : "Verified certificate";
  const date = result?.issuedAt && !Number.isNaN(Date.parse(result.issuedAt))
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(result.issuedAt))
    : null;
  const StatusIcon = valid && !revoked ? BadgeCheck : CircleAlert;
  return (
    <main className="min-h-[100dvh] bg-paper-50">
      <header className="border-b border-white/10 bg-ink-900 text-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-5 sm:px-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-signal-500"><Award size={24} aria-hidden="true" /></span>
          <div><p className="font-display text-base font-semibold">Elora Tech Institute</p><p className="text-xs text-slate-300">Certificate verification</p></div>
        </div>
      </header>
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-16">
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-signal-600">ETI credentials</p>
        <h1 className="mt-3 text-3xl font-semibold text-ink-900 sm:text-4xl">{title}</h1>
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md">
          <div className="h-1 bg-gradient-to-r from-signal-500 via-sky-400 to-gold-500" />
          <div className="p-5 sm:p-8">
            {!result ? (
              <><ShieldCheck className="h-8 w-8 text-signal-500" aria-hidden="true" /><p className="mt-4 text-sm leading-relaxed text-slate-600">Scan the QR code on an ETI certificate to open its verification record. The record shows the certificate details and current status.</p></>
            ) : !valid ? (
              <><StatusIcon className="h-8 w-8 text-rose-600" aria-hidden="true" /><p className="mt-4 text-sm leading-relaxed text-slate-600">We couldn’t find a certificate matching this link. Check the QR code or contact ETI for help.</p></>
            ) : (
              <>
                <span className={revoked ? "inline-flex items-center gap-2 rounded-full bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-800" : "inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800"}>
                  <StatusIcon size={16} aria-hidden="true" /> {revoked ? "Revoked" : "Valid certificate"}
                </span>
                <h2 className="mt-5 break-words text-2xl font-semibold text-ink-900 sm:text-3xl">{result.recipientName || "Certificate holder"}</h2>
                <dl className="mt-6 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
                  {[["Certificate type", result.certificateType], ["Programme / cohort", result.cohortName], ["Issue date", date], ["Certificate number", result.certificateNumber]].map(([label, value]) => (
                    <div key={label} className="min-w-0"><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-ink-800">{value || "—"}</dd></div>
                  ))}
                </dl>
              </>
            )}
          </div>
        </div>
        <a className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-signal-600 hover:underline" href="mailto:eloratechinstitute@gmail.com"><Mail size={17} aria-hidden="true" /> Contact ETI support</a>
      </div>
    </main>
  );
}
