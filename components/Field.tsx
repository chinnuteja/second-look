"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useMemo, useState, type CSSProperties, type PointerEvent } from "react";
import { short, type CaseReview, type Day, type Evidence, type LeaveReason } from "@/engine";
import { NEWS_SHORT } from "@/lib/copy";
import { at, fieldDomain, shapeOf, type Domain, type LineShape } from "@/lib/geometry";
import s from "./Field.module.css";
import { Line } from "./Line";

type RowState = "live" | "gone" | "lifted";

const Row = memo(function Row({ id, state, quiet, lifted, shape }: { id: string; state: RowState; quiet: number; lifted: number; shape: LineShape }) {
  return (
    <div className={s.row} data-id={id} data-state={state} style={{ "--q": quiet, "--l": lifted } as CSSProperties}>
      <Line shape={shape} size="hair" />
    </div>
  );
});

function months({ start, end }: Domain): Array<{ day: Day; name: string }> {
  const out = [];
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCDate(1);
  for (d.setUTCMonth(d.getUTCMonth() + 1); d.toISOString().slice(0, 10) < end; d.setUTCMonth(d.getUTCMonth() + 1)) {
    const day = d.toISOString().slice(0, 10);
    out.push({ day, name: short(day).slice(0, 3) });
  }
  return out;
}

interface Props {
  cases: CaseReview[];
  today: Day;
  evidence: Evidence[];
  showNews: boolean;
  gone: Set<LeaveReason>;
  done: boolean;
  label: string;
}

/** Every rejection at once, on one shared stretch of time. */
export function Field({ cases, today, evidence, showNews, gone, done, label }: Props) {
  const router = useRouter();
  const [near, setNear] = useState<string | null>(null);
  const domain = useMemo(() => fieldDomain(cases, today), [cases, today]);
  const shapes = useMemo(() => new Map(cases.map((c) => [c.rejection.id, shapeOf(c, today, domain)])), [cases, today, domain]);

  const isLifted = (c: CaseReview) => done && (c.verdict.kind === "reopen" || c.verdict.kind === "reopened");
  const total = cases.filter(isLifted).length;
  let quiet = 0;
  let lifted = 0;
  const rows = cases.map((c) => {
    const up = isLifted(c);
    const state: RowState = up ? "lifted" : c.verdict.kind === "leave" && (done || gone.has(c.verdict.reason)) ? "gone" : "live";
    const row = { c, state, quiet, lifted };
    if (up) lifted++;
    else quiet++;
    return row;
  });

  const pick = (e: PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-id]");
    setNear(el?.dataset.id ?? null);
  };
  const nearCase = done ? cases.find((c) => c.rejection.id === near && c.verdict.kind === "leave") : undefined;

  return (
    <div className={s.field} style={{ "--total": cases.length, "--lifted": total } as CSSProperties}>
      <div
        className={s.rows}
        onPointerMove={done ? pick : undefined}
        onPointerLeave={() => setNear(null)}
        onClick={(e) => {
          const id = (e.target as HTMLElement).closest<HTMLElement>("[data-id]")?.dataset.id;
          if (done && id && !(e.target as HTMLElement).closest("a")) router.push(`/case/${id}`);
        }}
      >
        <div role="img" aria-label={label}>
          {rows.map(({ c, state, quiet, lifted }) => (
            <Row key={c.rejection.id} id={c.rejection.id} state={state} quiet={quiet} lifted={lifted} shape={shapes.get(c.rejection.id)!} />
          ))}
        </div>

        {evidence.map((e, i) => (
          <div key={e.id} className={s.news} data-shown={showNews || undefined} style={{ left: `${at(e.on, domain)}%`, "--i": i } as CSSProperties}>
            {i === 0 && <span>{evidence.length > 1 ? "Your news" : NEWS_SHORT[e.kind]}</span>}
          </div>
        ))}

        {rows
          .filter((r) => r.state === "lifted")
          .map(({ c, quiet, lifted }) => (
            <Link
              key={c.rejection.id}
              href={`/case/${c.rejection.id}`}
              className={s.up}
              style={{ "--q": quiet, "--l": lifted } as CSSProperties}
            >
              <span className={s.title}>
                <b>{c.rejection.title}</b>
                <span>{c.verdict.kind === "reopened" ? "Reopened" : c.rejection.company}</span>
              </span>
              <Line shape={shapes.get(c.rejection.id)!} size="strip" reopened={c.verdict.kind === "reopened"} />
            </Link>
          ))}
        {nearCase && <NearRow row={rows.find((r) => r.c === nearCase)!} />}
      </div>

      <div className={s.axis} aria-hidden="true">
        {months(domain).filter((m) => Math.abs(at(m.day, domain) - at(today, domain)) > 14).map((m) => (
          <span key={m.day} style={{ left: `${at(m.day, domain)}%` }}>
            {m.name}
          </span>
        ))}
        <span className={s.today} style={{ left: `${at(today, domain)}%` }}>
          Today
        </span>
      </div>

      <p className={s.key} aria-hidden="true">
        {nearCase ? (
          <>
            <b>
              {nearCase.rejection.title}, {nearCase.rejection.company}.
            </b>{" "}
            {(nearCase.checks.find((k) => k.result === "fail") ?? nearCase.checks.find((k) => k.result === "unknown"))?.finding}
          </>
        ) : (
          <>Each line is one job. Thick while you waited, thin while it stayed open without you.</>
        )}
      </p>
    </div>
  );
}

function NearRow({ row }: { row: { quiet: number; lifted: number } }) {
  return <div className={s.near} style={{ "--q": row.quiet, "--l": row.lifted } as CSSProperties} />;
}
