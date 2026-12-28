"use client";

import Link from "next/link";
import { daysBetween, span, worthReopening, type Day, type LeaveReason } from "@/engine";
import { useSeatExample } from "@/lib/example";
import { Card } from "./Results";
import s from "./SeatStory.module.css";
import { useSeen } from "./use-opening";
import { Wall } from "./Wall";

const NUMBERS = ["Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
/** "8 weeks" opens a sentence better as "Eight weeks". */
const inWords = (gap: string) => gap.replace(/^\d+/, (n) => NUMBERS[Number(n) - 2] ?? n);
const NONE = new Set<LeaveReason>();

/** The other way a no can change: nothing about you, everything about the job. */
export function SeatStory({ today }: { today: Day }) {
  const { review, person } = useSeatExample(today);
  const [ref, seen] = useSeen<HTMLDivElement>();
  const back = worthReopening(review).find((c) => c.seat);
  if (!back?.seat) return null;
  const gap = span(daysBetween(back.rejection.rejectedOn, back.seat.againOn));

  return (
    <section className={s.story} aria-labelledby="seat">
      <div className={`wrap ${s.inner}`}>
        <div className={s.words}>
          <h2 id="seat">Or the seat opens again</h2>
          <p>
            This time nothing is new about you. {person.name.split(" ")[0]}, in {person.places[0]}, reached the final round and heard no. {inWords(gap)} later, the same job is posted again.
          </p>
          <p>
            Maybe the person they chose never joined. We can’t know, so we never say it. We only say: <b>the seat is open, and they have already met you.</b>
          </p>
          <div ref={ref} className={s.wall}>
            <Wall
              cases={review.cases}
              gone={NONE}
              done={seen}
              size="small"
              label={`${review.cases.length} rejections for ${person.name}, each drawn as the word no. One is worth a second look.`}
            />
          </div>
        </div>
        <Card c={back} today={today} />
        <p className={s.more}>
          <Link href="/tsenta">What this could become inside Tsenta</Link>
        </p>
      </div>
    </section>
  );
}
