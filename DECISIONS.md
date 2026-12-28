# Decisions

One line each, where the brief left room.

**Product**

- The example is one invented person, Dana Okoro, a software engineer with two years of experience who needs visa sponsorship. That gives work permission a real part to play.
- All 84 companies are invented, so no real company is shown rejecting someone.
- "Unsure" means "Leave it". The product earns trust by saying no.
- A move or a new work permit is judged by plain code, not AI: it either removes the thing that was in the way or it doesn't.
- More than one good answer still gives two a week. The rest wait under "Good, but next week".
- Without an AI key, `/try` runs every plain check, then shows real lines from the post and lets the person pick the one their news answers. It is marked as their choice, never as AI.
- `/try` can fill in a made-up job, for people who open it on a phone with no link to hand. Only the inputs are given; the engine works out the answer.
- Each sentence in the message is matched to its facts by code, live, while you type. A sentence with no fact behind it gets a gentle note, not a block.
- An interview used to mean "Leave it", always. There is now one exception: a final round, a closed job, and the same job posted again at least 14 days after the no. Sooner than that, they were still looking.
- We never say why a job came back. We don't know, and it may be someone's private news. The message doesn't guess, and the editor points it out if the person does.
- That second story has its own invented person, Meera Iyer in Bengaluru, with no news at all. It shows that the job can change when the person hasn't. Each example has its own two places a week.
- "Reopened" means approved by the person. The product cannot know if a message was sent, so it doesn't claim it.

**Design**

- The opening is a wall of 84 "No"s, and two become "Not yet". It replaced 84 thin lines, which were accurate but had to be learned. One case is still drawn as a line. See `DESIGN.md`.
- A ruled-out "No" on the wall is dimmed below normal text contrast. It is out of play, it brightens when picked, and the list below repeats it in full contrast. The accessibility tests skip those words and nothing else.
- Yellow appears only where a job came back or could. Buttons, links and errors are ink.
- `/tsenta` is one drawing: two people, one seat, and time. It replaces the line about "paid finalists", which we could not find on any public Tsenta page. The employer side is there because Tsenta says publicly that it is building one next.

**Technical**

- Years, places, sponsorship and hidden instructions are read by plain code. We checked it against 728 real public posts and fixed what it misread.
- Text in a job post that is aimed at AI tools is removed before any check, and shown to the person.
- An AI quote that isn't in the post, word for word, is thrown out and the answer becomes "unsure".
- Ashby has no address for a single job, so its whole public board is read, up to 24 MB.
- A job counts as closed only when the board says "job not found". A board that is down or has changed is "could not check".
- The Tsenta list leaves out `fetch-job-description`. It asks only for read access, but on a closed page it closes the job for every Tsenta user.
- The Tsenta sign-in lasts an hour at most, sits only in an encrypted cookie, and any refresh token is dropped. One import needs no more.
- Request limits are counted in memory per server. That is enough for a demo; a busy site would want a shared store.
- With a database, the visitor is a random id in a cookie. The database holds only its hash and forgets it after 90 days.
