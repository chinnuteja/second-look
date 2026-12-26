"use client";

import { useSyncExternalStore } from "react";
import { localToday, type Approval, type CheckId, type Day, type Evidence, type Judgement, type Person, type Rejection } from "@/engine";

/** A case the visitor brought themselves, from /try or from Tsenta. */
export interface OwnCase {
  rejection: Rejection;
  evidence: Evidence;
  judgement?: Judgement;
  message?: { subject: string; body: string };
  from: "try" | "tsenta";
}

export interface State {
  version: 1;
  /** Ids of the example news that is switched on. */
  news: string[];
  /** News the visitor wrote for the example. */
  ownNews: Evidence[];
  approvals: Record<string, Approval>;
  drafts: Record<string, string>;
  /** Keyed by evidence id, then rejection id. */
  judgements: Record<string, Record<string, Judgement>>;
  /** What the visitor told us about example jobs the post left unclear. */
  answers: Record<string, Partial<Record<CheckId, boolean>>>;
  me: Person | null;
  own: OwnCase[];
}

export const EMPTY: State = {
  version: 1,
  news: ["final-round"],
  ownNews: [],
  approvals: {},
  drafts: {},
  judgements: {},
  answers: {},
  me: null,
  own: [],
};

const KEY = "second-look";
let state: State = EMPTY;
let loaded = false;
let remote = false;
let saving: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

const parse = (raw: unknown): State | null =>
  raw && typeof raw === "object" && (raw as State).version === 1 ? { ...EMPTY, ...(raw as State) } : null;

function readBrowser(): State {
  try {
    return parse(JSON.parse(localStorage.getItem(KEY) ?? "null")) ?? EMPTY;
  } catch {
    return EMPTY;
  }
}

function save() {
  if (remote) {
    clearTimeout(saving);
    saving = setTimeout(() => {
      const body = JSON.stringify(state);
      // Browsers refuse keepalive requests over 64 KB, and a full import is bigger than that.
      void fetch("/api/state", { method: "PUT", headers: { "content-type": "application/json" }, body, keepalive: body.length < 20_000 }).catch(() => {});
    }, 400);
    return;
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private mode or full storage. Everything still works until the tab closes.
  }
}

/** The browser is the default home for data. A server is used only when one is set up. */
export async function connectStorage(hasServer: boolean) {
  if (!hasServer || remote) return;
  try {
    const res = await fetch("/api/state");
    if (!res.ok) return;
    const body = (await res.json()) as { state: unknown };
    remote = true;
    const saved = parse(body.state);
    if (saved) {
      state = saved;
      tell();
    } else if (state !== EMPTY) save();
    localStorage.removeItem(KEY);
  } catch {
    // Stay with the browser.
  }
}

export function update(change: (s: State) => Partial<State>) {
  get();
  state = { ...state, ...change(state) };
  save();
  tell();
}

export async function deleteEverything(): Promise<boolean> {
  clearTimeout(saving);
  state = EMPTY;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
  tell();
  try {
    return (await fetch("/api/state", { method: "DELETE" })).ok;
  } catch {
    return !remote;
  }
}

function get(): State {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    state = readBrowser();
  }
  return state;
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useStore = (): State => useSyncExternalStore(subscribe, get, () => EMPTY);

const never = () => () => {};
/** Pages are cached for an hour. The visitor's own calendar has the last word. */
export const useToday = (serverToday: Day): Day => useSyncExternalStore(never, () => localToday(), () => serverToday);
/** False on the server and for the first paint. */
export const useReady = (): boolean => useSyncExternalStore(never, () => true, () => false);
