"use client";

import { useSearchParams } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { addDays, COUNTRIES, countryName, isDay, seatOpenAgain, secondPerson, short, tidyDetail, type Day, type Evidence, type EvidenceKind, type Person, type Rejection } from "@/engine";
import { NEWS } from "@/lib/copy";
import type { OwnCase } from "@/lib/store";
import type { JobResult } from "@/server/job-post";
import { PLACEHOLDER, plainDetail } from "./NewsDialog";
import { TsentaImport } from "./TsentaImport";
import s from "./TryForm.module.css";

type Fetched = { status: "idle" | "loading" } | JobResult | { status: "busy" } | { status: "offline" };
type Errors = Partial<Record<"job" | "title" | "company" | "post" | "applied" | "rejected" | "interview" | "open" | "again" | "detail" | "on" | "places" | "years", string>>;

const TROUBLE: Partial<Record<Fetched["status"], string>> = {
  unsupported: "We can read links from Greenhouse, Lever and Ashby. For any other page, paste the text of the job post.",
  unreachable: "The job board didn’t answer. Try again in a moment, or paste the text of the job post.",
  busy: "That’s a lot of links in a short time. Wait a few minutes, or paste the text of the job post.",
  offline: "We couldn’t connect. Check your connection and try again.",
};

interface FieldProps {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}
const Field = ({ id, label, hint, error, children }: FieldProps) => (
  <div className={s.field} data-error={error ? true : undefined}>
    <label htmlFor={id}>{label}</label>
    {hint && (
      <p id={`${id}-hint`} className={s.hint}>
        {hint}
      </p>
    )}
    {children}
    {error && (
      <p id={`${id}-error`} className={s.error}>
        {error}
      </p>
    )}
  </div>
);

