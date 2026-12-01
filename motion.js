/* =========================================================
   Motion layer for the homepage.
   Vanilla JS, no dependencies. Springs are real physics:
   - one-shot entrances use a spring baked into a CSS linear() easing
   - things that follow the pointer run a per-frame spring
   Off entirely under prefers-reduced-motion.
   ========================================================= */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("animate" in Element.prototype)) { root.classList.remove("mo"); return; }

  const fine = matchMedia("(pointer: fine)").matches;
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- Spring → CSS linear() easing ---------- */
  const springCache = {};
  function spring(stiffness = 170, damping = 20, mass = 1) {
    const key = stiffness + "/" + damping + "/" + mass;
    if (springCache[key]) return springCache[key];
    const dt = 1 / 240; let x = 0, v = 0, t = 0; const pts = [];
    while (t < 3) {
      const a = (-stiffness * (x - 1) - damping * v) / mass;
      v += a * dt; x += v * dt; t += dt; pts.push(x);
      if (t > .2 && Math.abs(x - 1) < .0008 && Math.abs(v) < .01) break;
    }
    const n = 48, step = Math.max(1, Math.floor(pts.length / n));
    const out = ["0"]; for (let i = step; i < pts.length; i += step) out.push(pts[i].toFixed(4)); out.push("1");
    let easing = "linear(" + out.join(",") + ")";
    if (!CSS.supports("animation-timing-function", easing)) easing = "cubic-bezier(.34,1.56,.64,1)";
    return (springCache[key] = { easing, duration: Math.round(t * 1000) });
  }
  const EXPO = "cubic-bezier(.16,1,.3,1)";

  /* ---------- Split a heading into masked words ---------- */
  function splitWords(el) {
    const words = [];
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            const w = document.createElement("span"); w.className = "mw";
            const i = document.createElement("span"); i.textContent = p; w.appendChild(i);
            frag.appendChild(w); words.push(i);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && !n.classList.contains("mw")) walk(n);
      });
    };
    walk(el);
    return words;
  }
  const riseWords = (words, delay = 0, stagger = 55) => words.forEach((w, i) =>
    w.animate([{ transform: "translateY(115%)" }, { transform: "none" }],
      { duration: 1000, delay: delay + i * stagger, easing: EXPO, fill: "backwards" }));

  /* ---------- Scribbled underline under the hand-written word ---------- */
  function scribble(hand) {
    if (hand.querySelector(".mo-scribble")) return null;
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("class", "mo-scribble"); s.setAttribute("viewBox", "0 0 200 20"); s.setAttribute("preserveAspectRatio", "none"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<path pathLength="1" d="M3 13 C 40 6, 80 5, 120 9 S 180 14, 197 7"/>';
    hand.appendChild(s);
    return s.firstChild;
  }
  const drawPath = (p, delay) => p && p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
    { duration: 700, delay, easing: "cubic-bezier(.65,0,.25,1)", fill: "both" });

  /* =========================================================
     1 · Hero intro: the camera settles, the words rise, pins pop in
     ========================================================= */
  const copy = document.querySelector(".copy");
  const h1 = copy && copy.querySelector("h1");
  const h1Words = h1 ? splitWords(h1) : [];

  /* =========================================================
     2 · Paper sections: prepare reveal states before first frame
     ========================================================= */
  const secs = $$(".paper .sec:not([hidden]), .paper .contact");
  const plan = secs.map(sec => {
    const h2 = sec.querySelector("h2");
    const words = h2 ? splitWords(h2) : [];
    words.forEach(w => (w.style.transform = "translateY(110%)"));
    const hand = h2 && h2.querySelector(".hand");
    const path = hand ? scribble(hand) : null;
    return { sec, words, path };
  });

  // rows, paragraphs and bits that rise in with a stagger
  const groups = [
    [".work .item", 70], [".timeline li", 60], [".about .txt p", 110],
    [".certs", 0], [".contact .row", 0], [".foot", 0]
  ];
  groups.forEach(([sel, gap]) => $$(sel).forEach((el, i, all) => {
    el.classList.add("mo-r");
    const idx = sel === ".timeline li" ? Math.min(i, 3) : i;   // long lists: don't make the last rows wait
    el.style.setProperty("--d", (idx * gap / 1000).toFixed(3) + "s");
  }));

  root.classList.add("mo-on");
  root.classList.remove("mo");

  // run the hero intro
  if (copy) {
    const scroller = document.getElementById("scroller");
    if (scroller) scroller.animate([{ scale: 1.09, translate: "0 2%" }, { scale: 1, translate: "0 0" }], { duration: 1800, easing: EXPO, fill: "backwards" });
    const hey = copy.querySelector(".hey"), p = copy.querySelector("p");
    if (hey) hey.animate([{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], { duration: 700, delay: 150, easing: EXPO, fill: "backwards" });
    h1.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: 0, fill: "backwards" });
    riseWords(h1Words, 250, 60);
    if (p) p.animate([{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], { duration: 900, delay: 250 + h1Words.length * 60 + 150, easing: EXPO, fill: "backwards" });

    const sp = spring(260, 16);
    $$(".world .pin").filter(pin => !pin.classList.contains("off"))
      .sort((a, b) => parseFloat(a.style.getPropertyValue("--x")) - parseFloat(b.style.getPropertyValue("--x")))
      .forEach((pin, i) => pin.animate(
        [{ opacity: 0, scale: .2 }, { opacity: 1, scale: 1, offset: .25 }, { opacity: 1, scale: 1 }],
        { duration: sp.duration, delay: 700 + i * 55, easing: sp.easing, fill: "backwards" }));
  }

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    const t = e.target;
    t.classList.add("in");
    const pl = plan.find(x => x.sec === t);
    if (pl) {
      riseWords(pl.words, 120, 45);
      pl.words.forEach(w => (w.style.transform = ""));
      drawPath(pl.path, 200 + pl.words.length * 45 + 250);
    }
    if (t.classList.contains("polaroid")) dropPolaroid(t);
    if (t.classList.contains("stamps")) stampIn(t);
  }), { rootMargin: "0px 0px -12% 0px", threshold: .01 });

  plan.forEach(p => io.observe(p.sec));
  $$(".mo-r, .work, .timeline").forEach(el => io.observe(el));

  /* =========================================================
     3 · About: the polaroid drops onto the page, then tilts with the pointer
     ========================================================= */
  const pol = document.querySelector(".polaroid");
  function dropPolaroid(el) {
    const sp = spring(120, 11);
    el.animate([{ translate: "0 -90px", rotate: "-12deg", opacity: 0 }, { opacity: 1, offset: .15 }, { translate: "0 0", rotate: "0deg", opacity: 1 }],
      { duration: sp.duration, easing: sp.easing, fill: "backwards" });
  }
  if (pol) {
    pol.style.opacity = "";
    io.observe(pol);
    if (fine) {
      let rx = 0, ry = 0, tx = 0, ty = 0, vx = 0, vy = 0, raf = 0;
      const tick = () => {
        // per-frame spring toward the pointer tilt
        vx += ((tx - rx) * 0.12); vx *= 0.72; rx += vx;
        vy += ((ty - ry) * 0.12); vy *= 0.72; ry += vy;
        pol.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotate(-3deg)`;
        raf = (Math.abs(tx - rx) + Math.abs(ty - ry) + Math.abs(vx) + Math.abs(vy) > .01) ? requestAnimationFrame(tick) : 0;
      };
      pol.addEventListener("pointermove", e => {
        const r = pol.getBoundingClientRect();
        ty = ((e.clientX - r.left) / r.width - .5) * 16;
        tx = -((e.clientY - r.top) / r.height - .5) * 16;
        if (!raf) raf = requestAnimationFrame(tick);
      });
      pol.addEventListener("pointerleave", () => { tx = ty = 0; if (!raf) raf = requestAnimationFrame(tick); });
    }
  }

  // skill tags land like rubber stamps
  const stamps = document.querySelector(".stamps");
  if (stamps) io.observe(stamps);
  function stampIn(el) {
    const sp = spring(380, 18);
    [...el.children].forEach((s, i) => {
      const r = (i % 2 ? 1 : -1) * (3 + (i * 7) % 5);
      s.animate([{ opacity: 0, scale: 1.6, rotate: r + "deg" }, { opacity: 1, offset: .2 }, { opacity: 1, scale: 1, rotate: "0deg" }],
        { duration: sp.duration, delay: 250 + i * 70, easing: sp.easing, fill: "backwards" });
    });
  }

  /* =========================================================
     4 · Journey: a coral rail fills with scroll and lights each year
     ========================================================= */
  const tl = document.querySelector(".timeline");
  if (tl) {
    const rail = document.createElement("div"); rail.className = "mo-rail"; rail.setAttribute("aria-hidden", "true");
    rail.innerHTML = "<i></i><b></b>"; tl.appendChild(rail);
    const lis = $$("li", tl);
    let queued = false;
    const update = () => {
      queued = false;
      const r = tl.getBoundingClientRect(), mark = innerHeight * .55;
      const p = Math.min(1, Math.max(0, (mark - r.top) / r.height));
      rail.style.setProperty("--p", p.toFixed(4));
      lis.forEach(li => li.classList.toggle("lit", li.getBoundingClientRect().top + 30 < mark));
    };
    addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener("resize", update); update();
  }

  /* =========================================================
     5 · Case studies: the thumbnail lifts off and follows the cursor
     ========================================================= */
  const items = $$(".work .item");
  if (fine && items.length) {
    root.classList.add("mo-has-preview");
    const pv = document.createElement("div"); pv.className = "mo-preview"; pv.setAttribute("aria-hidden", "true");
    pv.innerHTML = '<span class="tag"></span>'; document.body.appendChild(pv);
    const tag = pv.firstChild;
    // spring state: position, scale, rotation
    let px = 0, py = 0, vx = 0, vy = 0, tx = 0, ty = 0, s = 0, vs = 0, ts = 0, raf = 0, active = null;
    const W = 320, H = 240;
    const frame = () => {
      const k = 0.09, d = 0.78;                 // stiffness / damping per frame
      vx = (vx + (tx - px) * k) * d; px += vx;
      vy = (vy + (ty - py) * k) * d; py += vy;
      vs = (vs + (ts - s) * 0.14) * 0.7; s += vs;
      const rot = Math.max(-14, Math.min(14, vx * 0.9));   // lean into the motion
      const skew = Math.max(-8, Math.min(8, vy * 0.35));
      pv.style.transform = `translate3d(${(px - W / 2).toFixed(1)}px, ${(py - H / 2).toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) skewY(${skew.toFixed(2)}deg) scale(${Math.max(0, s).toFixed(3)})`;
      pv.style.opacity = Math.min(1, Math.max(0, s * 1.4)).toFixed(3);
      const moving = Math.abs(vx) + Math.abs(vy) + Math.abs(vs) + Math.abs(ts - s) > .005;
      raf = moving ? requestAnimationFrame(frame) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    // sit just right of the cursor so the title stays readable; flip left near the edge
    const aim = e => {
      const right = e.clientX + 36 + W / 2, left = e.clientX - 36 - W / 2;
      tx = right + W / 2 < innerWidth - 12 ? right : left;
      ty = Math.min(innerHeight - H / 2 - 12, Math.max(H / 2 + 12, e.clientY));
    };
    items.forEach(it => {
      const th = it.querySelector(".thumb");
      it.addEventListener("pointerenter", e => {
        if (active !== it) {
          pv.style.backgroundImage = th ? getComputedStyle(th).backgroundImage : "";
          pv.style.backgroundPosition = th ? th.style.backgroundPosition || "center" : "center";
          const tg = it.querySelector(".tag"); tag.textContent = tg ? tg.textContent : "Open";
        }
        if (!active && s < .05) { px = e.clientX; py = e.clientY; }
        active = it; ts = 1; aim(e); kick();
      });
      it.addEventListener("pointermove", e => { active = it; ts = 1; aim(e); kick(); });
      it.addEventListener("pointerleave", () => { active = null; ts = 0; kick(); });
    });
    addEventListener("scroll", () => { if (ts) { active = null; ts = 0; kick(); } }, { passive: true });
  }

  /* =========================================================
     6 · Magnetic buttons
     ========================================================= */
  if (fine) {
    $$(".contact .btn, .toolbar .share, .nav a.cta").forEach(b => {
      let x = 0, y = 0, vx = 0, vy = 0, tx = 0, ty = 0, raf = 0;
      const pull = b.classList.contains("btn") ? .35 : .22;
      const tick = () => {
        vx = (vx + (tx - x) * .16) * .72; x += vx;
        vy = (vy + (ty - y) * .16) * .72; y += vy;
        b.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
        raf = (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(vx) + Math.abs(vy) > .02) ? requestAnimationFrame(tick) : 0;
      };
      b.classList.add("mo-mag");
      b.addEventListener("pointermove", e => {
        const r = b.getBoundingClientRect();
        tx = (e.clientX - (r.left + r.width / 2)) * pull; ty = (e.clientY - (r.top + r.height / 2)) * pull;
        if (!raf) raf = requestAnimationFrame(tick);
      });
      b.addEventListener("pointerleave", () => { tx = ty = 0; if (!raf) raf = requestAnimationFrame(tick); });
    });
  }

  /* =========================================================
     7 · Bottom nav: one pill slides (with a spring) between sections
     ========================================================= */
  const nav = document.querySelector(".nav");
  if (nav) {
    nav.classList.add("mo-nav");
    const pill = document.createElement("span"); pill.className = "mo-pill"; pill.setAttribute("aria-hidden", "true");
    nav.prepend(pill);
    let x = 0, w = 0, vx = 0, vw = 0, tx = 0, tw = 0, raf = 0, first = true;
    const tick = () => {
      vx = (vx + (tx - x) * .14) * .74; x += vx;
      vw = (vw + (tw - w) * .14) * .74; w += vw;
      // stretch a little while travelling, like a drop of ink
      const stretch = Math.min(18, Math.abs(vx) * .6);
      pill.style.transform = `translateX(${(x - stretch / 2).toFixed(2)}px)`;
      pill.style.width = (w + stretch).toFixed(2) + "px";
      raf = (Math.abs(tx - x) + Math.abs(tw - w) + Math.abs(vx) + Math.abs(vw) > .05) ? requestAnimationFrame(tick) : 0;
    };
    const target = () => {
      const on = nav.querySelector("a.on:not(.cta)");
      if (!on) { pill.style.opacity = "0"; return; }
      pill.style.opacity = "1";
      tx = on.offsetLeft; tw = on.offsetWidth;
      if (first) { x = tx; w = tw; first = false; }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    new MutationObserver(target).observe(nav, { subtree: true, attributes: true, attributeFilter: ["class"] });
    addEventListener("resize", () => { first = true; target(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { first = true; target(); });
    target();
  }
})();
