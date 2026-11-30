"use client";

import { MoreHorizontal, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ProgressRing } from "@/components/ui/progress";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useHydrated, useStatsCtx, useToday } from "@/lib/hooks";
import { dayStat } from "@/lib/stats";
import { useStore } from "@/lib/store";
import { cn, pct } from "@/lib/utils";
import { WelcomeDialog } from "@/components/onboarding/welcome-dialog";
import { Logo, LogoMark } from "./logo";
import { NAV, isActive } from "./nav";
import { ThemeToggle } from "./theme";

function TodayWidget() {
  const ctx = useStatsCtx();
  const today = useToday();
  const stat = useMemo(() => dayStat(ctx, today), [ctx, today]);
  if (stat.scheduled === 0) return null;
  const value = pct(stat.done, stat.scheduled);
  return (
    <Link
      href="/habits"
      className="group flex items-center gap-3 rounded-xl border border-border bg-surface p-3 transition-colors hover:border-border-strong"
    >
      <ProgressRing value={value} size={40} stroke={4} label={`Hoy: ${value} %`}>
        <span className="text-[10px] font-semibold tabular">{value}%</span>
      </ProgressRing>
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-fg">Hoy</p>
        <p className="text-xs text-fg-muted tabular">
          {stat.done} de {stat.scheduled} hábitos
        </p>
      </div>
    </Link>
  );
}

function SidebarNav({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Principal" className="mt-5 flex flex-1 flex-col gap-0.5">
      {NAV.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
              active ? "bg-surface-3 text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg",
            )}
          >
            <item.icon className={cn("size-[18px]", active ? "text-accent" : "text-fg-subtle")} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function LiveSidebarNav() {
  return <SidebarNav pathname={usePathname()} />;
}

function Sidebar({ hydrated }: { hydrated: boolean }) {
  const name = useStore((s) => s.prefs.name);
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface/60 px-3 py-4 lg:flex">
      <div className="flex items-center justify-between px-2">
        <Link href="/" aria-label="KAIZEN, inicio" className="rounded-md">
          <Logo />
        </Link>
        <ThemeToggle />
      </div>
      <Button asChild className="mx-1 mt-6" size="md">
        <Link href="/goals/new">
          <Plus /> Nuevo objetivo
        </Link>
      </Button>
      <Suspense fallback={<SidebarNav pathname="" />}>
        <LiveSidebarNav />
      </Suspense>
      <div className="space-y-3 px-1">
        {hydrated && <TodayWidget />}
        {hydrated && name && (
          <Link
            href="/settings"
            className="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-sm text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-soft-fg">
              {name.charAt(0).toUpperCase()}
            </span>
            <span className="truncate">{name}</span>
          </Link>
        )}
      </div>
    </aside>
  );
}

const MOBILE_TABS = ["/", "/goals", "/habits", "/calendar"];

function MobileNav() {
  return (
    <Suspense fallback={<MobileNavInner pathname="" />}>
      <LiveMobileNav />
    </Suspense>
  );
}

function LiveMobileNav() {
  return <MobileNavInner pathname={usePathname()} />;
}

function MobileNavInner({ pathname }: { pathname: string }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const tabs = NAV.filter((n) => MOBILE_TABS.includes(n.href));
  const more = NAV.filter((n) => !MOBILE_TABS.includes(n.href));
  const moreActive = more.some((n) => isActive(pathname, n.href));
  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-bg/85 px-4 backdrop-blur-md lg:hidden">
        <Link href="/" aria-label="KAIZEN, inicio">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Button asChild size="icon-sm" aria-label="Nuevo objetivo">
            <Link href="/goals/new">
              <Plus />
            </Link>
          </Button>
        </div>
      </header>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/90 backdrop-blur-md pb-safe lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                    active ? "text-accent" : "text-fg-muted",
                  )}
                >
                  <item.icon className="size-[22px]" strokeWidth={active ? 2.2 : 1.8} />
                  {item.short ?? item.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              className={cn(
                "flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium",
                moreActive ? "text-accent" : "text-fg-muted",
              )}
            >
              <MoreHorizontal className="size-[22px]" />
              Más
            </button>
          </li>
        </ul>
      </nav>
      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent title="Más secciones">
          <ul className="-mx-2 flex flex-col">
            {more.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-3.5 text-[15px] font-medium",
                    isActive(pathname, item.href) ? "bg-surface-3 text-fg" : "text-fg hover:bg-surface-2",
                  )}
                >
                  <item.icon className="size-5 text-fg-muted" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const onboarded = useStore((s) => s.prefs.onboarded);
  return (
    <div className="flex min-h-dvh">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-lg bg-accent px-3 py-2 text-accent-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Saltar al contenido
      </a>
      <Sidebar hydrated={hydrated} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav />
        <main id="contenido" className="flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
          <div className="mx-auto w-full max-w-6xl">{hydrated ? children : <PageSkeleton />}</div>
        </main>
      </div>
      {hydrated && !onboarded && <WelcomeDialog />}
    </div>
  );
}

export { LogoMark };
