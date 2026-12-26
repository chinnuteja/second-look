import type { CSSProperties } from "react";
import type { LineShape, Span } from "@/lib/geometry";
import s from "./Line.module.css";

const place = ({ left, width }: Span): CSSProperties => ({ left: `${left}%`, width: `${width}%` });

/**
 * The one drawing in the product. An application, from the day it was sent.
 * Solid while the person was waiting, a pale band while the job stayed open
 * without them, and light where it is open and they have something new.
 */
export function Line({ shape, size, reopened = false }: { shape: LineShape; size: "hair" | "strip" | "drawing"; reopened?: boolean }) {
  return (
    <span className={`${s.line} ${s[size]}`} data-reopened={reopened || undefined} aria-hidden="true">
      {shape.after.map((run) => (
        <i key={run.left} className={s.after} style={place(run)}>
          {size === "drawing" && run.width > 28 && "Job open"}
        </i>
      ))}
      <i className={s.waiting} style={place(shape.waiting)} />
      {size !== "hair" && shape.light && (
        <i className={s.joined} style={place({ left: shape.waiting.left + shape.waiting.width, width: shape.light.left - shape.waiting.left - shape.waiting.width })} />
      )}
      {shape.ahead && <i className={s.ahead} data-known={shape.ahead.known} style={place(shape.ahead)} />}
      {shape.light && <i className={s.light} style={place(shape.light)} />}
    </span>
  );
}
