"use client";

import type { Evidence, Judgement } from "@/engine";

/** Ask the server to read example posts against new evidence. Null means it could not. */
export async function askForExample(
  waiting: Array<{ rejectionId: string; evidence: Evidence }>,
): Promise<Record<string, Record<string, Judgement>> | null> {
  const byEvidence = new Map<string, { evidence: Evidence; ids: string[] }>();
  for (const { rejectionId, evidence } of waiting) {
    const group = byEvidence.get(evidence.id) ?? { evidence, ids: [] };
    group.ids.push(rejectionId);
    byEvidence.set(evidence.id, group);
  }
  try {
    const answers = await Promise.all(
      [...byEvidence.values()].map(async ({ evidence, ids }) => {
        const res = await fetch("/api/judge", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind: "example", ids, evidence }),
        });
        if (!res.ok) throw new Error(String(res.status));
        return [evidence.id, ((await res.json()) as { judgements: Record<string, Judgement> }).judgements] as const;
      }),
    );
    return Object.fromEntries(answers);
  } catch {
    return null;
  }
}
