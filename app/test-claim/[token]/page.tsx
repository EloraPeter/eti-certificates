import { DownloadButton } from "./DownloadButton";
import { PublicSiteShell } from "@/components/verification/PublicSiteShell";

export default async function TestClaimPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PublicSiteShell><main className="mx-auto flex min-h-[65dvh] max-w-3xl items-center justify-center px-4 py-10 sm:px-6 sm:py-16"><section className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-md sm:p-9"><p className="font-mono text-xs uppercase tracking-widest text-gold-600">Review sample</p><h1 className="mt-3 text-2xl font-semibold sm:text-3xl">ETI certificate test</h1><p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">This is a review sample, not an issued certificate. Download it once to check the design and PDF quality.</p><div className="mt-6"><DownloadButton token={token} /></div></section></main></PublicSiteShell>;
}
