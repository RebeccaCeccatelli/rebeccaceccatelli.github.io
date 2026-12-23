#!/usr/bin/env python3
"""
Fetch link previews (title, description, image) for every link in the newsletter.

    python3 scripts/fetch_previews.py            # only links not fetched yet
    python3 scripts/fetch_previews.py --refresh  # everything again
    python3 scripts/fetch_previews.py --retry-missing  # retry errors / links without an image

Writes src/data/previews.json and web-sized images in public/previews/.
Full-size originals stay in previews-cache/, which git ignores.
Images are kept locally so previews survive if the source sites change.
"""
import concurrent.futures as cf
import hashlib
import html
import json
import re
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CUES = ROOT / "src" / "content" / "cues"
OUT_JSON = ROOT / "src" / "data" / "previews.json"
IMG_DIR = ROOT / "public" / "previews"
CACHE_DIR = ROOT / "previews-cache"

# Sites whose photos are never published (their entries use another photo or a topic tile).
# Edit this list to change that, then run the script with --refresh.
EXCLUDED_SITES = {
    # auction houses, art and book sellers, picture agencies
    "ebay.com", "roseberys.co.uk", "kollerauktionen.ch", "bridgemanimages.com", "mutualart.com", "Fine Art America",
    "Ruzhnikov", "The Fine Art Gallery", "d7hftxdivxxvm.cloudfront.net", "Libriantichionline.com", "Valutazione Arte",
    "Gallerix.ru", "museoteca.com",
    # news and magazines
    "bbc.com", "CNET", "CNN", "the Guardian", "DIE WELT", "Neue Zürcher Zeitung", "The Conversation", "bilanz.ch",
    "Apollo Magazine", "The Eye of Photography Magazine", "NPC Magazine", "Core77", "DOP", "WBGO Jazz",
    # always the same placeholder map
    "Google Maps",
}
# Previews that say nothing about the entry (bare logos, channel avatars, blank strips), by start of file name.
JUNK = {"1c9a51", "3bebcf", "42c84f", "500fe0", "84feef", "929213", "3710c9", "97c619", "a6f203", "af7389", "bedfd0", "d60d4e", "e7dbbb"}
UA_BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"
UA_BOT = "personal-site-link-previews/1.0 (static site build)"
TIMEOUT = 15


# ── http ─────────────────────────────────────────────────────────────────────
WIKIMEDIA = threading.Lock()  # Wikimedia throttles parallel clients: one request at a time


def get(url, ua=UA_BROWSER, limit=2_000_000):
    host = urllib.parse.urlparse(url).netloc
    wiki = host.endswith(("wikipedia.org", "wikimedia.org"))
    if wiki:
        ua = UA_BOT  # Wikimedia asks for an identifying user agent
    for attempt in range(5):
        req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept-Language": "en,it;q=0.8"})
        try:
            if wiki:
                with WIKIMEDIA:
                    time.sleep(0.35)
                    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                        return r.geturl(), r.headers.get("Content-Type", ""), r.read(limit)
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                return r.geturl(), r.headers.get("Content-Type", ""), r.read(limit)
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and attempt < 4:
                time.sleep(2 ** attempt * 2)
                continue
            raise


def get_json(url, ua=UA_BOT):
    return json.loads(get(url, ua)[2])


# ── html meta ────────────────────────────────────────────────────────────────
def meta(doc, *names):
    for n in names:
        for pat in (rf'<meta[^>]+(?:property|name)=["\']{re.escape(n)}["\'][^>]*content=["\']([^"\']*)',
                    rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']{re.escape(n)}["\']'):
            m = re.search(pat, doc, re.I)
            if m and m.group(1).strip():
                return html.unescape(m.group(1).strip())
    return None


def generic(url):
    final, ctype, body = get(url)
    if ctype.startswith("image/"):
        return {"title": None, "image": final}
    doc = body.decode("utf8", "replace")
    title = meta(doc, "og:title", "twitter:title")
    if not title:
        m = re.search(r"<title[^>]*>(.*?)</title>", doc, re.S | re.I)
        title = html.unescape(m.group(1)).strip() if m else None
    img = meta(doc, "og:image", "og:image:url", "twitter:image", "twitter:image:src")
    return {
        "title": title,
        "description": meta(doc, "og:description", "description", "twitter:description"),
        "site": meta(doc, "og:site_name"),
        "image": urllib.parse.urljoin(final, img) if img else None,
        "final": final,
    }


# ── special cases ────────────────────────────────────────────────────────────
def youtube_id(u):
    p = urllib.parse.urlparse(u)
    if p.netloc.endswith("youtu.be"):
        return p.path.strip("/").split("/")[0]
    q = urllib.parse.parse_qs(p.query).get("v")
    if q:
        return q[0]
    m = re.search(r"/(?:live|shorts|embed)/([\w-]{11})", p.path)
    return m.group(1) if m else None


