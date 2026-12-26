"use client";

import { useState } from "react";
import type { Rejection } from "@/engine";
import s from "./TryForm.module.css";

interface Props {
  connected: string | null;
  active: boolean;
  found: number;
  error?: string;
  onImported: (rejections: Rejection[]) => void;
  onLeave: () => void;
}

/** Shown only when this copy is set up for it. Reads applications and job emails, and nothing else. */
export function TsentaImport({ connected, active, found, error, onImported, onLeave }: Props) {
  const [status, setStatus] = useState<"" | "busy" | "failed" | "expired" | "empty">("");

  const bringIn = async () => {
    setStatus("busy");
    try {
      const res = await fetch("/api/tsenta/import", { method: "POST" });
      if (res.status === 401) return setStatus("expired");
      if (!res.ok) return setStatus("failed");
      const { rejections } = (await res.json()) as { rejections: Rejection[] };
      if (rejections.length === 0) return setStatus("empty");
      onImported(rejections);
      setStatus("");
    } catch {
      setStatus("failed");
    }
  };

  if (active && found > 0) {
    return (
      <div className={s.found}>
        <p className={s.jobTitle}>{found} rejections from Tsenta</p>
        <p>Tell us what’s new and we will check all of them.</p>
        <button type="button" className="textButton" onClick={onLeave}>
          Use one job instead
        </button>
      </div>
    );
  }
  return (
    <div data-error={error ? true : undefined}>
      {connected === "connected" && status !== "expired" ? (
        <button type="button" className="button" data-quiet="" disabled={status === "busy"} onClick={bringIn}>
          {status === "busy" ? "Reading your applications…" : "Bring in my rejections from Tsenta"}
        </button>
      ) : (
        <a className="button" data-quiet="" href="/api/tsenta/connect">
          Connect Tsenta
        </a>
      )}
      <p className={s.hint} style={{ marginTop: 10 }}>
        We only read your applications, their stages and rejection emails. We never apply, reply or change anything.
      </p>
      <p role="status">
        {(connected === "failed" || status === "failed") && "That didn’t work. Nothing was changed in your Tsenta account."}
        {status === "expired" && "Your sign-in has ended. Connect again to continue."}
        {status === "empty" && "We didn’t find any rejections in the last six months. That’s a good sign."}
      </p>
      {error && <p className={s.error}>{error}</p>}
    </div>
  );
}
