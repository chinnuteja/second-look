import type { Metadata } from "next";
import { Suspense } from "react";
import { Try } from "@/components/Try";
import { localToday } from "@/engine";
import { hasAi } from "@/server/env";
import { tsentaReady } from "@/server/tsenta-auth";

export const metadata: Metadata = {
  title: "Try it with yours",
  description: "One job that said no, and one thing that happened since. Get a straight answer.",
};
/** Reads its settings on every visit, so a new key works at once. */
export const dynamic = "force-dynamic";

export default function TryPage() {
  return (
    <main id="main">
      <Suspense>
        <Try today={localToday()} hasAi={hasAi()} tsenta={tsentaReady()} />
      </Suspense>
    </main>
  );
}
