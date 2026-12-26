# Second Look

**A rejection isn't always final.** When something new happens to you, Second Look goes back through every job that said no and finds the few worth reopening. 84 go in. 2 come back.

![Two of 84 rejections are worth reopening](screenshots/home-1440-light.png)

```
npm install
npm run dev        # http://localhost:3000
```

It needs no keys. `.env.example` lists what you can add, and `HANDOFF.md` explains how.

## How it decides

1. **Plain checks**, in code: is the job open, did they interview you, place, work permission, level, timing, and whether you already wrote back.
2. **One question to AI**, only for jobs that pass: does your news answer a line in the post? It must quote the line, and code checks that the quote is really there.
3. **A message** of fewer than 90 words, with every claim tied to a fact. You edit it, approve it and send it.

At most two a week. Anything unclear is "Leave it" or "We couldn't check".

## Where things are

| | |
|---|---|
| `engine/` | The rules. No interface code, no network. |
| `data/` | The example: one invented person and 84 invented jobs |
| `server/` | Reading job boards, AI, database, Tsenta import |
| `components/`, `app/` | The screens |
| `tests/`, `e2e/` | `npm test` and `npm run test:e2e` |

More: `DESIGN.md`, `DECISIONS.md`, `POLISH.md`.

Independent concept, not affiliated with Tsenta.
