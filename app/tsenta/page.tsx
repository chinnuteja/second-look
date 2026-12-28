import type { Metadata } from "next";
import Link from "next/link";
import { Junction } from "@/components/Junction";
import s from "./page.module.css";

export const metadata: Metadata = {
  title: "Inside Tsenta",
  description: "One person’s no is another person’s yes. Where a second look would sit in Tsenta, for people and then for companies.",
};

export default function TsentaPage() {
  return (
    <main id="main" data-wide="">
      <section className={`night ${s.hero}`} aria-label="The idea">
        <div className="wrap">
          <header className={s.top}>
            <h1>One person’s no is another person’s yes.</h1>
            <p>Someone turns an offer down, and the job is posted again. The person who came second may still want it, and may never hear.</p>
          </header>
          <Junction />
        </div>
      </section>

      <div className={`wrap ${s.below}`}>
        <ol className={s.steps}>
          <li>
            <span>Now</span>
            <h2>Something new about you</h2>
            <p>An interview in one application is news for every old no. Tsenta already tracks both.</p>
          </li>
          <li>
            <span>Next</span>
            <h2>Something new about the job</h2>
            <p>The same job is posted again. Tsenta already tracks who interviewed for it, so it could tell them first.</p>
          </li>
          <li>
            <span>Then</span>
            <h2>The employer side</h2>
            <p>You say you’re building it. It could open with this: people a company already met, who still want the job.</p>
          </li>
        </ol>
        <div className={s.promise}>
          <p>It only reads. It never says who turned an offer down. Nothing is sent without a yes.</p>
          <Link href="/" className="button">
            See it work
          </Link>
        </div>
      </div>
    </main>
  );
}
