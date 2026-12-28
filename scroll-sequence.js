// Framework-independent, scroll-driven image sequence.
// Mount on a section with [data-sequence-canvas] and [data-sequence-poster].
// Returns a cleanup function for use on route/component unmount.
export function mountScrollSequence(section, { manifestUrl, radius = 4, maxCached = 10,
  concurrency = 3, maxDpr = 1.5 } = {}) {
  const canvas = section.querySelector("[data-sequence-canvas]");
  const poster = section.querySelector("[data-sequence-poster]");
  if (!canvas || !poster || !manifestUrl) throw new Error("Canvas, poster and manifestUrl are required.");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return () => {};

  radius = Math.max(0, Math.floor(radius));
  maxCached = Math.max(1, Math.floor(maxCached));
  concurrency = Math.max(1, Math.floor(concurrency));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const url = new URL(manifestUrl, document.baseURI);
  const cache = new Map();
  const pending = new Map();
  const failed = new Set();
  let manifest = null, controller = null, generation = 0;
  let target = 0, rendered = -1, raf = 0, active = false, destroyed = false;
  let visible = false, direction = 1;

  function schedule() {
    if (!destroyed && active && !raf) raf = requestAnimationFrame(refresh);
  }
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      rendered = -1;
      canvas.classList.remove("is-ready");
    }
  }
  function draw(index, image) {
    if (rendered === index) return;
    const w = canvas.width, h = canvas.height;
    // Same as object-fit: cover; preserve aspect ratio on mobile.
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    const dw = image.naturalWidth * scale, dh = image.naturalHeight * scale;
    ctx.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
    rendered = index;
    canvas.dataset.frame = String(index);
    canvas.classList.add("is-ready");
  }
  function prune() {
    while (cache.size > maxCached) {
      // Keep decoded frames closest to the current position, not the whole video.
      const farthest = [...cache.keys()].sort((a, b) =>
        Math.abs(b - target) - Math.abs(a - target))[0];
      cache.delete(farthest);
    }
  }
  function getFrame(index) {
    if (cache.has(index) || pending.has(index) || failed.has(index)) return;
    const token = generation;
    const img = new Image();
    img.decoding = "async";
    pending.set(index, img);
    const finish = ok => {
      if (token !== generation || destroyed) return;
      pending.delete(index);
      if (ok) {
        cache.set(index, img);
        prune();
      } else failed.add(index);
      schedule();
    };
    img.onload = () => {
      // Decode before drawing to reduce scroll-time decoding work.
      if (typeof img.decode === "function") img.decode().then(() => finish(true), () => finish(false));
      else finish(true);
    };
    img.onerror = () => finish(false);
    const name = manifest.prefix + String(index).padStart(manifest.digits, "0") + manifest.extension;
    img.src = new URL(name, url).href;
  }
  function pump() {
    if (!visible || !manifest) return;
    const candidates = [target];
    for (let offset = 1; offset <= radius; offset++) {
      candidates.push(target + offset * direction, target - offset * direction);
    }
    // Only fill as many nearby slots as will fit in the cache.
    const window = candidates.filter(i => i >= 0 && i < manifest.count).slice(0, maxCached);
    for (const i of window) {
      if (pending.size >= concurrency) break;
      getFrame(i);
    }
  }
  function refresh() {
    raf = 0;
    if (!active || !manifest) return;
    const bounds = section.getBoundingClientRect();
    visible = bounds.bottom > 0 && bounds.top < window.innerHeight;
    if (!visible) return;
    const distance = Math.max(1, bounds.height - (section.querySelector(".hero-stage")?.getBoundingClientRect().height || canvas.getBoundingClientRect().height));
    const progress = Math.max(0, Math.min(1, -bounds.top / distance));
    const next = Math.round(progress * (manifest.count - 1));
    if (next !== target) direction = next > target ? 1 : -1;
    target = next;
    resize();
    // Prefer the exact frame; keep the previous image during a fast scroll jump.
    if (cache.has(target)) draw(target, cache.get(target));
    else {
      const nearest = [...cache.keys()].sort((a, b) =>
        Math.abs(a - target) - Math.abs(b - target))[0];
      if (nearest !== undefined && (rendered < 0 ||
          Math.abs(nearest - target) < Math.abs(rendered - target))) {
        draw(nearest, cache.get(nearest));
      }
    }
    pump();
  }
  async function start() {
    if (destroyed || reduced.matches || active) return;
    active = true;
    controller = new AbortController();
    const token = ++generation;
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const m = await response.json();
      if (token !== generation || destroyed) return;
      if (!Number.isSafeInteger(m.count) || m.count < 1 ||
          !Number.isInteger(m.digits) || m.digits < 1 ||
          typeof m.prefix !== "string" || typeof m.extension !== "string")
        throw new Error("Invalid frame manifest");
      manifest = m;
      schedule();
    } catch (err) {
      if (err.name !== "AbortError") console.warn("Scroll sequence unavailable; showing poster.", err);
    }
  }
  function stop() {
    active = false; generation++;
    controller?.abort();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    for (const img of pending.values()) {
      img.onload = img.onerror = null;
      img.removeAttribute("src");
    }
    pending.clear(); cache.clear(); failed.clear();
    manifest = null; rendered = -1; target = 0;
    canvas.classList.remove("is-ready");
    delete canvas.dataset.frame;
  }
  function motionChanged() { if (reduced.matches) stop(); else start(); }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  reduced.addEventListener("change", motionChanged);
  start();
  return () => {
    destroyed = true; stop();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    reduced.removeEventListener("change", motionChanged);
  };
}
