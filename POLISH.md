# Polish rounds

Each round: every screen and state at 390 and 1440, light and dark, from the production build. Five weakest things, then fixed.

## Round 1

1. Dates broke across lines ("Dec / 17"). They now stay together.
2. "Check another one" had no back arrow, while "All 84 rejections" did. Both use one component now.
3. `/try` was a dead end for anyone on a phone without a job link. There is now a made-up job to fill in.
4. The news list said "You moved to New York" twice. It says it once, with the date.
5. Buttons waiting for a choice showed a "loading" cursor.

## Round 2

1. Two results were both called "Software Engineer" and looked like a mistake. They have their own titles.
2. On a phone the message was two screens below the verdict. There is a link straight to it.
3. After approving, the page moved up and hid "It's on your clipboard". The note now appears where you land.
4. Dates in the list of facts still broke across lines.
5. Typing in the message checked all 84 jobs again on every key. It now checks only when the answer could change.

## Round 3, as a busy founder on a phone

1. The page about Tsenta was six screens down, in the footer. It now follows the two jobs that came back, and is in the header on wide screens.
2. "You now have: You reached a final round" read badly. It says "Since they said no".
3. A hint used "dbt", which means nothing to most people looking for a job.
4. "This copy has no AI connected" was written for developers.
5. `/try` was blank on a slow phone until everything had loaded. Its words now show in 0.8 seconds instead of 2.3, on slow 4G with a slowed processor.

## Found by tests along the way

- `/try` crashed in current Chrome, where scrolling returns a promise. Found by opening it in a browser.
- "Open this case" was announced with other words than it shows, so voice control could not find it.
- With a database, a large import was never saved, because it used a kind of request that browsers cap at 64 KB.
- "Not sure" about an interview ended in "Leave it" with no way to answer later. You can now answer it on the case.
- With a database, reloading right after a change could lose that change. The browser now keeps it until the server has confirmed it.
