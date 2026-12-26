import { z } from "zod";
import { isDay } from "@/engine";

const day = z.string().refine(isDay);
export const MAX_POST = 40_000;

export const EvidenceInput = z.object({
  id: z.string().min(1).max(60),
  kind: z.enum(["final_round", "shipped_project", "internship", "new_location", "work_permission"]),
  on: day,
  detail: z.string().min(3).max(400),
  value: z.string().max(60).optional(),
  keepPrivate: z.array(z.string().max(80)).max(5).optional(),
});

export const JudgeInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("example"), ids: z.array(z.string().max(60)).min(1).max(12), evidence: EvidenceInput }),
  z.object({ kind: z.literal("own"), title: z.string().min(1).max(300), post: z.string().min(1).max(MAX_POST), evidence: EvidenceInput }),
]);

export const PostInput = z.object({ url: z.string().min(4).max(600) });
