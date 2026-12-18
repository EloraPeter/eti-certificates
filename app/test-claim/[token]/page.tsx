import { DownloadButton } from "./DownloadButton";

export default async function TestClaimPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <main className="flex min-h-[100dvh] items-center justify-center px-4 py-8 sm:px-6"><section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 text-center sm:p-8 shadow-sm"><h1 className="text-xl font-semibold">ETI certificate test</h1><p className="mt-3 text-sm text-slate-600">This is a review sample, not an issued certificate. Download it once to check the design and PDF quality.</p><DownloadButton token={token} /></section></main>;
}
