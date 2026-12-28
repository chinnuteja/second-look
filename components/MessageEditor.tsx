"use client";

import { useId, useMemo, useRef, useState } from "react";
import { countWords, MAX_WORDS, readMessage, type Approval, type Day, type Fact, type Sentence } from "@/engine";
import { tidy } from "@/lib/copy";
import s from "./MessageEditor.module.css";

interface Props {
  facts: Fact[];
  keepPrivate: string[];
  composed: { subject: string; body: string };
  draft?: string;
  approval?: Approval;
  today: Day;
  onDraft: (text: string | null) => void;
  onApprove: (message: string, copied: boolean) => void;
  onUndo: () => void;
}

const POINTER: Record<NonNullable<Sentence["concern"]>["kind"], (words: string) => string> = {
  no_fact: (w) => `We don’t have a fact behind “${w}”. If it’s true, keep it. If you’re not sure, leave it out.`,
  private: (w) => `This names ${w}. It is kinder, and safer for you, to keep them out of it.`,
  blame: () => "This may read as blame. They are more likely to look again if it doesn’t.",
  guess: () => "We don’t know why the job is open again, and it may be someone’s private news. It is kinder to leave the reason out.",
  proof: () => "This promises a little too much. Your news is something new for them to consider, not proof.",
};

const mailto = (subject: string, body: string) => `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export function MessageEditor({ facts, keepPrivate, composed, draft, approval, onDraft, onApprove, onUndo }: Props) {
  const text = draft ?? composed.body;
  const area = useRef<HTMLTextAreaElement>(null);
  const [fact, setFact] = useState<Fact["id"] | null>(null);
  const [caret, setCaret] = useState<number | null>(null);
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const id = useId();

  const sentences = useMemo(() => readMessage(text, facts, keepPrivate), [text, facts, keepPrivate]);
  const words = countWords(text);
  const pointers = sentences.filter((x) => x.concern);
  const here = caret === null ? undefined : sentences.find((x) => caret >= x.start && caret <= x.end);
  const used = facts.filter((f) => f.id !== "you");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
      return true;
    } catch {
      area.current?.select();
      setCopied("no");
      return false;
    }
  };

  let cursor = 0;
  const pieces = sentences.flatMap((x) => {
    const gap = text.slice(cursor, x.start);
    cursor = x.end;
    const lit = fact ? x.facts.includes(fact) : x === here && x.facts.length > 0;
    return [
      gap,
      <span key={x.start} data-state={x.concern ? "concern" : x.facts.length ? "backed" : undefined} data-lit={lit || undefined}>
        {x.text}
      </span>,
    ];
  });

  return (
    <section id="message" className={s.message} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{approval ? "Your message" : "The message"}</h2>
      <p className={s.intro}>
        {approval
          ? "Approved by you. Sending it is up to you too."
          : "Change anything you like. Underlined parts are backed by a fact below."}
      </p>

      <div className={s.paper}>
        <p className={s.subject}>
          <span className="quiet">Subject</span> {composed.subject}
        </p>
        <div className={s.stack}>
          <div className={s.mirror} aria-hidden="true">
            {pieces}
            {text.slice(cursor)}{" "}
          </div>
          <textarea
            ref={area}
            value={text}
            readOnly={Boolean(approval)}
            aria-label="Message"
            aria-describedby={`${id}-count ${id}-pointers`}
            spellCheck
            onChange={(e) => {
              onDraft(e.target.value === composed.body ? null : e.target.value);
              setCaret(e.target.selectionStart);
              setFact(null);
            }}
            onSelect={(e) => {
              setCaret(e.currentTarget.selectionStart);
              setFact(null);
            }}
            onBlur={() => setCaret(null)}
          />
        </div>
        <p id={`${id}-count`} className={s.count} data-over={words > MAX_WORDS || undefined}>
          {words} of {MAX_WORDS} words{words > MAX_WORDS && ". Shorter is easier to say yes to"}
          {draft !== undefined && !approval && (
            <button type="button" className="textButton" onClick={() => onDraft(null)}>
              Start again
            </button>
          )}
        </p>
      </div>

      <div id={`${id}-pointers`} role="status" className={s.pointers}>
        {pointers.map((x) => (
          <p key={x.start}>{POINTER[x.concern!.kind](x.concern!.words)}</p>
        ))}
      </div>

      <div className={s.actions}>
        {approval ? (
          <>
            <button type="button" className="button" onClick={copy}>
              {copied === "yes" ? "Copied" : "Copy the message"}
            </button>
            <a className="button" data-quiet="" href={mailto(composed.subject, text)}>
              Open in your email
            </a>
            <button type="button" className="textButton" onClick={onUndo}>
              Close it again
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="button"
              disabled={!text.trim()}
              onClick={async () => {
                onApprove(text, await copy());
              }}
            >
              Approve and copy
            </button>
            <a className="button" data-quiet="" href={mailto(composed.subject, text)} onClick={() => onApprove(text, false)}>
              Approve and open in email
            </a>
          </>
        )}
      </div>
      <p className={s.promise} role="status">
        {copied === "no"
          ? "Your browser didn’t let us copy. The message is selected, so you can copy it yourself."
          : copied === "yes" && approval
            ? "It’s on your clipboard. Paste it into an email or the company’s contact form."
            : "Second Look never sends anything. You do."}
      </p>

      <div className={s.facts}>
        <h3>The facts behind it</h3>
        <ul onMouseLeave={() => setFact(null)}>
          {used.map((f) => {
            const inUse = sentences.some((x) => x.facts.includes(f.id));
            return (
              <li key={f.id} data-lit={here?.facts.includes(f.id) || fact === f.id || undefined} data-unused={!inUse || undefined}>
                <button
                  type="button"
                  aria-pressed={fact === f.id}
                  onClick={() => setFact(fact === f.id ? null : f.id)}
                  onMouseEnter={() => setFact(f.id)}
                  onFocus={() => setFact(f.id)}
                  onBlur={() => setFact(null)}
                >
                  <span>{tidy(f.text)}</span>
                  <small>
                    {tidy(f.source)}
                    {!inUse && ". Not used now"}
                  </small>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
