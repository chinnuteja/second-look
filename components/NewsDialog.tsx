"use client";

import { useId, useState, type FormEvent, type Ref } from "react";
import { COUNTRIES, countryName, secondPerson, short, tidyDetail, type Day, type Evidence, type EvidenceKind } from "@/engine";
import { NEWS, newsTitle, tidy } from "@/lib/copy";
import s from "./NewsDialog.module.css";

export const PLACEHOLDER: Record<EvidenceKind, string> = {
  final_round: "reached the final round for a data role, with interviews on sales forecasts",
  shipped_project: "shipped a tool that finds slow database queries",
  internship: "finished an internship on a search team",
  new_location: "",
  work_permission: "",
};

/** The end of "Since then, I ..." for news that is a plain fact. */
export const plainDetail = (kind: EvidenceKind, value: string): string =>
  kind === "new_location" ? `moved to ${value}` : `can now work in ${countryName(value)} without sponsorship`;

interface Props {
  ref: Ref<HTMLDialogElement>;
  all: Evidence[];
  on: string[];
  own: Evidence[];
  today: Day;
  total: number;
  hasAi: boolean;
  onApply: (news: string[], own: Evidence[]) => void;
}

export function NewsDialog(props: Props) {
  // Remount when the saved choice changes, so the form always starts from the truth.
  return <Dialog key={`${props.on.join()}|${props.own.length}`} {...props} />;
}

function Dialog({ ref, all, on, own, today, total, hasAi, onApply }: Props) {
  const [picked, setPicked] = useState(on);
  const [writing, setWriting] = useState(false);
  const [kind, setKind] = useState<EvidenceKind>("shipped_project");
  const [detail, setDetail] = useState("");
  const [value, setValue] = useState("");
  const id = useId();
  const needsText = kind !== "new_location" && kind !== "work_permission";
  const filled = needsText ? tidyDetail(detail).length >= 8 : value.trim().length > 1;
  const ready = picked.length > 0 || (writing && filled);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    if (!writing || !filled) return onApply(picked, own);
    const mine: Evidence = {
      id: `own-${Date.now().toString(36)}`,
      kind,
      on: today,
      detail: needsText ? tidyDetail(detail) : plainDetail(kind, value.trim()),
      ...(needsText ? {} : { value: value.trim() }),
    };
    onApply([...picked, mine.id], [...own, mine]);
  };

  return (
    <dialog ref={ref} className={s.dialog} aria-labelledby={`${id}-title`} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <form onSubmit={submit}>
        <header>
          <h2 id={`${id}-title`}>What’s new with you?</h2>
          <button type="button" className="textButton" onClick={(e) => e.currentTarget.closest("dialog")?.close()}>
            Close
          </button>
        </header>
        <p className="quiet">You are Dana, a software engineer in Chicago with two years of experience, who needs visa sponsorship.</p>

        <fieldset>
          <legend className="srOnly">News to use</legend>
          {all.map((e) => (
            <label key={e.id} className={s.option}>
              <input
                type="checkbox"
                checked={picked.includes(e.id)}
                onChange={(x) => setPicked(x.target.checked ? [...picked, e.id] : picked.filter((p) => p !== e.id))}
              />
              <span>
                <b>{newsTitle(e)}</b>
                <span>
                  {e.kind !== "new_location" && `You ${secondPerson(e.detail)}. `}
                  {tidy(short(e.on))}
                </span>
              </span>
            </label>
          ))}
          <label className={s.option}>
            <input type="checkbox" checked={writing} onChange={(e) => setWriting(e.target.checked)} />
            <span>
              <b>Something else</b>
              <span>In your own words</span>
            </span>
          </label>
        </fieldset>

        {writing && (
          <div className={s.own}>
            <label htmlFor={`${id}-kind`}>What kind of news?</label>
            <select
              id={`${id}-kind`}
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as EvidenceKind);
                setValue("");
              }}
            >
              {Object.entries(NEWS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            {needsText && (
              <>
                <label htmlFor={`${id}-detail`}>Since then, I…</label>
                <textarea id={`${id}-detail`} rows={2} maxLength={240} value={detail} placeholder={PLACEHOLDER[kind]} onChange={(e) => setDetail(e.target.value)} />
                {!hasAi && (
                  <p className="quiet">
                    No AI is connected to this copy. The plain checks will run on all {total}, and you will judge the ones that pass.
                  </p>
                )}
              </>
            )}
            {kind === "new_location" && (
              <>
                <label htmlFor={`${id}-value`}>Which city?</label>
                <input id={`${id}-value`} value={value} maxLength={60} placeholder="San Francisco" autoComplete="off" onChange={(e) => setValue(e.target.value)} />
              </>
            )}
            {kind === "work_permission" && (
              <>
                <label htmlFor={`${id}-value`}>Where can you work now?</label>
                <select id={`${id}-value`} value={value} onChange={(e) => setValue(e.target.value)}>
                  <option value="">Choose a country</option>
                  {Object.keys(COUNTRIES).map((c) => (
                    <option key={c} value={c}>
                      {countryName(c).replace(/^the /, "")}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        )}

        <footer>
          <button type="submit" className="button" disabled={!ready} style={{ cursor: ready ? undefined : "default" }}>
            Check all {total} again
          </button>
        </footer>
      </form>
    </dialog>
  );
}
