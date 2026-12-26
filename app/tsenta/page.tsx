import type { Metadata } from "next";
import Link from "next/link";
import s from "./page.module.css";

export const metadata: Metadata = {
  title: "Inside Tsenta",
  description: "Where a second look would sit in the job search, and what it would read.",
};

/** One line, from finding a job to getting it back. The whole page is this drawing and a few sentences. */
const LINE = [
  { kind: "work", name: "Find" },
  { kind: "work", name: "Tailor" },
  { kind: "work", name: "Apply" },
  { kind: "work", name: "Track", reads: "Applications and their stages" },
  { kind: "no", name: "They said no", reads: "The email, and a job post that is often still open" },
  { kind: "light", name: "Something new", reads: "An interview somewhere else" },
  { kind: "look", name: "Second Look", reads: "Every old no, checked again" },
  { kind: "back", name: "Reopened", reads: "One message, approved by you" },
] as const;

export default function TsentaPage() {
  return (
    <main id="main" className={s.page}>
      <h1>One more step, after Track</h1>
      <p className={s.lead}>
        Tsenta already sees every application, stage and rejection email. So it can notice this first: an interview in one application is new evidence for all the
        others.
      </p>

      <ol className={s.line}>
        {LINE.map((step) => (
          <li key={step.name} data-kind={step.kind}>
            <i aria-hidden="true" />
            <div>
              <b>{step.name}</b>
              {"reads" in step && <span>{step.reads}</span>}
            </div>
          </li>
        ))}
      </ol>

      <div className={s.notes}>
        <p>Plain checks run first. AI only reads the jobs that pass. At most two come back in a week, and most weeks it should say “Leave it”.</p>
        <div>
          <p>It needs read access only. Nothing here applies or sends.</p>
          <p className={s.see}>
            <Link href="/">See it happen</Link>
          </p>
        </div>
        <p>
          <b>Later:</b> reopening is free for the company. A good conversation can lead to one of Tsenta’s paid finalists.
        </p>
      </div>
    </main>
  );
}
