"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_LINKS = [
  { href: "/", label: "Advisor" },
  { href: "/scenarios", label: "Saved Scenarios" },
  { href: "/compare", label: "Compare" },
  { href: "/how-we-decide", label: "How We Decide" },
];

/**
 * Shared sticky top navigation bar across all CloudWise pages.
 */
export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-700 text-sm font-bold text-white shadow-sm">
            CW
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-slate-900">
              CloudWise
            </span>
            <span className="block text-[11px] text-slate-500">
              Service-Model &amp; Cost Advisor
            </span>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1" aria-label="Main navigation">
          {NAV_LINKS.map((link) => {
            const isActive =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href) ||
                  (link.href === "/scenarios" && pathname.startsWith("/scenario/"));

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-sky-50 text-sky-800"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          <Link
            href="/health"
            className="ml-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
            title="View live /health JSON"
          >
            /health
          </Link>
        </nav>
      </div>
    </header>
  );
}
