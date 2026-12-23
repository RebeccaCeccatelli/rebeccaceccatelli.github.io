// Browser half of the category editor (dev server only, see category-editor.mjs).
const URL_ = "/__edit/categories", KEEP = "category-editor", NEW = "\u0000new";

const css = `
.ce { font: 500 0.8rem/1.2 inherit; font-family: inherit; color: inherit; max-width: 180px; padding: 3px 8px; border-radius: 999px; border: 1px dashed currentColor; background: #fffaf2; cursor: pointer; }
.ce:disabled { opacity: .5; }
input.ce { cursor: text; border-style: solid; }
.ce-bar { position: fixed; left: 16px; bottom: 16px; z-index: 60; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; max-width: calc(100vw - 32px); padding: 10px 16px; border-radius: 18px; background: #1d1915; color: #fffaf2; font-size: 0.85rem; box-shadow: 0 12px 30px -12px rgba(0,0,0,.5); }
.ce-bar button { font: inherit; color: inherit; background: none; border: 0; padding: 0; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.ce-bar [data-bad] { color: #ffb8a6; }`;

const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEEP)) ?? {}; } catch { return {}; } };

async function start() {
  const root = document.querySelector("[data-cues]");
  if (!root || root.dataset.editing) return;
  root.dataset.editing = "true";
  const answer = await fetch(URL_);
  if (!answer.ok) return;
  const entries = await answer.json();
  const byKey = new Map(entries.map((e) => [`${e.date}#${e.index}`, e]));
  const tags = [...new Set(entries.map((e) => e.tag))].sort((a, b) => a.localeCompare(b));
  if (!document.getElementById("ce-css")) document.head.append(el("style", { id: "ce-css", textContent: css }));

  // status bar
  document.querySelector(".ce-bar")?.remove();
  const bar = el("div", { className: "ce-bar" });
  const status = el("span", { textContent: "Editing: pick a category on any entry" });
  status.setAttribute("role", "status");
  const undo = el("button", { type: "button", textContent: "Undo", hidden: true });
  const count = entries.filter((e) => e.tag === "Miscellaneous").length;
  const misc = el("button", { type: "button", textContent: `Miscellaneous (${count})` });
  misc.onclick = () => {
    const s = root.querySelector("select[name=tag]");
    s.value = "miscellaneous";
    s.dispatchEvent(new Event("change", { bubbles: true }));
  };
  bar.append(status, undo, misc);
  document.body.append(bar);
  const say = (text, bad = false) => { status.textContent = text; status.toggleAttribute("data-bad", bad); };

  let last = null;
  function offerUndo(change) { last = change; undo.hidden = !change; }

  async function save(entry, to, isUndo = false) {
    const from = entry.tag;
    say("Saving…");
    // Saving makes Astro reload the page: remember where we were.
    const shown = root.querySelectorAll(".item:not([hidden])").length;
    try {
      const r = await fetch(URL_, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: entry.date, index: entry.index, text: entry.text, from, to }) });
      const reply = await r.json();
      if (!r.ok) throw new Error(reply.error);
      entry.tag = reply.tag;
      const message = isUndo ? `Undone: back to “${reply.tag}”` : `Saved: “${from}” → “${reply.tag}”`;
      const change = isUndo ? null : { date: entry.date, index: entry.index, back: from };
      sessionStorage.setItem(KEEP, JSON.stringify({ message, change, shown, y: scrollY, at: Date.now() }));
      say(message);
      offerUndo(change);
      return true;
    } catch (e) {
      say(`Not saved. ${e instanceof TypeError ? "Is the site still running?" : e.message}`, true);
      return false;
    }
  }

  undo.onclick = async () => {
    const entry = last && byKey.get(`${last.date}#${last.index}`);
    if (!entry) return;
    undo.disabled = true;
    await save(entry, last.back, true);
    undo.disabled = false;
  };

  // category controls
  const nth = {};
  for (const li of root.querySelectorAll(".item")) {
    const date = li.dataset.date, index = (nth[date] = (nth[date] ?? -1) + 1);
    const entry = byKey.get(`${date}#${index}`), chip = li.querySelector(".head .chip");
    if (!entry || !chip || chip.textContent !== entry.tag) continue; // never offer to edit the wrong entry
    const select = el("select", { className: "ce" });
    select.setAttribute("aria-label", `Category, ${date}`);
    const fill = () => {
      select.replaceChildren(...[...new Set([...tags, entry.tag])].map((t) => el("option", { value: t, textContent: t })), el("option", { value: NEW, textContent: "New category…" }));
      select.value = entry.tag;
    };
    const commit = async (to) => {
      if (to !== entry.tag) { select.disabled = true; await save(entry, to); select.disabled = false; }
      fill();
    };
    select.onchange = () => {
      if (select.value !== NEW) return commit(select.value);
      const input = el("input", { className: "ce", placeholder: "New category", maxLength: 40 });
      input.setAttribute("aria-label", "New category name");
      let done = false;
      const finish = (keep) => {
        if (done) return;
        done = true;
        const typed = input.value.trim(), known = tags.find((t) => t.toLowerCase() === typed.toLowerCase());
        input.replaceWith(select);
        fill();
        if (keep && typed) commit(known ?? typed);
      };
      input.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); finish(true); } if (e.key === "Escape") finish(false); };
      input.onblur = () => finish(false);
      select.replaceWith(input);
      input.focus();
      say("Type the name and press Enter, or Esc to cancel");
    };
    fill();
    chip.replaceWith(select);
  }

  // after the reload that follows a save
  const kept = load();
  sessionStorage.removeItem(KEEP);
  if (kept.at && Date.now() - kept.at < 15000) {
    say(kept.message);
    offerUndo(kept.change);
    const next = root.querySelector("[data-next]");
    while (!next.hidden && root.querySelectorAll(".item:not([hidden])").length < kept.shown) next.click();
    scrollTo({ top: kept.y, behavior: "instant" });
  }
}

document.addEventListener("astro:page-load", start);
if (document.readyState === "complete") start();
document.addEventListener("astro:after-swap", () => { if (!document.querySelector("[data-cues]")) document.querySelector(".ce-bar")?.remove(); });
