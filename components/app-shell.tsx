import Link from "next/link";
import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { eyebrow } from "@/components/ui";

export function AppShell({
  title,
  eyebrowText,
  back,
  children,
}: {
  title?: string;
  eyebrowText?: string;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col pb-28 pt-[env(safe-area-inset-top)]">
      <header className="px-5 pb-4 pt-6">
        {back ? (
          <Link href={back.href} className="text-base font-medium text-teal-800">
            ← {back.label}
          </Link>
        ) : null}
        {eyebrowText ? <p className={`${eyebrow} ${back ? "mt-3" : ""}`}>{eyebrowText}</p> : null}
        {title ? <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">{title}</h1> : null}
      </header>
      <main className="flex flex-1 flex-col gap-4 px-5">{children}</main>
      <BottomNav />
    </div>
  );
}
