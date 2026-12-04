"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Clapperboard } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Vídeos" },
  { href: "/novo", label: "Novo" },
  { href: "/canais", label: "Canais" },
  { href: "/sistema", label: "Sistema" },
];

function Nav({ path }: { path: string | null }) {
  const active = (href: string) =>
    path !== null && (href === "/" ? path === "/" || path.startsWith("/videos") : path.startsWith(href));
  return (
    <nav className="ml-auto flex gap-1">
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          className={cn(
            "rounded-lg px-2.5 py-1.5 text-sm font-medium text-neutral-400",
            active(n.href) && "bg-[#84CC16]/15 text-[#84CC16]",
          )}
        >
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

function ActiveNav() {
  return <Nav path={usePathname()} />;
}

export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-neutral-900 bg-[#111111]/95 backdrop-blur">
      <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <Clapperboard className="size-5 text-[#84CC16]" />
          <span className="text-lg font-extrabold tracking-tight">
            f<span className="text-[#84CC16]">flow</span>
          </span>
        </Link>
        <Suspense fallback={<Nav path={null} />}>
          <ActiveNav />
        </Suspense>
      </div>
    </header>
  );
}
