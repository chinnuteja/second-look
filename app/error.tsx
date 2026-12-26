"use client";

import s from "./plain.module.css";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className={s.plain}>
      <h1>This page stopped working</h1>
      <p>That is our fault, not yours. What you saved is still there.</p>
      <p>
        <button type="button" className="button" onClick={reset}>
          Try again
        </button>
      </p>
    </main>
  );
}
