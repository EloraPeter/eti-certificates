import { DownloadButton } from "./DownloadButton";
import { PublicSiteShell } from "@/components/verification/PublicSiteShell";
import { CertificatePreview } from "@/components/verification/CertificatePreview";

export default async function ClaimPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PublicSiteShell>
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md sm:p-9">
        <p className="font-mono text-xs uppercase tracking-widest text-signal-600">ETI certificate</p>
        <h1 className="mt-3 text-2xl font-semibold sm:text-3xl">Your certificate is ready</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">Review the design, then download your PDF. On iPhone, choose Save to Files in the share menu. On Android, look in Downloads or choose a destination in the share menu.</p>
        <details className="mt-5 rounded-xl border border-slate-200 p-4">
          <summary className="cursor-pointer font-medium">Preview certificate design</summary>
          <div className="mt-4"><CertificatePreview /></div>
        </details>
        <DownloadButton token={token} />
        <p className="mt-5 text-sm text-slate-600">Lost your link? <a href="https://www.eloratechinstitute.com/certificates/recovery" className="font-medium text-signal-600 underline">Request a replacement</a>.</p>
      </div>
    </section>
  </PublicSiteShell>;
}
