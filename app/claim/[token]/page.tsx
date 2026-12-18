import { DownloadButton } from "./DownloadButton";

export default async function ClaimPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <main className="flex min-h-[100dvh] items-center justify-center px-4 py-8 sm:px-6"><section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 text-center sm:p-8 shadow-sm"><h1 className="text-xl font-semibold">Your ETI certificate is ready</h1><p className="mt-3 text-sm text-slate-600">Use this secure one-time link to download your certificate. The link expires after seven days.</p><DownloadButton token={token} /></section></main>;
}
