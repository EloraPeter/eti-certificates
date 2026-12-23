import Image from "next/image";
import logo from "@/public/eti-logo.jpg";
import { PublicFooter } from "./PublicFooter";

const home = "https://www.eloratechinstitute.com";
const links = [
  ["Home", "/#home"], ["Programs", "/#programs"], ["Courses", "/#courses"],
  ["Work With ETI", "/#services"], ["Certificates", "/certificates"], ["About", "/#about"], ["Contact", "/#contact"],
];

export function PublicSiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-paper-50 text-ink-900">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
      <header className="border-b border-white/10 bg-ink-900 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a href={home + "/"} className="flex shrink-0 items-center gap-3">
            <Image src={logo} alt="" width={45} height={45} className="h-11 w-11 rounded-md object-cover" priority />
            <span className="font-display font-semibold leading-tight">
              <span className="block text-base">Elora<span className="text-gold-500">Tech</span></span>
              <span className="block text-[10px] font-normal uppercase tracking-[0.25em] text-white/60">Institute</span>
            </span>
          </a>
          <nav aria-label="Main navigation" className="hidden items-center gap-4 xl:flex">
            {links.map(([label, path]) => <a key={path} href={home + path}
              className={label === "Certificates" ? "rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-gold-400" : "text-sm text-slate-300 transition hover:text-white"}>{label}</a>)}
            <a href={home + "/#programs"} className="rounded-lg bg-gold-500 px-4 py-2 text-sm font-semibold text-ink-900">Apply Now</a>
          </nav>
          <details className="relative xl:hidden">
            <summary className="cursor-pointer list-none rounded-lg border border-white/20 px-4 py-2 text-sm font-medium">Menu</summary>
            <nav aria-label="Mobile navigation" className="absolute right-0 z-20 mt-2 w-44 rounded-xl border border-white/10 bg-ink-800 p-2 shadow-lg">
              {links.map(([label, path]) => <a key={path} href={home + path} className="block rounded-lg px-3 py-2 text-sm text-white hover:bg-white/10">{label}</a>)}
              <a href={home + "/#programs"} className="block rounded-lg bg-gold-500 px-3 py-3 text-sm font-semibold text-ink-900">Apply Now</a>
            </nav>
          </details>
        </div>
      </header>
      <main id="main-content">{children}</main>
      <PublicFooter />
    </div>
  );
}
