import type { CSSProperties } from "react";
import type { LineShape, Span } from "@/lib/geometry";
import s from "./Line.module.css";

const place = ({ left, width }: Span): CSSProperties => ({ left: `${left}%`, width: `${width}%` });

/**
 * The one drawing in the product. An application, from the day it was sent.
 * Solid while the person was waiting, a pale band while the job stayed open
 * without them, and light where it is open and they have something new.
 */
export function Line({ shape, reopened = false }: { shape: LineShape; reopened?: boolean }) {
  return (
    <span className={s.line} data-reopened={reopened || undefined} aria-hidden="true">
      {shape.after.map((run) => (
        <i key={run.left} className={s.after} style={place(run)}>
          {run.width > 26 && "Job open"}
        </i>
      ))}
      {shape.shut.map((gap) => (
        <i key={gap.left} className={s.shut} style={place(gap)}>
          {gap.width > 20 && "Job closed"}
        </i>
      ))}
      <i className={s.waiting} style={place(shape.waiting)} />
      {shape.light && (
        <i className={s.joined} style={place({ left: shape.waiting.left + shape.waiting.width, width: shape.light.left - shape.waiting.left - shape.waiting.width })} />
      )}
      {shape.ahead && <i className={s.ahead} data-known={shape.ahead.known} style={place(shape.ahead)} />}
      {shape.light && <i className={s.light} style={place(shape.light)} />}
    </span>
  );
}