function Choice<T extends string>({ name, legend, options, value, error, onChange }: {
  name: string; legend: string; options: ReadonlyArray<readonly [T, string]>; value: T | null; error?: string; onChange: (v: T) => void;
}) {
  return (
    <fieldset className={s.choice} data-error={error ? true : undefined}>
      <legend>{legend}</legend>
      <div>
        {options.map(([v, label]) => (
          <label key={v}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {error && <p className={s.error}>{error}</p>}
    </fieldset>
  );
}

const key = () => `own-${Math.random().toString(36).slice(2, 10)}`;
const yesNo = { yes: true, final: true, no: false, unsure: null } as const;
type Answer = keyof typeof yesNo;
type OpenAnswer = "yes" | "again" | "no" | "unsure";
const ANSWERS = [["no", "No"], ["yes", "Yes"], ["final", "Yes, to the final round"], ["unsure", "Not sure"]] as const;
const OPEN_ANSWERS = [["yes", "Yes"], ["again", "It closed, then came back"], ["no", "No"], ["unsure", "Not sure"]] as const;

interface Props {
  today: Day;
  me: Person | null;
  tsenta: boolean;
  onStart: (person: Person, cases: OwnCase[], from: OwnCase["from"]) => void;
}

export function TryForm({ today, me, tsenta, onStart }: Props) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const connected = useSearchParams().get("tsenta");

  const [source, setSource] = useState<"link" | "text" | "tsenta">(connected === "connected" ? "tsenta" : "link");
  const [link, setLink] = useState("");
  const [job, setJob] = useState<Fetched>({ status: "idle" });
  const asked = useRef("");
  const [imported, setImported] = useState<Rejection[]>([]);
  const [text, setText] = useState({ title: "", company: "", location: "", post: "" });
  const [open, setOpen] = useState<OpenAnswer | null>(null);
  const [again, setAgain] = useState("");

  const [applied, setApplied] = useState("");
  const [rejected, setRejected] = useState("");
  const [interview, setInterview] = useState<Answer | null>(null);

  const [kind, setKind] = useState<EvidenceKind>("final_round");
  const [detail, setDetail] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [on, setOn] = useState<string>(today);
  const [secret, setSecret] = useState("");

  const [places, setPlaces] = useState(me?.places.join(", ") ?? "");
  const [remote, setRemote] = useState(me?.openToRemote ?? true);
  const [years, setYears] = useState(me ? String(me.years) : "");
  const [countries, setCountries] = useState<string[]>(me?.workCountries ?? []);
  const [name, setName] = useState(me?.name ?? "");
  const [sampled, setSampled] = useState(false);
  const [attempted, setAttempted] = useState(false);

  const readLink = async (value: string) => {
    const url = value.trim();
    if (!url || asked.current === url) return;
    asked.current = url;
    setJob({ status: "loading" });
    let result: Fetched;
    try {
      const res = await fetch("/api/post", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
      result = (await res.json()) as Fetched;
    } catch {
      result = { status: "offline" };
    }
    if (asked.current !== url) return; // A newer link was pasted while we waited.
    if (result.status === "offline" || result.status === "unreachable" || result.status === "busy") asked.current = "";
    setJob(result);
  };

  const useSample = async () => {
    const { SAMPLE } = await import("@/data/sample-try");
    setSource("text");
    setText({ title: SAMPLE.title, company: SAMPLE.company, location: SAMPLE.location, post: SAMPLE.post });
    setOpen("yes");
    setApplied(addDays(today, -52));
    setRejected(addDays(today, -41));
    setInterview("no");
    setKind("final_round");
    setDetail(SAMPLE.news);
    setOn(addDays(today, -4));
    setPlaces(SAMPLE.place);
    setYears(SAMPLE.years);
    setCountries([SAMPLE.country]);
    setSampled(true);
  };

  const plainKind = kind === "new_location" || kind === "work_permission";

  /** What the form says about the job so far, as the engine sees it. */
  const theJob = (): Rejection | null => {
    if (!isDay(applied) || !isDay(rejected) || !interview) return null;
    const base = {
      id: "draft", appliedOn: applied, rejectedOn: rejected, hadInterview: yesNo[interview], ...(interview === "final" ? { finalRound: true } : {}), rejectionSource: "You told us",
    };
    if (source === "link" && job.status === "open") {
      return {
        ...base, title: job.job.title, company: job.job.company, location: job.job.location, workplace: job.job.workplace, post: job.job.post, url: job.url,
        listing: { readable: true, runs: [{ from: job.job.postedOn ?? applied }], checkedOn: today, ...(job.job.closesOn ? { closesOn: job.job.closesOn } : {}) },
      };
    }
    if (source === "link" && job.status === "closed") {
      return { ...base, title: "This job", company: job.company, location: null, workplace: null, post: null, url: job.url, listing: { readable: true, removed: true, runs: [], checkedOn: today } };
    }
    if (source !== "text" || !open) return null;
    const cameBack = open === "again" && isDay(again) ? again : null;
    return {
      ...base, title: text.title.trim(), company: text.company.trim(), location: text.location.trim() || null, workplace: null, post: text.post.trim(),
      listing: open === "unsure" ? { readable: false, runs: [], checkedOn: today } : { readable: true, runs: [{ from: cameBack ?? applied }], checkedOn: today },
      // With a date, the dates speak for themselves.
      ...(open === "unsure" || cameBack ? {} : { confirmed: { open: open === "yes" } }),
    };
  };
  const draft = theJob();
  const seat = draft && seatOpenAgain(draft, today);

  const check = (): Errors => {
    const e: Errors = {};
    if (source === "link" && job.status !== "open" && job.status !== "closed") {
      e.job = job.status === "loading" ? "Still reading the job. One moment." : link ? "We need a job we can read, or the text of the post." : "Paste the link to the job.";
    }
    if (source === "text") {
      if (!text.title.trim()) e.title = "What was the job called?";
      if (!text.company.trim()) e.company = "Which company was it?";
      if (text.post.trim().length < 80) e.post = "Paste the full text, so there is something to check.";
      if (text.post.length > 40_000) e.post = "That is longer than any job post we know. Paste only the job itself.";
      if (!open) e.open = "Pick one. “Not sure” is fine.";
      if (open === "again" && (!isDay(again) || again > today)) e.again = "Pick a day. Roughly is fine.";
    }
    if (source === "tsenta" && imported.length === 0) e.job = "Bring in your rejections first.";
    if (source !== "tsenta") {
      if (!isDay(applied)) e.applied = "Pick a day. Roughly is fine.";
      if (!isDay(rejected)) e.rejected = "Pick a day. Roughly is fine.";
      else if (rejected > today) e.rejected = "This date hasn’t happened yet.";
      else if (isDay(applied) && rejected < applied) e.rejected = "This is before the day you applied.";
      if (!interview) e.interview = "Pick one. “Not sure” is fine.";
    }
    if (!seat && (kind === "new_location" ? city.trim().length < 2 : kind === "work_permission" ? !country : tidyDetail(detail).length < 8)) e.detail = "Tell us what happened, in a few words.";
    if (!seat && (!isDay(on) || on > today)) e.on = "Use a day that has already happened.";
    if (!places.trim()) e.places = "A city is enough.";
    if (years.trim() === "" || !(Number(years) >= 0 && Number(years) <= 60)) e.years = "A number of years, from 0.";
    return e;
  };

  // After the first try, each message goes away as soon as its field is right.
  const errors: Errors = attempted ? check() : {};

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = check();
    setAttempted(true);
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[data-error] input, [data-error] textarea, [data-error] select")?.focus());
      return;
    }
    const person: Person = { name: name.trim(), years: Math.floor(Number(years)), places: [places.trim()], openToRemote: remote, workCountries: countries };
    const evidence: Evidence = {
      id: `news-${key()}`,
      kind,
      on,
      detail: plainKind ? plainDetail(kind, kind === "new_location" ? city.trim() : country) : tidyDetail(detail),
      ...(kind === "new_location" ? { value: city.trim() } : kind === "work_permission" ? { value: country } : {}),
      ...(secret.trim() && kind === "final_round" ? { keepPrivate: [secret.trim()] } : {}),
    };
    if (source === "tsenta") {
      onStart(person, imported.map((rejection) => ({ rejection, evidence, from: "tsenta" as const })), "tsenta");
      return;
    }
    const rejection = theJob();
    if (!rejection) return;
    onStart(person, [{ rejection: { ...rejection, id: key() }, ...(seat ? {} : { evidence }), from: "try" }], "try");
  };

  const input = (field: keyof Errors, own: string) => ({
    id: own,
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `${own}-error` : undefined,
  });

  return (
    <form ref={form} className={s.form} onSubmit={submit} noValidate>
      <section aria-labelledby={`${id}-s1`}>
        <h2 id={`${id}-s1`}>The job that said no</h2>

        {source === "link" && (
          <>
            <Field id={`${id}-link`} label="Link to the job" hint="From Greenhouse, Lever or Ashby" error={errors.job}>
              <input
                {...input("job", `${id}-link`)}
                type="url"
                inputMode="url"
                autoComplete="off"
                maxLength={600}
                placeholder="https://jobs.lever.co/…"
                value={link}
                onChange={(e) => {
                  setLink(e.target.value);
                  if (/^https?:\/\/\S+\/\S{8,}/.test(e.target.value)) void readLink(e.target.value);
                }}
                onBlur={() => void readLink(link)}
              />
            </Field>
            <div role="status" className={s.job}>
              {job.status === "loading" && <p className="quiet">Reading the job…</p>}
              {job.status === "open" && (
                <div className={s.found}>
                  <p className={s.jobTitle}>{job.job.title}</p>
                  <p>
                    {job.job.company}
                    {job.job.location && `, ${job.job.location}`}
                  </p>
                  <p className="quiet">
                    Still open{job.job.postedOn && `, posted ${short(job.job.postedOn)}${job.job.postedOn.slice(0, 4) === today.slice(0, 4) ? "" : ` ${job.job.postedOn.slice(0, 4)}`}`}
                  </p>
                </div>
              )}
              {job.status === "closed" && (
                <div className={s.found}>
                  <p className={s.jobTitle}>This job is gone</p>
                  <p>{job.company} no longer lists it. You can still finish the check, but the answer will be “Leave it”.</p>
                </div>
              )}
              {TROUBLE[job.status] && <p>{TROUBLE[job.status]}</p>}
            </div>
            <p className={s.others}>
              <button type="button" className="textButton" onClick={() => setSource("text")}>
                Paste the text instead
              </button>
              <button type="button" className="textButton" onClick={useSample}>
                Fill in a made-up job
              </button>
            </p>
          </>
        )}

        {source === "text" && (
          <>
            {sampled && (
              <p className={s.found} role="status">
                Everything below is made up. Change any of it, then take a second look.
              </p>
            )}
            <Field id={`${id}-title`} label="Job title" error={errors.title}>
              <input {...input("title", `${id}-title`)} maxLength={200} autoComplete="off" value={text.title} onChange={(e) => setText({ ...text, title: e.target.value })} />
            </Field>
            <Field id={`${id}-company`} label="Company" error={errors.company}>
              <input {...input("company", `${id}-company`)} maxLength={120} autoComplete="off" value={text.company} onChange={(e) => setText({ ...text, company: e.target.value })} />
            </Field>
            <Field id={`${id}-place`} label="Where is the job?" hint="Leave this empty if the post says it">
              <input id={`${id}-place`} maxLength={160} autoComplete="off" placeholder="Chicago, or Remote (US)" value={text.location} onChange={(e) => setText({ ...text, location: e.target.value })} />
            </Field>
            <Field id={`${id}-post`} label="The job post" error={errors.post}>
              <textarea {...input("post", `${id}-post`)} rows={7} value={text.post} onChange={(e) => setText({ ...text, post: e.target.value })} />
            </Field>
            <Choice name={`${id}-open`} legend="Is it still open?" options={OPEN_ANSWERS} value={open} error={errors.open} onChange={setOpen} />
            {open === "again" && (
              <Field id={`${id}-again`} label="Posted again on" error={errors.again}>
                <input {...input("again", `${id}-again`)} type="date" max={today} value={again} onChange={(e) => setAgain(e.target.value)} />
              </Field>
            )}
            <button type="button" className="textButton" onClick={() => {
                setSource("link");
                setSampled(false);
              }}>
              Use a link instead
            </button>
          </>
        )}

        {tsenta && <TsentaImport connected={connected} active={source === "tsenta"} found={imported.length} error={source === "tsenta" ? errors.job : undefined}
          onImported={(r) => { setImported(r); setSource("tsenta"); }} onLeave={() => setSource("link")} />}

        {source !== "tsenta" && (
          <>
            <div className={s.pair}>
              <Field id={`${id}-applied`} label="You applied" error={errors.applied}>
                <input {...input("applied", `${id}-applied`)} type="date" max={today} value={applied} onChange={(e) => setApplied(e.target.value)} />
              </Field>
              <Field id={`${id}-rejected`} label="They said no" error={errors.rejected}>
                <input {...input("rejected", `${id}-rejected`)} type="date" max={today} value={rejected} onChange={(e) => setRejected(e.target.value)} />
              </Field>
            </div>
            <Choice name={`${id}-interview`} legend="Did they interview you first?" options={ANSWERS} value={interview} error={errors.interview} onChange={setInterview} />
          </>
        )}
      </section>

      <section aria-labelledby={`${id}-s2`}>
        <h2 id={`${id}-s2`}>What’s new since then</h2>
        {seat ? (
          <p className={s.found} role="status">
            The job itself. You reached the final round, and it was posted again on {short(seat.againOn)}. Nothing about you has to change.
          </p>
        ) : (
          <>
            <Choice name={`${id}-kind`} legend="What happened?" options={Object.entries(NEWS) as Array<[EvidenceKind, string]>} value={kind} onChange={setKind} />
            {!plainKind && (
              <Field id={`${id}-detail`} label="Since then, I…" hint="Say what it was about. That is the part that gets compared." error={errors.detail}>
                <textarea {...input("detail", `${id}-detail`)} rows={3} maxLength={300} placeholder={PLACEHOLDER[kind]} value={detail} onChange={(e) => setDetail(e.target.value)} />
              </Field>
            )}
            {kind === "new_location" && (
              <Field id={`${id}-city`} label="Where did you move to?" error={errors.detail}>
                <input {...input("detail", `${id}-city`)} maxLength={60} autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} />
              </Field>
            )}
            {kind === "work_permission" && (
              <Field id={`${id}-country`} label="Where can you work now?" error={errors.detail}>
                <CountrySelect {...input("detail", `${id}-country`)} value={country} onChange={setCountry} />
              </Field>
            )}
            {tidyDetail(detail).length > 12 && !plainKind && <p className={s.echo}>We’ll read this as: you {secondPerson(tidyDetail(detail))}.</p>}
            {kind === "final_round" && (
              <Field id={`${id}-secret`} label="Which company? (optional)" hint="Only so we can keep its name out of your message">
                <input id={`${id}-secret`} maxLength={80} autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} />
              </Field>
            )}
            <Field id={`${id}-on`} label="When was it?" error={errors.on}>
              <input {...input("on", `${id}-on`)} type="date" max={today} value={on} onChange={(e) => setOn(e.target.value)} />
            </Field>
          </>
        )}
      </section>

      <section aria-labelledby={`${id}-s3`}>
        <h2 id={`${id}-s3`}>About you</h2>
        <Field id={`${id}-places`} label="Where can you work from?" error={errors.places}>
          <input {...input("places", `${id}-places`)} maxLength={120} autoComplete="address-level2" placeholder="Chicago" value={places} onChange={(e) => setPlaces(e.target.value)} />
        </Field>
        <label className={s.tick}>
          <input type="checkbox" checked={remote} onChange={(e) => setRemote(e.target.checked)} />
          <span>Remote is fine too</span>
        </label>
        <Field id={`${id}-years`} label="Years of experience in this kind of work" error={errors.years}>
          <input {...input("years", `${id}-years`)} className={s.small} type="number" inputMode="numeric" min={0} max={60} value={years} onChange={(e) => setYears(e.target.value)} />
        </Field>
        <Field id={`${id}-permit`} label="Where can you work without sponsorship?" hint="Leave this empty if you need sponsorship everywhere">
          <CountrySelect id={`${id}-permit`} value="" onChange={(c) => c && !countries.includes(c) && setCountries([...countries, c])} />
          {countries.length > 0 && (
            <ul className={s.chosen}>
              {countries.map((c) => (
                <li key={c}>
                  {countryName(c).replace(/^the /, "")}{" "}
                  <button type="button" className="textButton" onClick={() => setCountries(countries.filter((x) => x !== c))} aria-label={`Remove ${countryName(c)}`}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Field>
        <Field id={`${id}-name`} label="Your name (optional)" hint="Only used to sign the message">
          <input id={`${id}-name`} maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </section>

      <div className={s.submit}>
        <button type="submit" className="button">
          Take a second look
        </button>
        {Object.keys(errors).length > 0 && (
          <p role="alert">
            {Object.keys(errors).length === 1 ? "One thing is missing above." : `${Object.keys(errors).length} things are missing above.`}
          </p>
        )}
      </div>
    </form>
  );
}

function CountrySelect({ value, onChange, ...rest }: { id: string; value: string; onChange: (code: string) => void }) {
  return (
    <select {...rest} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose a country</option>
      {Object.keys(COUNTRIES)
        .map((c) => [c, countryName(c).replace(/^the /, "")] as const)
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([c, label]) => (
          <option key={c} value={c}>
            {label}
          </option>
        ))}
    </select>
  );
}
