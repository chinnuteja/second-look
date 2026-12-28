"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { connectStorage, deleteEverything } from "@/lib/store";
import s from "./Shell.module.css";

export function Footer({ storesOnServer }: { storesOnServer: boolean }) {
  const path = usePathname();
  const [status, setStatus] = useState<"" | "done" | "failed">("");

  useEffect(() => void connectStorage(storesOnServer), [storesOnServer]);

  return (
    <footer className={s.footer} data-flush={path === "/" || undefined}>
      <div>
        <p>
          {storesOnServer
            ? "What you add here is kept under a random id, with no name or email attached."
            : "What you add here stays in this browser."}{" "}
          Second Look never sends a message for you.
        </p>
        <p>
          <button type="button" className="textButton" onClick={async () => setStatus((await deleteEverything()) ? "done" : "failed")}>
            Delete my data
          </button>{" "}
          <span role="status" className={s.status}>
            {status === "done" && "Deleted. Nothing is left."}
            {status === "failed" && "That didn’t work. Check your connection and try again."}
          </span>
        </p>
      </div>
      <div>
        {path !== "/tsenta" && (
          <p>
            <Link href="/tsenta">How this could fit inside Tsenta</Link>
          </p>
        )}
        <p className="quiet">Independent concept, not affiliated with Tsenta.</p>
      </div>
    </footer>
  );
}
