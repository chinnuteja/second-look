"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

export type Stage = "all" | "news" | "checking" | "done";
export interface Moment {
  stage: Stage;
  /** While checking: how many reasons have been applied so far. */
  step: number;
}

const HOLD = { all: 1600, news: 1900, step: 480, last: 400 };

/** Played once per visit. Coming back from a case should not repeat it. */
let played = false;

/** The opening as a small state machine. Every move can be cut short. */
export function useOpening(steps: number) {
  const [now, setNow] = useState<Moment>(() => (played ? { stage: "done", step: steps } : { stage: "all", step: 0 }));

  useEffect(() => {
    if (now.stage === "done") {
      played = true;
      return;
    }
    const [wait, next]: [number, Moment] =
      now.stage === "all"
        ? [HOLD.all, { stage: "news", step: 0 }]
        : now.stage === "news"
          ? [HOLD.news, { stage: "checking", step: 1 }]
          : now.step < steps
            ? [HOLD.step, { stage: "checking", step: now.step + 1 }]
            : [HOLD.last, { stage: "done", step: steps }];
    const timer = setTimeout(() => setNow(next), wait);
    return () => clearTimeout(timer);
  }, [now, steps]);

  return {
    now,
    skip: useCallback(() => setNow((m) => ({ ...m, stage: "done" })), []),
    replay: useCallback(() => setNow({ stage: "all", step: 0 }), []),
    /** New evidence: no need to introduce the 84 again. */
    recheck: useCallback(() => setNow({ stage: "news", step: 0 }), []),
  };
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)");
export const useReducedMotion = (): boolean =>
  useSyncExternalStore(
    (l) => {
      const q = reduced();
      q.addEventListener("change", l);
      return () => q.removeEventListener("change", l);
    },
    () => reduced().matches,
    () => false,
  );

/** Counts towards a number, from wherever it is now. */
export function useCount(target: number, ms = 420): number {
  const calm = useReducedMotion();
  const [shown, setShown] = useState(target);
  useEffect(() => {
    if (calm) return;
    let frame = 0;
    let from: number | null = null;
    const start = performance.now();
    const tick = (time: number) => {
      const t = Math.min(1, (time - start) / ms);
      setShown((current) => {
        from ??= current;
        return Math.round(from + (target - from) * (1 - (1 - t) ** 3));
      });
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms, calm]);
  return calm ? target : shown;
}

/** True once it has been on screen, so a drawing lower down waits for its reader. */
export function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const watch = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setSeen(true), { rootMargin: "0px 0px -22% 0px" });
    watch.observe(el);
    return () => watch.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}
