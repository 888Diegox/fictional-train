// ===== Animación del mundo. Todo se sincroniza con la voz mediante P("palabra", n). =====
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
// P("palabra", n): segundo en que EMPIEZA la n-ésima vez que se dice esa palabra.
function P(word, n = 1) {
  const k = norm(word);
  let c = 0;
  for (const w of WORDS) if (norm(w.text) === k && ++c === n) return w.start;
  throw new Error(`P(): no encuentro "${word}" #${n}`);
}
// F("palabra", n): segundo en que TERMINA.
function F(word, n = 1) {
  const k = norm(word);
  let c = 0;
  for (const w of WORDS) if (norm(w.text) === k && ++c === n) return w.end;
  throw new Error(`F(): no encuentro "${word}" #${n}`);
}
const $ = (id) => document.getElementById(id);
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, k) => a + (b - a) * k;

const tl = gsap.timeline({ paused: true, defaults: { immediateRender: false } });

// ---------- cámara: estado = función pura del tiempo ----------
const CX = 540, CY = 1000;
const CAM0 = { x: 540, y: 860, s: 1.45 };
const MOVES = []; // {t, dur, x, y, s, ease, blur}
const SHAKES = []; // {t, dur, amp}
function cam(t, dur, x, y, s, opts = {}) {
  MOVES.push({ t, dur, x, y, s, ease: gsap.parseEase(opts.ease || "power2.inOut"), blur: opts.blur || 0 });
}
function shake(t, amp = 14, dur = 0.35) { SHAKES.push({ t, dur, amp }); }
function camAt(t) {
  let c = { ...CAM0 }, blur = 0;
  for (const m of MOVES) {
    if (t >= m.t + m.dur) c = { x: m.x, y: m.y, s: m.s };
    else if (t > m.t) {
      const k = m.ease((t - m.t) / m.dur);
      // la escala se interpola en logaritmo para que el zoom se sienta uniforme
      c = { x: lerp(c.x, m.x, k), y: lerp(c.y, m.y, k), s: Math.exp(lerp(Math.log(c.s), Math.log(m.s), k)) };
      blur = Math.max(blur, m.blur * Math.sin(Math.PI * ((t - m.t) / m.dur)));
      break;
    } else break;
  }
  let ox = 0, oy = 0;
  for (const sh of SHAKES) {
    const u = (t - sh.t) / sh.dur;
    if (u > 0 && u < 1) {
      const a = sh.amp * (1 - u) * (1 - u);
      ox += a * Math.sin(u * 47); oy += a * Math.cos(u * 39);
    }
  }
  return { ...c, ox, oy, blur };
}

// ---------- escritura letra a letra ----------
const TYPES = []; // {el, txt, caret, text, t0, t1}
function type(id, t0, dur) {
  const el = $(id);
  // la burbuja aparece justo al empezar a escribir
  tl.fromTo(el, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.18, ease: "back.out(2)", transformOrigin: el.classList.contains("me") ? "100% 100%" : "0 100%" }, t0 - 0.08);
  TYPES.push({ el, txt: el.querySelector(".txt"), caret: el.querySelector(".caret"), text: el.dataset.text, t0, t1: t0 + dur });
}

// ---------- tramos del camino ----------
const ROADS = []; // {el, len, t0, t1}
function road(n, t0, dur) {
  const el = $("road" + n);
  const len = el.getTotalLength();
  el.style.strokeDasharray = `${len} ${len}`;
  ROADS.push({ el, len, t0, t1: t0 + dur });
}

// ---------- render procedural (cámara, paralaje, texto, camino, brillo) ----------
const worldEl = $("map"), camEl = $("cam"), gridEl = $("grid"), glowEl = $("glow");
function render(t) {
  const c = camAt(t);
  worldEl.style.transform = `translate(${CX - c.x * c.s + c.ox}px, ${CY - c.y * c.s + c.oy}px) scale(${c.s})`;
  camEl.style.filter = c.blur > 0.2 ? `blur(${c.blur.toFixed(2)}px)` : "none";
  // paralaje: la rejilla se mueve al 25 % de la cámara
  const gx = -((c.x * 0.25) % 80), gy = -((c.y * 0.25 + t * 12) % 80);
  gridEl.style.transform = `translate(${gx}px, ${gy}px)`;
  glowEl.style.opacity = (0.8 + 0.2 * Math.sin(t * 1.7)).toFixed(3);
  for (const ty of TYPES) {
    const k = clamp01((t - ty.t0) / (ty.t1 - ty.t0));
    ty.txt.textContent = ty.text.slice(0, Math.round(k * ty.text.length));
    const typing = t >= ty.t0 - 0.15 && t < ty.t1 + 0.25;
    ty.caret.style.opacity = typing && Math.floor(t * 6) % 2 === 0 ? 1 : 0;
  }
  for (const r of ROADS) {
    const k = gsap.parseEase("power1.inOut")(clamp01((t - r.t0) / (r.t1 - r.t0)));
    r.el.style.strokeDashoffset = (r.len * (1 - k)).toFixed(1);
  }
}

