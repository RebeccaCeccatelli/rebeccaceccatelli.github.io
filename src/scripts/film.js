// Records a canvas and a sound track into a video file, in the browser. Nothing is sent anywhere.
const TYPES = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

/** The best video type this browser can write, or "" if none. */
export const filmType = () => (typeof MediaRecorder === "undefined" || !HTMLCanvasElement.prototype.captureStream ? "" : TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? "");
export const extension = (type) => (type.startsWith("video/mp4") ? "mp4" : "webm");
/** Pixels for a stage of w × h: 1080 on the short side, 1920 at most on the long one, always even. */
export function frameSize(w, h) {
  const k = Math.min(1080 / Math.min(w, h), 1920 / Math.max(w, h));
  return [Math.round((w * k) / 2) * 2, Math.round((h * k) / 2) * 2];
}

/** Starts recording about so many seconds. cut() ends it and gives the file; drop() throws it away. */
export function roll(canvas, sound, type, seconds) {
  const stream = canvas.captureStream(30);
  sound.getAudioTracks().forEach((t) => stream.addTrack(t));
  const parts = [], r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: Math.round(Math.min(6_000_000, 150_000_000 / seconds)), // about 20 MB at most
    audioBitsPerSecond: 160_000 });
  let failed = null;
  r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  r.onerror = (e) => { failed = e.error ?? new Error("recording failed"); };
  const free = () => stream.getVideoTracks().forEach((t) => t.stop());
  r.start(1000);
  return {
    cut: () => new Promise((done, fail) => {
      const end = () => { free(); failed || !parts.length ? fail(failed ?? new Error("empty recording")) : done(new Blob(parts, { type: type.split(";")[0] })); };
      if (r.state === "inactive") end(); else { r.onstop = end; r.stop(); }
    }),
    drop() { r.ondataavailable = r.onstop = null; if (r.state !== "inactive") r.stop(); free(); },
  };
}
