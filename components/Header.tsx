"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import s from "./Shell.module.css";

export function Header() {
  const path = usePathname();
  const example = path === "/" || path.startsWith("/case/");
  return (
    <div className={path === "/" || path === "/tsenta" ? "night" : undefined}>
    <header className={s.header}>
      <Link href="/" className={s.mark}>
        <svg viewBox="0 0 30 12" width="30" height="12" aria-hidden="true">
          <path d="M0 6h11M17 6h13" stroke="currentColor" strokeWidth="2.5" />
        </svg>
        Second Look
      </Link>
      {example && (
        <span className={s.example}>
          Example data<span className={s.wide}>: invented people and invented companies</span>
        </span>
      )}
      <nav aria-label="Main">
        {path !== "/tsenta" && (
          <Link href="/tsenta" className={s.wideLink}>
            Inside Tsenta
          </Link>
        )}
        {path === "/try" ? <Link href="/">See the example</Link> : <Link href="/try">Try yours</Link>}
      </nav>
    </header>
    </div>
  );
}