// ---------- muñecos ----------
const SVGO = { breath: "100 270", head: "100 140", eye: "100 100", legL: "84 258", legR: "116 258", armL: "64 166", armR: "136 166", foreL: "64 222", foreR: "136 222", rig: "100 400" };
function idle(id, t0, t1, seed = 1) {
  const r = mulberry32(seed);
  const cyc = 0.85 + r() * 0.3;
  const n = Math.max(0, Math.floor((t1 - t0) / cyc) - 1);
  tl.fromTo(`#${id}-breath`, { scaleY: 1 }, { scaleY: 1.035, duration: cyc, yoyo: true, repeat: n, ease: "sine.inOut", svgOrigin: SVGO.breath }, t0);
  // parpadeos a intervalos irregulares
  let tb = t0 + 0.4 + r() * 1.2;
  while (tb < t1 - 0.3) {
    tl.fromTo(`#${id}-eyes`, { scaleY: 1 }, { scaleY: 0.1, duration: 0.06, yoyo: true, repeat: 1, ease: "power1.inOut", svgOrigin: SVGO.eye }, tb);
    tb += 1.8 + r() * 1.8;
  }
}
function run(id, t0, dur) {
  const step = 0.13, n = Math.max(1, Math.floor(dur / step) - 1);
  tl.fromTo(`#${id}-legL`, { rotation: -30 }, { rotation: 30, duration: step, yoyo: true, repeat: n, ease: "sine.inOut", svgOrigin: SVGO.legL }, t0);
  tl.fromTo(`#${id}-legR`, { rotation: 30 }, { rotation: -30, duration: step, yoyo: true, repeat: n, ease: "sine.inOut", svgOrigin: SVGO.legR }, t0);
  tl.fromTo(`#${id}-armL`, { rotation: 35 }, { rotation: -35, duration: step, yoyo: true, repeat: n, ease: "sine.inOut", svgOrigin: SVGO.armL }, t0);
  tl.fromTo(`#${id}-armR`, { rotation: -35 }, { rotation: 35, duration: step, yoyo: true, repeat: n, ease: "sine.inOut", svgOrigin: SVGO.armR }, t0);
  tl.fromTo(`#${id}-rig`, { y: 0 }, { y: -14, duration: step / 2, yoyo: true, repeat: n * 2 + 1, ease: "sine.out" }, t0);
  tl.fromTo(`#${id}-upper`, { rotation: 0 }, { rotation: 8, duration: 0.12, svgOrigin: "100 270" }, t0);
  const te = t0 + dur;
  for (const p of ["legL", "legR", "armL", "armR"]) tl.to(`#${id}-${p}`, { rotation: 0, duration: 0.14, svgOrigin: SVGO[p] }, te);
  tl.to(`#${id}-rig`, { y: 0, duration: 0.1 }, te);
  tl.to(`#${id}-upper`, { rotation: 0, duration: 0.2, svgOrigin: "100 270", ease: "back.out(2)" }, te);
}
// side: "L" o "R" (lado del espectador). Levanta el brazo para señalar.
function point(id, side, t, hold = 1.2, angle = 125) {
  const a = side === "R" ? -angle : angle;
  tl.fromTo(`#${id}-arm${side}`, { rotation: 0 }, { rotation: a, duration: 0.22, ease: "back.out(2)", svgOrigin: SVGO["arm" + side] }, t);
  tl.fromTo(`#${id}-fore${side}`, { rotation: 0 }, { rotation: side === "R" ? 20 : -20, duration: 0.22, svgOrigin: SVGO["fore" + side] }, t + 0.05);
  tl.to(`#${id}-arm${side}`, { rotation: 0, duration: 0.3, ease: "power2.inOut", svgOrigin: SVGO["arm" + side] }, t + hold);
  tl.to(`#${id}-fore${side}`, { rotation: 0, duration: 0.3, svgOrigin: SVGO["fore" + side] }, t + hold);
}
function hop(id, t, h = 46) {
  tl.fromTo(`#${id}-rig`, { y: 0, scaleY: 1 }, { y: 0, scaleY: 0.88, duration: 0.08, svgOrigin: SVGO.rig }, t);
  tl.to(`#${id}-rig`, { y: -h, scaleY: 1.08, duration: 0.18, ease: "power2.out", svgOrigin: SVGO.rig }, t + 0.08);
  tl.to(`#${id}-rig`, { y: 0, scaleY: 1, duration: 0.2, ease: "bounce.out", svgOrigin: SVGO.rig }, t + 0.26);
}
function sad(id, t, on = true) {
  tl.fromTo(`#${id}-mouth`, { opacity: on ? 1 : 0 }, { opacity: on ? 0 : 1, duration: 0.12 }, t);
  tl.fromTo(`#${id}-mouthSad`, { opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0, duration: 0.12 }, t);
  if (on) tl.fromTo(`#${id}-head`, { rotation: 0 }, { rotation: -10, duration: 0.25, yoyo: true, repeat: 3, ease: "sine.inOut", svgOrigin: SVGO.head }, t);
}
function look(id, t, dx) { tl.to(`#${id}-eyes`, { x: dx, duration: 0.2 }, t); }
function pop(sel, t, from = 0) {
  tl.fromTo(sel, { scale: from, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: "back.out(2.2)" }, t);
}
function floatY(sel, t0, t1, amp = 10, cyc = 1.3) {
  const n = Math.max(0, Math.floor((t1 - t0) / cyc) - 1);
  tl.fromTo(sel, { y: 0 }, { y: -amp, duration: cyc, yoyo: true, repeat: n, ease: "sine.inOut" }, t0);
}
// posición de un elemento en coordenadas del mundo (sin transformaciones)
function worldPos(el) {
  let x = 0, y = 0, e = el;
  while (e && e !== worldEl) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

function build() {
  // estados iniciales de lo que aparece más tarde
  gsap.set(["#iachip", "#stamp", "#tagN", "#tagP", "#vs", "#d1-badge", "#d1-chat"], { opacity: 0 });
  gsap.set(".copybtn, .q, .bub", { opacity: 0 });

  // ================= GANCHO =================
  // t=0: el libro cae de golpe y la cámara recibe el impacto
  tl.fromTo("#book", { y: -520, rotation: -14 }, { y: 0, rotation: 0, duration: 0.3, ease: "power3.in", immediateRender: true }, 0);
  tl.fromTo("#book", { scaleX: 1.12, scaleY: 0.82 }, { scaleX: 1, scaleY: 1, duration: 0.5, ease: "elastic.out(1,0.45)", transformOrigin: "50% 100%" }, 0.3);
  shake(0.3, 26, 0.4);
  cam(0.32, 1.0, 540, 1000, 1.0, { ease: "power3.out" });

  // los dos personajes entran corriendo
  tl.fromTo("#hook-novpos", { x: -720 }, { x: 0, duration: 0.85, ease: "power2.out", immediateRender: true }, 0.15);
  run("h-nov", 0.15, 0.85);
  tl.fromTo("#hook-propos", { x: 720 }, { x: 0, duration: 0.85, ease: "power2.out", immediateRender: true }, 0.35);
  run("h-pro", 0.35, 0.85);
  idle("h-nov", 1.0, 5.4, 3);
  idle("h-pro", 1.2, 5.4, 7);

  // «IA»: aparece el chip de la IA y flota
  pop("#iachip", P("IA"));
  floatY("#iachip", P("IA") + 0.35, 5.2, 12);
  look("h-nov", P("IA"), 5); look("h-pro", P("IA"), -5);
  // «estudiar»: el libro se abre y las líneas se escriben
  tl.fromTo("#book-cover", { scaleX: 1 }, { scaleX: 0, duration: 0.35, ease: "power2.in" }, P("estudiar"));
  document.querySelectorAll("#book .book-page i").forEach((el, i) => {
    tl.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: 0.3, ease: "power2.out", transformOrigin: "0 50%", immediateRender: true }, P("estudiar") + 0.3 + i * 0.12);
  });
  // «usando»: el novato señala la IA, muy contento
  point("h-nov", "R", P("usando"), 1.3, 120);
  // «MAL»: sello rojo, el chip se pone rojo y tiembla, el novato se asusta
  tl.fromTo("#stamp", { scale: 2.6, rotation: -40, opacity: 0 }, { scale: 1, rotation: -12, opacity: 1, duration: 0.2, ease: "power4.in" }, P("mal") - 0.05);
  shake(P("mal") + 0.15, 16, 0.35);
  tl.fromTo("#iachip", { borderColor: "#ffffff" }, { borderColor: "#e5484d", duration: 0.15 }, P("mal") + 0.12);
  tl.fromTo("#iachip", { rotation: 0 }, { rotation: 6, duration: 0.05, yoyo: true, repeat: 5, ease: "none" }, P("mal") + 0.15);
  hop("h-nov", P("mal") + 0.12, 36);
  sad("h-nov", P("mal") + 0.15);
  // «Mira la diferencia»: etiquetas y VS
  pop("#tagN", P("mira"));
  pop("#tagP", P("mira") + 0.14);
  look("h-nov", P("mira"), 0); look("h-pro", P("mira"), 0);
  tl.fromTo("#vs", { scale: 0, rotation: -90, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.4, ease: "back.out(2.4)" }, P("diferencia"));
  hop("h-pro", P("diferencia") + 0.1, 40);
  point("h-pro", "L", P("diferencia") + 0.2, 0.45, 150);

  // ===== viaje al duelo 1: se aleja, el camino se dibuja y la cámara baja =====
  const d1 = ST.d1;
  const tOut = F("diferencia") - 0.45;
  cam(tOut, 0.45, (ST.hook.x + d1.x) / 2, (ST.hook.y + d1.y) / 2, 0.5, { ease: "power2.inOut" });
  road(1, tOut + 0.1, 0.75);
  cam(tOut + 0.45, 0.5, d1.x, d1.y, 1.0, { ease: "power2.inOut", blur: 5 });
  // los del gancho se van corriendo por el camino
  run("h-nov", tOut + 0.05, 0.6); tl.to("#hook-novpos", { x: 260, y: 300, opacity: 0, duration: 0.6, ease: "power1.in" }, tOut + 0.05);
  run("h-pro", tOut + 0.1, 0.6); tl.to("#hook-propos", { x: -150, y: 300, opacity: 0, duration: 0.6, ease: "power1.in" }, tOut + 0.1);

  // ================= DUELO 1 =================
  pop("#d1-badge", P("uno"));
  tl.fromTo("#d1-chat", { scale: 0.86, opacity: 0, y: 40 }, { scale: 1, opacity: 1, y: 0, duration: 0.4, ease: "back.out(1.6)" }, P("uno") + 0.1);
  idle("d1-nov", 4.5, P("dos"), 11);
  idle("d1-pro", 4.5, P("dos"), 13);
  // «novato»: se ilumina el novato, el pro queda en segundo plano
  tl.fromTo("#d1-ringN", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.25 }, P("novato", 1));
  tl.fromTo("#d1-pro", { opacity: 1 }, { opacity: 0.45, duration: 0.25 }, P("novato", 1));
  hop("d1-nov", P("novato", 1), 30);
  // «pide»: escribe en el chat
  point("d1-nov", "R", P("pide", 1), 1.0, 140);
  type("d1-m1", P("pide", 1), 0.45);
  // «respuesta»: la IA contesta letra a letra
  type("d1-m2", P("respuesta", 1) + 0.05, 0.6);
  pop("#d1-m2-copy", P("respuesta", 1) + 0.6, 0.6);
  // «copia»: cursor -> clic en Copiar -> X roja
  const btn = worldPos($("d1-m2-copy"));
  const bx = btn.x + btn.w * 0.88, by = btn.y + btn.h * 0.55;
  tl.fromTo("#cursor", { x: bx + 330, y: by + 360, opacity: 0 }, { x: bx + 330, y: by + 360, opacity: 1, duration: 0.15 }, P("copia") - 0.55);
  tl.to("#cursor", { x: bx, y: by, duration: 0.5, ease: "power3.inOut" }, P("copia") - 0.45);
  tl.fromTo("#cursor", { scale: 1 }, { scale: 0.8, duration: 0.08, yoyo: true, repeat: 1, transformOrigin: "0 0" }, P("copia") + 0.05);
  tl.fromTo("#d1-m2-copy", { scale: 1, backgroundColor: "#111111" }, { scale: 0.9, backgroundColor: "#e5484d", duration: 0.08, yoyo: true, repeat: 1 }, P("copia") + 0.05);
  tl.fromTo("#d1-vN", { scale: 0, opacity: 0, rotation: -60 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.35, ease: "back.out(2.4)" }, P("copia") + 0.25);
  sad("d1-nov", P("copia") + 0.3);
  tl.to("#cursor", { opacity: 0, duration: 0.2 }, P("pro", 1));

  // ===== procedural: un único tween que llama a render(t) en cada fotograma =====
  const clock = { t: 0 };
  tl.fromTo(clock, { t: 0 }, { t: DUR, duration: DUR, ease: "none", immediateRender: true, onUpdate: () => render(clock.t) }, 0);
  render(0);
  window.__timelines["world"] = tl;
}

if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
else build();
