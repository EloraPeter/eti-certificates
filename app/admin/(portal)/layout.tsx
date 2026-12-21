"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, ClipboardList, FileBadge, Layers3, LogOut, Menu } from "lucide-react";
import { AdminAuthProvider, useAdminAuth } from "@/lib/auth/AdminAuthContext";

const NAV = [
  { href: "/admin/requests", label: "Requests", icon: ClipboardList },
  { href: "/admin/certificates", label: "Certificates", icon: Award },
  { href: "/admin/certificate-types", label: "Certificate types", icon: FileBadge },
  { href: "/admin/programs", label: "Program participants", icon: Layers3 },
];

function NavLinks({ pathname, compact = false }: { pathname: string; compact?: boolean }) {
  return <nav aria-label="Certificate admin sections" className="flex flex-col gap-1">
    {NAV.map(({ href, label, icon: Icon }) => {
      const active = pathname.startsWith(href);
      return <Link key={href} href={href} aria-current={active ? "page" : undefined}
        aria-label={compact ? label : undefined} title={compact ? label : undefined}
        onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
        className={`flex items-center rounded-lg text-sm font-medium transition-colors ${compact ? "h-10 w-10 justify-center" : "gap-3 px-3 py-2.5"} ${active ? "bg-white text-ink-900 shadow-sm" : "text-ink-700 hover:bg-white/70 hover:text-ink-900"}`}>
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />{!compact && label}
      </Link>;
    })}
  </nav>;
}

function Shell({ children }: { children: React.ReactNode }) {
  const { email, loading, signOut } = useAdminAuth();
  const pathname = usePathname();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-sm text-ink-700">Loading…</div>;
  return <div className="min-h-screen bg-paper-50">
    <a href="#certificate-main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ink-900 focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
    <header className="flex items-center justify-between border-b border-ink-900/10 bg-white px-4 py-3 md:hidden">
      <details className="relative">
        <summary aria-label="Open certificate navigation" className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-lg text-ink-800 hover:bg-paper-50"><Menu className="h-5 w-5" aria-hidden="true" /></summary>
        <div className="absolute left-0 top-12 z-20 w-64 rounded-xl2 border border-ink-900/10 bg-paper-50 p-3 shadow-md">
          <NavLinks pathname={pathname} />
          <button onClick={signOut} className="btn-outline mt-3 w-full"><LogOut className="h-4 w-4" aria-hidden="true" /> Sign out</button>
        </div>
      </details>
      <span className="text-sm font-semibold text-ink-900">ETI Certificates</span><span className="w-10" aria-hidden="true" />
    </header>
    <div className="md:flex">
      <aside className="hidden w-16 shrink-0 flex-col items-center border-r border-ink-900/10 bg-white/60 py-4 md:flex lg:hidden">
        <NavLinks pathname={pathname} compact />
        <button onClick={signOut} aria-label="Sign out" className="mt-4 flex h-10 w-10 items-center justify-center rounded-lg text-ink-700 hover:bg-white"><LogOut className="h-5 w-5" aria-hidden="true" /></button>
      </aside>
      <aside className="hidden w-64 shrink-0 border-r border-ink-900/10 bg-white/60 p-4 lg:block">
        <div className="px-2"><p className="font-display text-sm font-semibold text-ink-900">Elora Tech Institute</p><p className="mt-1 text-xs text-ink-700/70">Certificates · Admin</p></div>
        <div className="mt-6"><NavLinks pathname={pathname} /></div>
        <div className="mt-6 border-t border-ink-900/10 pt-4">
          {email && <p className="mb-3 break-all px-2 text-xs text-ink-700">{email}</p>}
          <button onClick={signOut} className="btn-outline w-full justify-start"><LogOut className="h-4 w-4" aria-hidden="true" /> Sign out</button>
        </div>
      </aside>
      <main id="certificate-main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"><div className="mx-auto max-w-7xl">{children}</div></main>
    </div>
  </div>;
}

export default function AdminPortalLayout({ children }: { children: React.ReactNode }) {
  return <AdminAuthProvider><Shell>{children}</Shell></AdminAuthProvider>;
}