def youtube(u):
    vid = youtube_id(u)
    if not vid:
        return generic(u)
    d = {}
    try:
        d = get_json("https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(f"https://www.youtube.com/watch?v={vid}"))
    except Exception:
        pass
    return {"title": d.get("title"), "description": d.get("author_name"), "site": "YouTube",
            "image": f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"}


def spotify(u):
    d = get_json("https://open.spotify.com/oembed?url=" + urllib.parse.quote(u.split("?")[0]))
    return {"title": d.get("title"), "site": "Spotify", "image": d.get("thumbnail_url")}


def commons_file(name, width=500):
    api = ("https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url"
           f"&iiurlwidth={width}&titles=" + urllib.parse.quote("File:" + name))
    pages = get_json(api)["query"]["pages"]
    for p in pages.values():
        ii = (p.get("imageinfo") or [{}])[0]
        return ii.get("thumburl") or ii.get("url")


def wikipedia(u):
    p = urllib.parse.urlparse(u)
    lang = p.netloc.split(".")[0]
    title = urllib.parse.unquote(p.path.split("/wiki/", 1)[1])
    s = get_json(f"https://{lang}.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title, safe=""))
    img = (s.get("thumbnail") or {}).get("source")
    frag = urllib.parse.unquote(p.fragment)
    if frag.startswith("/media/File:"):  # link to a specific image on the page
        try:
            img = commons_file(frag.split("File:", 1)[1]) or img
        except Exception:
            pass
    if img:  # Wikimedia only serves standard sizes: try 500px, else the default thumbnail
        img = [re.sub(r"/(\d+)px-", "/500px-", img), img]
    return {"title": s.get("title"), "description": s.get("description") or s.get("extract"),
            "site": "Wikipedia", "image": img}


STOP = set("the a an of and in on at by with from to for la le il di de del della von van der oil canvas painting".split())


def commons_match(title):
    """Find an artwork image on Wikimedia Commons whose file name clearly matches the title."""
    words = [w for w in re.findall(r"[^\W\d_]{3,}", title.lower()) if w not in STOP]
    if len(words) < 2:
        return None
    api = ("https://commons.wikimedia.org/w/api.php?action=query&format=json&list=search&srnamespace=6&srlimit=5&srsearch="
           + urllib.parse.quote(" ".join(words[:6])))
    for hit in get_json(api)["query"]["search"]:
        name = hit["title"].split(":", 1)[1]
        fname = name.lower()
        found = sum(w in fname for w in words)
        if found >= max(2, round(len(words) * 0.6)) and re.search(r"\.(jpe?g|png|tiff?)$", fname):
            return commons_file(name)
    return None


def reddit(u):
    d = get_json("https://www.reddit.com/oembed?url=" + urllib.parse.quote(u))
    sub = re.search(r"/r/([^/]+)", u)
    title = d.get("title")
    img = None
    try:
        img = commons_match(title) if title else None
    except Exception:
        pass
    return {"title": title, "site": f"r/{sub.group(1)}" if sub else "Reddit", "image": img}


def google(u):
    p = urllib.parse.urlparse(u)
    q = urllib.parse.parse_qs(p.query)
    if p.path.startswith("/imgres"):
        img, ref = (q.get("imgurl") or [None])[0], (q.get("imgrefurl") or [None])[0]
        out = {"image": img, "site": urllib.parse.urlparse(ref).netloc.removeprefix("www.") if ref else None}
        if ref:
            try:
                g = generic(ref)
                out.update(title=g.get("title"), description=g.get("description"), site=g.get("site") or out["site"])
            except Exception:
                pass
        return out
    if p.path.startswith("/search"):
        return {"title": (q.get("q") or [""])[0] or None, "site": "Google", "image": None}
    return generic(u)


def fetch(u):
    host = urllib.parse.urlparse(u).netloc.lower().removeprefix("www.").removeprefix("m.")
    try:
        if host in ("youtu.be", "youtube.com", "music.youtube.com"):
            d = youtube(u)
        elif host == "open.spotify.com":
            d = spotify(u)
        elif host.endswith("wikipedia.org") and "/wiki/" in u:
            d = wikipedia(u)
        elif host == "reddit.com":
            d = reddit(u)
        elif host == "google.com":
            d = google(u)
        else:
            d = generic(u)
            # short links (share.google, goo.gl…) that land on a Google results page
            fin = urllib.parse.urlparse(d.get("final") or "")
            if fin.netloc.endswith("google.com") and fin.path.startswith(("/imgres", "/search")):
                d = google(d["final"])
    except Exception as e:
        d = {"error": f"{type(e).__name__}: {e}"[:160]}
    final = d.pop("final", None) or u
    d.setdefault("site", None)
    if not d.get("site"):
        d["site"] = urllib.parse.urlparse(final).netloc.removeprefix("www.")
    d["image"] = save_image(d.get("image"), u)
    for k in ("title", "description"):
        if d.get(k):
            d[k] = re.sub(r"\s+", " ", d[k]).strip()[: 140 if k == "title" else 220]
    return u, {k: v for k, v in d.items() if v}


def save_image(src, key):
    if isinstance(src, list):  # candidates, best first
        for c in src:
            r = save_image(c, key)
            if r:
                return r
        return None
    if not src or src.startswith("data:"):
        return None
    name = hashlib.sha1(key.encode()).hexdigest()[:14] + ".jpg"
    out = CACHE_DIR / name
    try:
        _, ctype, body = get(src, limit=12_000_000)
        if "svg" in ctype or len(body) < 1500:
            return None
        with tempfile.NamedTemporaryFile(suffix=".img", delete=False) as t:
            t.write(body)
        subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "72", "-Z", "720", t.name, "--out", str(out)],
                       check=True, capture_output=True, timeout=60)
        Path(t.name).unlink(missing_ok=True)
        return f"/previews/{name}"
    except Exception:
        return None


def allowed(d):
    return bool(d.get("image")) and d.get("site") not in EXCLUDED_SITES and Path(d["image"]).name[:6] not in JUNK


def publish_images(cache):
    """Write a web-sized copy (short side 360px) of every allowed image to public/previews/, and nothing else."""
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    for d in cache.values():
        if d.get("image") and not allowed(d):
            del d["image"]
            d["excluded"] = True
    wanted = {Path(d["image"]).name: d for d in cache.values() if d.get("image")}
    for f in IMG_DIR.glob("*.jpg"):
        if f.name not in wanted:
            f.unlink()  # only a generated copy; the original stays in previews-cache/
    for name, d in wanted.items():
        src, dst = CACHE_DIR / name, IMG_DIR / name
        if dst.exists() and (not src.exists() or dst.stat().st_mtime >= src.stat().st_mtime):
            continue
        info = subprocess.run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", str(src)], capture_output=True, text=True, check=True).stdout
        w, h = (int(re.search(rf"{k}: (\d+)", info).group(1)) for k in ("pixelWidth", "pixelHeight"))
        with tempfile.TemporaryDirectory() as t:
            tmp = src
            if d.get("site") == "YouTube" and abs(w / h - 4 / 3) < 0.01:  # cut the black bars of 4:3 frames
                tmp, h = Path(t) / "a.jpg", round(w * 9 / 16)
                subprocess.run(["sips", "-c", str(h), str(w), str(src), "--out", str(tmp)], check=True, capture_output=True)
            size = []
            if w / h > 4 / 3 and h > 360:
                size = ["--resampleHeight", "360"]
            elif w / h <= 4 / 3 and w > 480:
                size = ["--resampleWidth", "480"]
            subprocess.run(["sips", *size, "-s", "format", "jpeg", "-s", "formatOptions", "65", str(tmp), "--out", str(dst)], check=True, capture_output=True)
        if not dst.exists():  # sips can fail with exit code 0
            raise RuntimeError(f"no image written for {name}")


def all_links():
    links = []
    for f in sorted(CUES.glob("*.yaml")):
        for u in re.findall(r"\]\((https?://(?:[^()\s]|\([^()\s]*\))+)\)", f.read_text(encoding="utf8")):
            if u not in links:
                links.append(u)
    return links


def main():
    refresh = "--refresh" in sys.argv
    CACHE_DIR.mkdir(exist_ok=True)
    cache = json.loads(OUT_JSON.read_text()) if OUT_JSON.exists() and not refresh else {}
    retry = "--retry-missing" in sys.argv
    def incomplete(d):  # errors, or no image where one is normally available
        return not d.get("excluded") and ("error" in d or ("image" not in d and d.get("site") not in ("Google",)))
    todo = [u for u in all_links() if u not in cache or (retry and incomplete(cache[u]))]
    print(f"{len(todo)} links to fetch ({len(cache)} cached)")
    with cf.ThreadPoolExecutor(8) as ex:
        for i, (u, d) in enumerate(ex.map(fetch, todo), 1):
            cache[u] = d
            print(f"[{i}/{len(todo)}] {'IMG' if d.get('image') else '   '} {d.get('title') or d.get('error') or '-'}"[:110])
    keep = set(all_links())
    cache = {u: d for u, d in cache.items() if u in keep}
    publish_images(cache)
    OUT_JSON.write_text(json.dumps(cache, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
    n_img = sum(1 for d in cache.values() if d.get("image"))
    print(f"done: {len(cache)} links, {n_img} with images")


if __name__ == "__main__":
    main()
