"use client";

import { useSyncExternalStore } from "react";
import { localToday, type Approval, type CheckId, type Day, type Evidence, type Judgement, type Person, type Rejection } from "@/engine";

/** A case the visitor brought themselves, from /try or from Tsenta. */
export interface OwnCase {
  rejection: Rejection;
  /** Missing when the job is what changed, and nothing about the person has to. */
  evidence?: Evidence;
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
let waiting: ReturnType<typeof setTimeout> | undefined;
let sending: Promise<void> | undefined;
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

/** With a server, the browser still keeps each change until the server has confirmed it. */
function keep(value: State | null) {
  try {
    if (value) localStorage.setItem(KEY, JSON.stringify(value));
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode or full storage. Everything still works until the tab closes.
  }
}

function save() {
  keep(state);
  if (!remote) return;
  clearTimeout(waiting);
  waiting = setTimeout(send, 400);
}

/** One save at a time, so an older one can never land on top of a newer one. */
function send(): Promise<void> {
  waiting = undefined;
  sending ??= (async () => {
    const sent = state;
    let ok = false;
    try {
      ok = (await fetch("/api/state", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(sent) })).ok;
    } catch {
      // Offline. The change stays in the browser and goes up with the next one, or on the next visit.
    }
    sending = undefined;
    if (!ok) return;
    if (state === sent) keep(null);
    else if (waiting === undefined && state !== EMPTY) await send();
  })();
  return sending;
}

/** The browser is the default home for data. A server is used only when one is set up. */
export async function connectStorage(hasServer: boolean) {
  if (!hasServer || remote) return;
  try {
    const res = await fetch("/api/state");
    if (!res.ok) return;
    const saved = parse(((await res.json()) as { state: unknown }).state);
    remote = true;
    // Anything still in the browser is newer than what the server has.
    if (get() !== EMPTY) await send();
    else if (saved) {
      state = saved;
      tell();
    }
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
  clearTimeout(waiting);
  waiting = undefined;
  state = EMPTY;
  keep(null);
  tell();
  try {
    await sending; // A save on its way must not arrive after the delete.
    keep(null);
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
