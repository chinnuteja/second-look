import type { Metadata } from "next";
import Link from "next/link";
import s from "./plain.module.css";

export const metadata: Metadata = { title: "Nothing here" };

export default function NotFound() {
  return (
    <main id="main" className={s.plain}>
      <h1>There is nothing at this address</h1>
      <p>The link may be old, or missing a piece.</p>
      <p>
        <Link className="button" href="/">
          See the example
        </Link>
      </p>
    </main>
  );
}
