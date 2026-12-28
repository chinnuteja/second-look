import s from "./Junction.module.css";

/**
 * Two people, one seat, and time running past. One steps out of the seat, the
 * other steps in. Drawn twice, because a phone has no room to run it sideways.
 */
export function Junction() {
  return (
    <figure
      className={s.junction}
      role="img"
      aria-label="A drawing of one seat over time. The person they chose takes it, then leaves with “No, thanks”. The seat opens again, and the person who came second says yes."
    >
      <svg viewBox="0 -14 1180 410" className={s.wide} aria-hidden="true">
        <rect x="0" y="150" width="232" height="96" className={s.open} />
        <path d="M232 150.75H664M232 245.25H664" className={s.edge} />
        <rect x="664" y="150" width="516" height="96" className={s.light} />
        <text x="14" y="174" className={s.small}>The seat</text>
        <text x="330" y="174" className={s.small}>Taken</text>
        <text x="1164" y="174" textAnchor="end" className={`${s.small} ${s.onLight}`}>Open again</text>

        <path d="M0 48H96C190 48 176 198 270 198H520C614 198 600 48 694 48H1180" className={s.line} />
        <text x="0" y="28" className={s.label}>The person they chose</text>
        <text x="716" y="26" className={s.say}>No, thanks.</text>

        <path d="M0 348H96C168 348 172 286 200 262" className={s.line} />
        <path d="M184 254H220" className={s.line} />
        <path d="M232 348H600" className={s.wait} />
        <path d="M600 348C672 348 676 286 703 246" className={s.line} />
        <path d="M703 246C722 216 742 198 790 198H1180" className={`${s.line} ${s.inLight}`} />
        <text x="0" y="384" className={s.label}>The person who came second</text>
        <text x="740" y="372" className={`${s.say} ${s.yes}`}>Yes.</text>
      </svg>

      <svg viewBox="0 0 350 540" className={s.tall} aria-hidden="true">
        <rect x="130" y="0" width="90" height="118" className={s.open} />
        <path d="M130.75 118V318M219.25 118V318" className={s.edge} />
        <rect x="130" y="318" width="90" height="222" className={s.light} />
        <text x="175" y="22" textAnchor="middle" className={s.small}>The seat</text>
        <text x="175" y="344" textAnchor="middle" className={`${s.small} ${s.onLight}`}>Open again</text>

        <path d="M104 0V40C104 96 160 84 160 140V236C160 292 104 280 104 336V540" className={s.line} />
        <text className={s.label}>
          <tspan x="0" y="16">The person</tspan>
          <tspan x="0" y="35">they chose</tspan>
        </text>
        <text className={s.say}>
          <tspan x="0" y="376">No,</tspan>
          <tspan x="0" y="404">thanks.</tspan>
        </text>

        <path d="M246 0V40C246 74 240 84 234 92" className={s.line} />
        <path d="M228 80V104" className={s.line} />
        <path d="M246 118V290" className={s.wait} />
        <path d="M246 290C246 326 238 340 220 352" className={s.line} />
        <path d="M220 352C196 368 190 380 190 412V540" className={`${s.line} ${s.inLight}`} />
        <text className={s.label}>
          <tspan x="262" y="16">The person</tspan>
          <tspan x="262" y="35">who came</tspan>
          <tspan x="262" y="54">second</tspan>
        </text>
        <text x="240" y="404" className={`${s.say} ${s.yes}`}>Yes.</text>
      </svg>
    </figure>
  );
}
