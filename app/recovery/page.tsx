import { PublicSiteShell } from "@/components/verification/PublicSiteShell";

export default function RecoveryPage() {
  const subject = encodeURIComponent("Certificate link replacement");
  const body = encodeURIComponent("Hello ETI,\n\nPlease help me recover my certificate link.\nFull name: \nRegistered email: \nProgramme or cohort: \n\nThank you.");
  return <PublicSiteShell>
    <section className="mx-auto max-w-xl px-5 py-12 sm:py-20">
      <p className="font-mono text-xs uppercase tracking-widest text-signal-600">Certificate support</p>
      <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">Recover your certificate link</h1>
      <p className="mt-4 leading-relaxed text-slate-600">If your email was lost or your link expired, contact ETI using the email address you registered with. Include your name and programme so the team can help locate your certificate.</p>
      <a className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-signal-500 px-5 font-semibold text-white" href={`mailto:eloratechinstitute@gmail.com?subject=${subject}&body=${body}`}>Request a replacement link</a>
      <p className="mt-4 text-sm text-slate-600">This opens an email draft for you to send to ETI support.</p>
    </section>
  </PublicSiteShell>;
}
