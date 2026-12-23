// Remembers how the mouse or trackpad moved during the first 30 seconds of a visit, then offers it back as a dance.
// It keeps positions, times and "another section was opened", nothing else, and only in this page's memory:
// nothing is stored or sent. The site changes pages without reloading, so the memory lasts from page to page;
// closing or reloading the tab forgets it.
import { navigate } from "astro:transitions/client";

// Seconds, counted from the first movement. On the dev server /?visit=10 makes it shorter.
const LENGTH = (import.meta.env.DEV && Number(new URLSearchParams(location.search).get("visit"))) || 30;
const STEP = 50; // ms between points
const MIN_POINTS = 30, MIN_TRAVEL = 1.5; // less than this is reading, not dancing (travel in screens)
const QUIET = 900; // ms without moving or scrolling before the card may appear

let path = [], flips = []; // [ms, x 0–1, y 0–1]; places in path where another section was opened
let active = 0, since = 0, travel = 0, timer = 0, over = false, due = false, wanted = false, stirred = 0, wait = 0, card = null;

const section = () => location.pathname.split("/")[1];
const dancing = () => section() === "dance"; // there the visitor already leads her
const elapsed = () => active + (since ? performance.now() - since : 0);
const forget = () => { path = []; flips = []; due = false; };
const plan = () => { clearTimeout(timer); timer = setTimeout(end, Math.max(0, LENGTH * 1000 - elapsed())); };

const stir = () => { if (!over || due) stirred = performance.now(); };
for (const type of ["pointermove", "scroll", "wheel", "touchmove", "keydown"]) addEventListener(type, stir, { passive: true, capture: true });

addEventListener("pointermove", (e) => {
  if (over || e.pointerType === "touch" || dancing()) return;
  if (!since) { since = performance.now(); plan(); }
  const t = elapsed(), q = path[path.length - 1];
  if (q && t - q[0] < STEP) return;
  const p = [t, Math.min(1, Math.max(0, e.clientX / innerWidth)), Math.min(1, Math.max(0, e.clientY / innerHeight))];
  if (q) travel += Math.hypot(p[1] - q[1], p[2] - q[2]);
  path.push(p);
}, { passive: true });

function end() {
  over = true;
  if (path.length < MIN_POINTS || travel < MIN_TRAVEL) return forget();
  due = true;
  offer();
}
/** Shows the card once, in a pause, never while the visitor is moving, scrolling, dancing or typing. */
async function offer() {
  if (!due || dancing() || document.hidden || document.activeElement?.matches("input, select, textarea")) return;
  const left = QUIET - (performance.now() - stirred);
  clearTimeout(wait);
  if (left > 0) { wait = setTimeout(offer, left + 20); return; }
  due = false;
  const { makeCard } = await import("./visit-card.js");
  card = makeCard(
    () => { card = null; wanted = true; navigate("/dance/"); },
    () => { card = null; forget(); },
  );
  place();
}
const place = () => { if (card) dancing() ? card.remove() : document.body.append(card); };

/** The recorded visit, handed over once, when the visitor asked to watch it. */
export function claimVisit() {
  if (!wanted) return null;
  const visit = { path, flips };
  wanted = false; forget();
  return visit;
}

let was = section();
document.addEventListener("astro:page-load", () => {
  const now = section();
  if (now !== was && now && !over && !dancing() && path.length) flips.push(path.length - 1);
  was = now;
  place(); offer();
});
document.addEventListener("focusout", () => setTimeout(offer, 400));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { active = elapsed(); since = 0; clearTimeout(timer); return; } // time away does not count
  if (active && !over) { since = performance.now(); plan(); }
  offer();
});
