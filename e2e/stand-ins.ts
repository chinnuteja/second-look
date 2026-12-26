/** A real Postgres engine and a pretend Claude API, so the connected build can be tested without accounts. */
import { createServer } from "node:http";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const pg = await PGlite.create();
await new PGLiteSocketServer({ db: pg, port: 3314, host: "127.0.0.1", maxConnections: 10 }).start();

const LINE = "You have run event pipelines that many teams depend on";
createServer(async (req, res) => {
  const json = (body: unknown, status = 200) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  if (req.url === "/ready") return json({ ok: true });
  if (req.url === "/rows") return json((await pg.query("select id_hash, state from second_look_visitors").catch(() => ({ rows: [] }))).rows);
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const asked = Buffer.concat(chunks).toString();
  if (asked.includes("Make it fail")) return json({ type: "error", error: { type: "invalid_request_error", message: "no" } }, 400);
  const answer = asked.includes("Invent a quote")
    ? { result: "relevant", quote: "A line that is not in the post at all", reason: "Trust me." }
    : { result: "relevant", quote: LINE, reason: "Your final round was about event pipelines, and they ask for that." };
  json({
    id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", stop_reason: "end_turn", stop_sequence: null,
    content: [{ type: "text", text: JSON.stringify(answer) }], usage: { input_tokens: 1, output_tokens: 1 },
  });
}).listen(3313, "127.0.0.1");
