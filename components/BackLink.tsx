import Link from "next/link";
import type { ReactNode } from "react";
import s from "./BackLink.module.css";

export const BackLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <p className={s.back}>
    <Link href={href}>
      <svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true">
        <path d="M7 1L2 6l5 5M2 6h14" fill="none" stroke="currentColor" strokeWidth="1.75" />
      </svg>
      {children}
    </Link>
  </p>
);
