import Image from "next/image";

const home = "https://www.eloratechinstitute.com";
const columns = [
  { title: "Institute", links: [["About", home + "/#about"], ["Programs", home + "/#programs"], ["Courses", home + "/#courses"], ["Ecosystem", home + "/#ecosystem"], ["FAQ", home + "/#faq"], ["Contact", home + "/#contact"]] },
  { title: "Work With ETI", links: [["Services", home + "/#services"], ["Start a Project", home + "/#services"], ["Course Catalogue", home + "/#courses"], ["Telegram", "https://t.me/eloratechinstitute"], ["GitHub", "https://github.com/EloraPeter"]] },
  { title: "Ecosystem", links: [["Cohort Platform", "https://cohort.eloratechinstitute.com"], ["Student Portal", "https://cohort.eloratechinstitute.com/login"], ["Certificate Hub", home + "/certificates"], ["Certificate Verification", home + "/certificates/verify"]] },
];
const socials = [["TikTok", "https://www.tiktok.com/@eloratechinstitute"], ["GitHub", "https://github.com/EloraPeter"], ["Telegram", "https://t.me/eloratechinstitute"], ["YouTube", "https://www.youtube.com/@EloraTechInstitute"], ["Instagram", "https://www.instagram.com/eloratechinstitute"], ["Facebook", "https://www.facebook.com/profile.php?id=61574697245670"]];

export function PublicFooter() {
  return <footer className="border-t border-white/10 bg-[#0f172a] text-white">
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      <div className="grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="col-span-2 lg:col-span-1">
          <a href={home} className="inline-flex items-center gap-3">
            <Image src="/eti-logo1.jpg" alt="" width={45} height={45} className="h-11 w-11 rounded object-cover" />
            <span className="font-display font-semibold leading-tight">Elora<span className="text-[#f59e0b]">Tech</span><span className="block text-[10px] font-normal uppercase tracking-[0.25em] text-white/60">Institute</span></span>
          </a>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">Building an ecosystem where education, software, innovation, research and entrepreneurship come together to shape the future of Africa.</p>
        </div>
        {columns.map(column => <nav key={column.title} aria-label={column.title}>
          <h2 className="mb-3 font-semibold">{column.title}</h2>
          <ul className="space-y-1">{column.links.map(([label, href]) => <li key={label}><a href={href} className="inline-flex min-h-9 items-center text-sm text-slate-300 hover:text-white hover:underline">{label}</a></li>)}</ul>
        </nav>)}
      </div>
      <div className="mt-8 flex flex-col gap-4 border-t border-white/15 pt-5 text-sm text-slate-300 sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} Elora Tech Institute. All rights reserved.</p>
        <nav aria-label="Social links" className="flex flex-wrap gap-x-4 gap-y-2">{socials.map(([label, href]) => <a key={label} href={href} className="inline-flex min-h-9 items-center hover:text-white hover:underline">{label}</a>)}</nav>
      </div>
    </div>
  </footer>;
}

