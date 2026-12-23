// Change the category of an entry from the browser, on your own computer only (`npm run edit`).
// Everything here hangs off Astro's dev server: `astro build` and `astro preview` never include any of it.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isScalar, parse, parseDocument } from "yaml";

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isoDay = (v) => (v instanceof Date ? v.toISOString() : String(v)).slice(0, 10);
class Refused extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/** Every entry in the order of the page's data, so the browser can tell which card is which. */
export async function listEntries(dir) {
  const files = (await fs.readdir(dir)).filter((f) => /^\d{4}-\d{2}\.yaml$/.test(f)).sort();
  const months = await Promise.all(files.map(async (f) => parse(await fs.readFile(path.join(dir, f), "utf8"))));
  return months.flatMap((m) => m.days.flatMap((d) => d.items.map((i, index) => ({ date: isoDay(d.date), index, tag: i.tag, text: i.text }))));
}

/** Changes one category and nothing else: the rest of the file stays byte for byte the same. */
export async function changeTag(dir, { date, index, text, from, to }) {
  if (typeof date !== "string" || !DATE.test(date) || !Number.isInteger(index) || typeof text !== "string" || typeof from !== "string" || typeof to !== "string")
    throw new Refused(400, "The request is incomplete.");
  const tag = to.trim().replace(/\s+/g, " ");
  if (!tag || tag.length > 40 || !/^[\p{L}\p{N}][\p{L}\p{N} &'’/.+-]*$/u.test(tag))
    throw new Refused(400, "Use letters, numbers and spaces, at most 40 characters.");

  const file = path.join(dir, `${date.slice(0, 7)}.yaml`);
  const source = await fs.readFile(file, "utf8").catch(() => { throw new Refused(404, "That month has no file."); });
  const doc = parseDocument(source);
  if (doc.errors.length) throw new Refused(409, "That month’s file has a YAML error. Fix it first.");
  const item = doc.get("days")?.items.find((d) => isoDay(d.get("date")) === date)?.get("items")?.items[index];
  const node = item?.get("tag", true);
  if (!isScalar(node) || item.get("text") !== text || node.value !== from)
    throw new Refused(409, "This entry has changed since the page was loaded. Reload and try again.");

  const next = source.slice(0, node.range[0]) + JSON.stringify(tag) + source.slice(node.range[1]);
  const expected = parse(source);
  expected.days.find((d) => isoDay(d.date) === date).items[index].tag = tag;
  if (JSON.stringify(parse(next)) !== JSON.stringify(expected)) throw new Refused(500, "The change would have touched something else, so nothing was saved.");

  const temp = `${file}.saving`;
  await fs.writeFile(temp, next);
  await fs.rename(temp, file);
  return { tag };
}

function checkCaller(req) {
  const host = req.headers.host ?? "";
  if (!LOCAL.has(host.replace(/:\d+$/, "")) || !/^(::1|(::ffff:)?127\.)/.test(req.socket.remoteAddress ?? "")) throw new Refused(403, "Local use only.");
  if (req.method === "GET") return;
  if (req.method !== "POST") throw new Refused(405, "Not allowed.");
  if (req.headers.origin !== `http://${host}`) throw new Refused(403, "Wrong origin.");
  if (!/^application\/json\b/.test(req.headers["content-type"] ?? "")) throw new Refused(415, "JSON only.");
}

async function readBody(req) {
  let body = "";
  for await (const chunk of req) { body += chunk; if (body.length > 50_000) throw new Refused(413, "Too long."); }
  try { return JSON.parse(body) ?? {}; } catch { throw new Refused(400, "Not valid JSON."); }
}

export default function categoryEditor() {
  let dir, queue = Promise.resolve();
  return {
    name: "category-editor",
    hooks: {
      "astro:config:setup": ({ command, config, injectScript }) => {
        if (command !== "dev") return;
        dir = fileURLToPath(new URL("content/cues/", config.srcDir));
        injectScript("page", `import ${JSON.stringify(fileURLToPath(new URL("./category-editor.client.js", import.meta.url)))};`);
      },
      "astro:server:setup": ({ server }) => {
        server.middlewares.use("/__edit/categories", async (req, res) => {
          let status = 200, reply;
          try {
            checkCaller(req);
            if (req.method === "GET") reply = await listEntries(dir);
            else {
              const body = await readBody(req);
              const job = queue.then(() => changeTag(dir, body)); // one write at a time
              queue = job.catch(() => {});
              reply = await job;
            }
          } catch (e) {
            status = e.status ?? 500;
            reply = { error: e.status ? e.message : "Something went wrong while saving." };
            if (!e.status) console.error("[category-editor]", e);
          }
          res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
          res.end(JSON.stringify(reply));
        });
      },
    },
  };
}
