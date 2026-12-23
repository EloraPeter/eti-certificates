import type { Metadata } from "next";
import { ArrowRight, Award, BookOpen, ShieldCheck } from "lucide-react";
import { PublicSiteShell } from "@/components/verification/PublicSiteShell";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "ETI Certificate Hub", description: "Explore ETI certificate programmes and verify a certificate." };

const PAGE_SIZE = 12;

async function getCatalogue(page: number) {
  const db = getAdminClient();
  const [programmes, types] = await Promise.all([
    db.from("certificate_programs")
      .select("id, name, program_kind, starts_on, certificates!certificates_program_id_fkey!inner(id)", { count: "exact" })
      .eq("certificates.status", "issued").order("name").order("id")
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    db.from("certificate_types").select("id, name, description").eq("is_active", true).order("name").limit(100),
  ]);
  if (programmes.error || types.error) return null;
  return { programmes: programmes.data ?? [], total: programmes.count ?? 0, types: types.data ?? [] };
}

export default async function CertificateHub({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const requested = Number((await searchParams).page || 1);
  const page = Number.isSafeInteger(requested) && requested > 0 && requested <= 100000 ? requested : 1;
  const catalogue = await getCatalogue(page);
  return (
    <PublicSiteShell>
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div aria-hidden="true" className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(ellipse at 90% 0%, #1D4ED8 0%, transparent 55%), linear-gradient(#ffffff18 1px, transparent 1px), linear-gradient(90deg, #ffffff18 1px, transparent 1px)", backgroundSize: "auto, 42px 42px, 42px 42px" }} />
        <div className="relative mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-24">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-gold-400">Elora Tech Institute</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight sm:text-6xl">ETI Certificate Hub</h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">Explore ETI programmes and certificate types, or verify a certificate issued by the institute.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="https://www.eloratechinstitute.com/certificates/recovery" className="inline-flex min-h-12 items-center rounded-xl border border-white/25 px-5 font-semibold text-white hover:bg-white/10">Recover a link</a>
            <a href="https://www.eloratechinstitute.com/certificates/verify" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-gold-500 px-5 font-semibold text-ink-900 hover:bg-gold-400"><ShieldCheck size={20} /> Verify a certificate</a>
            <a href="#catalogue" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/25 px-5 font-semibold text-white hover:bg-white/10">Explore catalogue <ArrowRight size={17} /></a>
          </div>
        </div>
      </section>
      <div id="catalogue" className="mx-auto max-w-6xl space-y-12 px-5 py-10 sm:px-8 sm:py-16">
        <section>
          <p className="font-mono text-xs uppercase tracking-widest text-signal-600">Programme catalogue</p>
          <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Programmes with certificates</h2>
          <p className="mt-2 text-sm text-slate-600">Explore programmes with issued ETI certificates.</p>
          {!catalogue ? <p className="mt-5 text-slate-600">The catalogue is temporarily unavailable.</p> :
            !catalogue.programmes.length ? <p className="mt-5 text-slate-600">No programmes are listed yet.</p> :
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {catalogue.programmes.map((program) => <article key={program.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <span className="inline-flex rounded-lg bg-blue-50 p-2.5 text-signal-600"><BookOpen size={20} /></span>
                <p className="mt-4 font-mono text-xs uppercase tracking-wide text-slate-500">{program.program_kind === "cohort" ? "Cohort" : "Programme"}</p>
                <h3 className="mt-2 text-lg font-semibold">{program.name}</h3>
              </article>)}
            </div>}
          {catalogue && catalogue.total > PAGE_SIZE && <nav aria-label="Programme pages" className="mt-6 flex items-center gap-4 text-sm font-medium text-signal-600">
            {page > 1 && <a href={`/certificates?page=${page - 1}#catalogue`} className="hover:underline">Previous</a>}
            <span className="text-slate-500">Page {page} of {Math.ceil(catalogue.total / PAGE_SIZE)}</span>
            {page * PAGE_SIZE < catalogue.total && <a href={`/certificates?page=${page + 1}#catalogue`} className="hover:underline">Next</a>}
          </nav>}
        </section>
        {catalogue && <section>
          <p className="font-mono text-xs uppercase tracking-widest text-signal-600">Credentials</p>
          <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Certificate types</h2>
          {!catalogue.types.length ? <p className="mt-5 text-slate-600">No certificate types are listed yet.</p> :
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {catalogue.types.map((type) => <article key={type.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <Award className="text-gold-600" size={23} /><h3 className="mt-3 text-lg font-semibold">{type.name}</h3>
                {type.description && <p className="mt-2 text-sm leading-relaxed text-slate-600">{type.description}</p>}
              </article>)}
            </div>}
        </section>}
      </div>
    </PublicSiteShell>
  );
}
