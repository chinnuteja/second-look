"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import type { CaseReview, LeaveReason } from "@/engine";
import { tidy } from "@/lib/copy";
import s from "./Wall.module.css";

const No = memo(function No({ id, gone, order, near }: { id: string; gone: boolean; order: number; near: boolean }) {
  return (
    <span aria-hidden="true" className={s.no} data-id={id} data-gone={gone || undefined} data-near={near || undefined} style={{ "--o": order } as CSSProperties}>
      No
    </span>
  );
});

interface Props {
  cases: CaseReview[];
  /** Reasons that have been applied so far. */
  gone: Set<LeaveReason>;
  done: boolean;
  label: string;
  size?: "wide" | "small";
}

/** Every rejection as the word it was. The ones that change, change on the wall. */
export function Wall({ cases, gone, done, label, size = "wide" }: Props) {
  const router = useRouter();
  const [near, setNear] = useState<string | null>(null);
  const idAt = (e: PointerEvent | MouseEvent) => (e.target as HTMLElement).closest<HTMLElement>("[data-id]")?.dataset.id ?? null;
  const nearCase = done ? cases.find((c) => c.rejection.id === near) : undefined;
  const ripple = new Map<string, number>();

  return (
    <div className={s.wall} data-size={size}>
      <p className="srOnly">{label}</p>
      <div
        className={s.grid}
        onPointerMove={done ? (e) => e.pointerType === "mouse" && setNear(idAt(e)) : undefined}
        onPointerLeave={(e) => e.pointerType === "mouse" && setNear(null)}
        onClick={(e) => {
          const id = idAt(e);
          if (!done || !id) return;
          // A mouse has already seen the reason. A finger sees it first, and opens it with the next tap.
          if (near === id) router.push(`/case/${id}`);
          else setNear(id);
        }}
      >
        {cases.map((c) => {
          const { verdict, rejection: r } = c;
          if (done && (verdict.kind === "reopen" || verdict.kind === "reopened")) {
            return (
              <Link key={r.id} href={`/case/${r.id}`} className={s.yet}>
                <span>
                  <span aria-hidden="true">Not yet</span>
                  <span className="srOnly">
                    {r.title}, {r.company}: not a final no
                  </span>
                </span>
              </Link>
            );
          }
          const key = verdict.kind === "leave" ? verdict.reason : "";
          const order = ripple.get(key) ?? 0;
          ripple.set(key, order + 1);
          return <No key={r.id} id={r.id} gone={verdict.kind === "leave" && (done || gone.has(verdict.reason))} order={order} near={near === r.id} />;
        })}
      </div>
      <p className={s.key} aria-hidden="true">
        {nearCase ? (
          <>
            <b>
              {nearCase.rejection.title}, {nearCase.rejection.company}.
            </b>{" "}
            {tidy((nearCase.checks.find((k) => k.result === "fail") ?? nearCase.checks.find((k) => k.result === "unknown") ?? nearCase.checks.at(-1))?.finding ?? "")}
          </>
        ) : (
          <>Every “No” is one job.{done && " Pick any of them to see why."}</>
        )}
      </p>
    </div>
  );
}
