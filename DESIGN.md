# Design

## The idea

**An application is a line. A rejection does not end the line. It only stops you looking at it.**

Every job you applied to keeps running after the "no": the post stays up, closes, or comes back. Second Look draws that hidden part. When something new happens to you, we look for lines that are still running. Where the job is open *and* you have something new, there is a **window**, and we turn the light on in it.

The product says this in three pictures, and each has one job.

| Picture | Where | What you get from it |
|---|---|---|
| **The wall** | The opening, the seat story, the share image | 84 times "No". Two turn into "Not yet". Nobody needs a legend. |
| **The line** | The results and each case | Every date, and the window between them |
| **The junction** | The Tsenta page | Two people's lines and one seat: one leaves, the other gets in |

All of it is real data. The wall is the engine's answer, one word for each job, and any word can be picked to see its reason.

**Two ways a no changes.** Something new about you, or something new about the job. They get the same card and the same yellow, so the second one needs no explaining.

## Feeling

Relief first, hope second. A well-kept paper record, read by someone on your side. So: no scores, no badges, no urgency tricks, no celebration. The product earns trust by how often it says "Leave it".

## Type

- **Besley** for big moments: the count, job titles, verdicts. It is a Clarendon, the letter of registers, ledgers and railway notices. It looks like a record but it is warm, and its "2" has a real curl to it. Weight 400 to 500, tight tracking, never below 20px.
- **Atkinson Hyperlegible Next** for everything else. It was drawn to be read by people who find reading hard. Someone tired and stressed is one of those people. 17px on phones, 1.5 line height, never below 14px.

No monospace, no all-caps labels, no letterspaced eyebrows.

## Colour

Paper is a cool green-grey, the colour of old ledger stock, not cream. Ink is a deep green-black.

| Token | Light | Dark | Use |
|---|---|---|---|
| paper | `#E6EBE5` | `#0F1A1B` | the page |
| sheet | `#F3F6F1` | `#172526` | the record being read |
| ink | `#14272A` | `#E4EAE2` | text, lines |
| quiet | `#4C5F5E` | `#9DAEAA` | secondary text |
| hair | `#BAC6BE` | `#314444` | rules, settled lines |
| **light** | `#FFC42E` | `#FFC94A` | **only** a job that came back |
| sage | `#CAD6CC` | `#1E3434` | a section that stands apart |
| moss | `#7C9588` | `#58716A` | edges, "before", things not built yet |
| night | `#14272A` | `#081011` | the opening and the closing, where one lit window is easy to find |

The last three are neighbours of the first greens, not new colours. There is one accent and it is daylight. It appears nowhere else: not on buttons, links, focus rings or the logo. In light mode it is sun on paper, always held by an ink edge so it never relies on colour alone. In dark mode it is a lit window at night. Red is not in the palette. A "no" is not an error.

## Space and shape

- 4px base. Phone margin 20px. Text measure 34em at most.
- Structure comes from rules and space, not boxes. Corners are square, because records have corners. A single sheet is allowed per screen, for the thing being read.
- Desktop is a different layout, not a wider one: the wall is 12 by 7 instead of 7 by 12, results stand side by side, and the junction runs across instead of down.

## Motion

Things move only to show what changed.

- **The count.** 84 falls to 2 one reason at a time: "41 have closed", "12 want a different level". The words for that reason go dark at the same moment. This is subtraction, shown.
- **The light.** A window fills from the day of your news towards today, the direction of time.
- **Reopening.** The broken line joins, then the light spreads across the record. One second, once. No confetti.
- Only `transform`, `opacity` and `clip-path` are animated. Every step can be skipped, replayed or interrupted.
- **Reduced motion:** the same steps in the same order with no travel. Each state simply appears.

## Words

Short, warm, plain. "Worth reopening" and "Leave it". Never "low match", never a score, never blame, for the person or for the company. Every "Leave it" comes with one reason a friend would give.
