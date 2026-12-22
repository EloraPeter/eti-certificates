import { DownloadButton } from "./DownloadButton";
import { PublicSiteShell } from "@/components/verification/PublicSiteShell";

export default async function ClaimPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PublicSiteShell><main className="mx-auto flex min-h-[65dvh] max-w-3xl items-center justify-center px-4 py-10 sm:px-6 sm:py-16"><section className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-md sm:p-9"><p className="font-mono text-xs uppercase tracking-widest text-signal-600">ETI certificate</p><h1 className="mt-3 text-2xl font-semibold sm:text-3xl">Your certificate is ready</h1><p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">Download your certificate using the button below. Your secure link expires after seven days.</p><div className="mt-6"><DownloadButton token={token} /></div><p className="mt-5 text-xs leading-relaxed text-slate-500">If this link has expired or you need help, contact <a className="font-medium text-signal-600 underline" href="mailto:eloratechinstitute@gmail.com">ETI support</a>.</p></section></main></PublicSiteShell>;
}
