/* Scrolling, captions and controls of the cinematic carpet page. The 3D drawing itself is in scene.js. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)");
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var step = function (a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------- the camera's journey: p is how far the visitor has scrolled through the film, 0 to 1 ---------- */
  var PHOTO = CarpetScene.PHOTO;
  var KEYS = [
    { p: 0, pos: [-0.35, 0.42, 1.25], tgt: [-2.05, 0.2, -1.2], f: 0.95, sx: 0.15, sy: -0.04 },
    { p: 0.12, pos: [-0.1, 0.46, 1.3], tgt: [-1.75, 0.14, -1.15], f: 0.92, sx: 0.12, sy: -0.05 },
    { p: 0.26, pos: [0.95, 0.72, 1.35], tgt: [-0.85, 0, -1.0], f: 0.84, sx: -0.06, sy: -0.11 },
    { p: 0.42, pos: [-1.35, 0.86, 1.15], tgt: [0.15, 0, -1.1], f: 0.78, sx: 0.06, sy: -0.13 },
    { p: 0.53, pos: [-1.15, 0.6, 0.1], tgt: [0.1, 0, -1.0], f: 0.85, sx: 0, sy: -0.02 },
    { p: 0.60, pos: [-0.18, 0.17, -0.58], tgt: [-0.06, 0, -0.98], f: 0.98, sx: 0, sy: 0 },
    { p: 0.70, pos: [0.2, 0.17, -0.66], tgt: [0.3, 0, -1.06], f: 0.98, sx: 0, sy: 0 },
    { p: 0.81, pos: [0, 2.95, -0.55], tgt: [0, 0, -1.0], f: 0.78, sx: 0, sy: 0 },
    { p: 0.915, pos: PHOTO.pos, tgt: PHOTO.tgt, f: PHOTO.f, sx: PHOTO.sx, sy: PHOTO.sy },
    { p: 1, pos: PHOTO.pos, tgt: PHOTO.tgt, f: PHOTO.f, sx: PHOTO.sx, sy: PHOTO.sy }
  ];
  var flat = function (k) { return k.pos.concat(k.tgt, [k.f, k.sx, k.sy]); };
  var V = KEYS.map(flat), N = KEYS.length;
  /* A smooth path through all points; it only comes to rest at the start and in the photo. */
  var M = V.map(function (v, i) {
    if (i === 0 || i >= N - 2) return v.map(function () { return 0; });
    var a = KEYS[i].p - KEYS[i - 1].p, b = KEYS[i + 1].p - KEYS[i].p;
    return v.map(function (x, j) { var l = (x - V[i - 1][j]) / a, r = (V[i + 1][j] - x) / b; return l * r <= 0 ? 0 : (l * b + r * a) / (a + b); });
  });
  function camera(p, portrait) {
    var i = 0; while (i < N - 2 && p > KEYS[i + 1].p) i++;
    var h = KEYS[i + 1].p - KEYS[i].p, t = clamp((p - KEYS[i].p) / h, 0, 1), t2 = t * t, t3 = t2 * t;
    var o = V[i].map(function (v, j) { return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * M[i][j] + (3 * t2 - 2 * t3) * V[i + 1][j] + (t3 - t2) * h * M[i + 1][j]; });
    var c = { pos: o.slice(0, 3), tgt: o.slice(3, 6), f: o[6], sx: o[7], sy: o[8] };
    if (portrait) { var w = 1 - step(0.8, 0.915, p); c.sx *= 1 - w; c.f *= 1 - 0.2 * w * (1 - step(0.5, 0.58, p) * (1 - step(0.72, 0.8, p))); c.sy -= 0.02 * w; var m = step(0.54, 0.6, p) * (1 - step(0.7, 0.78, p)); c.pos[1] += 0.2 * m; c.pos[2] -= 0.08 * m; }
    return c;
  }
  var unrolled = function (p) { var t = clamp((p - 0.05) / 0.45, 0, 1); return t * 0.55 + 0.45 * t * t * (3 - 2 * t); };
  var daylight = function (p) { return step(0.04, 0.88, p); };
  var pile = function (p) { return step(0.53, 0.585, p) * (1 - step(0.72, 0.765, p)); };

  /* where the 16:9 picture lies on the screen */
  function boxFor(vw, vh) {
    if (vh > vw) { var h = Math.max(vh * 0.56, vw * 9 / 16), w = h * 16 / 9; return { x: (vw - w) / 2, y: vh - h, w: w, h: h }; }
    var W = Math.max(vw, vh * 16 / 9), H = W * 9 / 16; return { x: (vw - W) / 2, y: (vh - H) * 0.75, w: W, h: H };
  }

  /* ---------- drawing quality follows the computer: slow frames lower the number of points ---------- */
  function Quality() { this.scale = Math.min(window.devicePixelRatio || 1, 1.5); this.slow = 0; this.seen = 0; }
  Quality.prototype.frame = function (ms) {
    if (ms > 250) return false;
    this.seen++; if (ms > 30) this.slow++;
    if (this.seen < 24) return false;
    var drop = this.slow > 12 && this.scale > 0.65; if (drop) this.scale = Math.max(0.6, this.scale * 0.8);
    this.seen = this.slow = 0; return drop;
  };

  /* ---------- film ---------- */
  var film = $(".film"), stage = $(".stage"), photo = $("#photo"), scene = null, quality = new Quality(), woolQuality = new Quality(), target = 0, shown = -1, raf = 0, last = 0, onScreen = true, box, vw, vh;
  var BANDS = [
    { el: $("#say1"), a: 0, b: 0.105, first: true }, { el: $("#say2"), a: 0.17, b: 0.315 }, { el: $("#say3"), a: 0.36, b: 0.5 },
    { el: $("#say4"), a: 0.575, b: 0.715 }, { el: $("#say5"), a: 0.925, b: 1, end: true }
  ];
  BANDS.forEach(function (b) { b.type = b.el.querySelector(".unroll"); b.o = b.k = -1; });
  var born = performance.now();

  function progress() { var r = film.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - stage.clientHeight), 0, 1); }
  function captions(p, now) {
    BANDS.forEach(function (b) {
      var f = 0.02, o = (b.first ? 1 : step(b.a, b.a + f, p)) * (b.end ? 1 : 1 - step(b.b - f, b.b, p));
      var k = b.first ? step(150, 1700, now - born) : step(b.a, b.a + 0.055, p);
      o = Math.round(o * 100) / 100; k = Math.round(k * 50) / 50;
      if (o !== b.o) { b.o = o; b.el.style.opacity = o; b.el.style.visibility = o > 0.02 ? "visible" : "hidden"; }
      if (k !== b.k) { b.k = k; b.type.style.setProperty("--k", k); }
    });
  }
  var photoO = -1;
  function layout() {
    vw = stage.clientWidth; vh = stage.clientHeight; box = boxFor(vw, vh);
    var s = photo.style; s.left = box.x + "px"; s.top = box.y + "px"; s.width = box.w + "px"; s.height = box.h + "px";
    var mask = vh > vw ? "linear-gradient(transparent, #000 34%)" : "none"; s.webkitMaskImage = mask; s.maskImage = mask;
    shown = Math.max(shown, 0); wake();
  }
  function draw(p, now) {
    if (scene && !root.classList.contains("still")) {
      var o = Math.round(step(0.905, 0.95, p) * 200) / 200;
      if (o !== photoO) { photoO = o; photo.style.opacity = o; }
      if (o < 1 || vh > vw) {
        scene.resize(vw, vh, (pile(p) > 0.02 ? woolQuality : quality).scale);
        scene.draw({ cam: camera(p, vh > vw), box: box, vw: vw, vh: vh, unrolled: unrolled(p), day: daylight(p), pile: pile(p) });
      }
    }
    captions(p, now);
  }
  function tick(now) {
    raf = 0; var dt = last ? now - last : 16.7; last = now;
    (pile(shown) > 0.02 ? woolQuality : quality).frame(dt);
    shown += (target - shown) * (1 - Math.pow(1 - 0.13, Math.min(dt, 100) / 16.667));
    if (Math.abs(target - shown) < 0.0002) shown = target;
    draw(shown, now);
    if ((shown !== target || now - born < 1900) && onScreen) raf = requestAnimationFrame(tick); else last = 0;
  }
  function wake() { if (!raf && onScreen && !root.classList.contains("still")) { last = 0; raf = requestAnimationFrame(tick); } }

  /* ---------- everything that follows the scroll below the film ---------- */
  var bar = $("#bar"), sheets = $$(".sheet").map(function (e) { return { e: e, r: -1 }; }), tape = { e: $(".tape"), r: -1 }, heads = $$("[data-k]").map(function (e) { return { e: e, r: -1 }; });
  function set(o, name, v, places) { v = Math.round(v * places) / places; if (v !== o.r) { o.r = v; o.e.style.setProperty(name, v); return true; } }
  function below() {
    var h = innerHeight, calm = still.matches;
    var p = progress(); bar.classList.toggle("solid", film.getBoundingClientRect().bottom < 90 || (p > 0.545 && p < 0.855 && !root.classList.contains("still")));
    sheets.forEach(function (s) { var b = s.e.getBoundingClientRect(); if (b.top > h * 1.2 || b.bottom < -h * .2) return; var r = calm ? 1 : step(h * 0.98, h * 0.34, b.top) ; if (set(s, "--r", r, 400)) s.e.style.setProperty("--ro", r > 0.985 || r < 0.01 ? 0 : 1); });
    var t = tape.e.getBoundingClientRect(); if (t.top < h * 1.2) set(tape, "--r", calm ? 1 : clamp((h * 0.92 - t.top) / (h * 0.55 + (t.height > h * .6 ? t.height * .6 : 0)), 0, 1), 400);
    heads.forEach(function (d) { var b = d.e.getBoundingClientRect(); if (b.top < h * 1.2 && b.bottom > -100) set(d, "--k", calm ? 1 : step(h * 1.0, h * 0.5, b.top), 50); });
  }
  var queued = false;
  addEventListener("scroll", function () { target = progress(); wake(); if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; below(); }); } }, { passive: true });
  addEventListener("resize", function () { layout(); target = progress(); wake(); below(); hold.wake(); });
  new IntersectionObserver(function (e) { onScreen = e[0].isIntersecting; if (onScreen) { target = progress(); wake(); } }).observe(stage);

  function mode() { root.classList.toggle("still", still.matches || !scene); if (!root.classList.contains("still")) { photoO = -1; BANDS.forEach(function (b) { b.o = b.k = -1; }); layout(); target = progress(); } else captions(0, born + 5000); below(); }
  still.addEventListener("change", mode);

  /* ---------- the carpet you can handle ---------- */
  var hold = (function () {
    var c = $("#hold"), view = c.parentNode, roll = $("#roll"), turn = $("#turn"), s = null, q = new Quality(), id = 0, before = 0, seen = false, asked = false;
    var want = { roll: 0.62, turn: 24, lift: 27, tint: 0 }, now = { roll: 0.62, turn: 24, lift: 27, tint: 0 }, colour = [1, 1, 1];
    function fill(i) { i.style.setProperty("--v", 100 * (i.value - i.min) / (i.max - i.min) + "%"); }
    function frame(t) {
      id = 0; var dt = before ? t - before : 16.7; before = t; if (dt < 250) q.frame(dt);
      var k = still.matches ? 1 : 1 - Math.pow(0.86, Math.min(dt, 100) / 16.667), move = 0;
      ["roll", "turn", "lift", "tint"].forEach(function (n) { var d = want[n] - now[n]; if (Math.abs(d) < (n === "turn" || n === "lift" ? 0.02 : 0.0006)) now[n] = want[n]; else { now[n] += d * k; move = 1; } });
      if (s) {
        var w = view.clientWidth, h = view.clientHeight, tall = h > w * 0.9, a = now.turn * Math.PI / 180, l = now.lift * Math.PI / 180, r = tall ? 4.1 : 3.35, f = Math.max(w, h * 16 / 9);
        s.resize(w, h, q.scale);
        s.draw({ cam: { pos: [Math.sin(a) * Math.cos(l) * r, Math.sin(l) * r, -1 + Math.cos(a) * Math.cos(l) * r], tgt: [0, 0, -1], f: tall ? 0.6 : 0.82, sx: tall ? 0 : 0.07, sy: tall ? -0.07 : -0.075 }, box: { x: (w - f) / 2, y: (h - f * 9 / 16) / 2, w: f, h: f * 9 / 16 }, vw: w, vh: h, unrolled: now.roll, day: 0.55, pile: 0, tint: colour, tintAmount: now.tint });
      }
      if (move && seen) id = requestAnimationFrame(frame); else before = 0;
    }
    function go() { if (!id && seen && s) id = requestAnimationFrame(frame); }
    roll.addEventListener("input", function () { want.roll = roll.value / 100; fill(roll); go(); });
    turn.addEventListener("input", function () { want.turn = +turn.value; fill(turn); go(); });
    $$("input[name=dye]").forEach(function (r) { r.addEventListener("change", function () { if (r.value) { colour = r.value.split(",").map(Number); want.tint = 1; } else want.tint = 0; go(); }); });
    var from = null;
    c.addEventListener("pointerdown", function (e) { from = [e.clientX, e.clientY, want.turn, want.lift]; c.setPointerCapture(e.pointerId); });
    c.addEventListener("pointermove", function (e) {
      if (!from) return; want.turn = clamp(from[2] - (e.clientX - from[0]) * 0.22, +turn.min, +turn.max); if (e.pointerType === "mouse") want.lift = clamp(from[3] + (e.clientY - from[1]) * 0.16, 12, 72);
      turn.value = want.turn; fill(turn); go();
    });
    ["pointerup", "pointercancel"].forEach(function (n) { c.addEventListener(n, function () { from = null; }); });
    [roll, turn].forEach(fill);
    new IntersectionObserver(function (e) {
      seen = e[e.length - 1].isIntersecting;
      if (seen && !asked) { asked = true; CarpetScene.create(c).then(function (x) { s = x; go(); }).catch(function () { $("#handle").hidden = true; }); }
      go();
    }, { rootMargin: "60% 0px" }).observe(view);
    return { wake: go };
  })();

  /* ---------- start ---------- */
  captions(0, born); below();
  if (still.matches) { root.classList.add("still"); captions(0, born + 5000); }
  CarpetScene.create($("#film")).then(function (s) {
    scene = s; mode(); root.classList.add("ready"); born = performance.now(); wake();
    $("#film").addEventListener("webglcontextlost", function () { scene = null; mode(); });
  }).catch(function () { scene = null; mode(); });
})();
