// Generador del vídeo «Novato contra pro: estudiar con IA».
// Lee la voz (assets/voz.mp3) y los tiempos por palabra (palabras-elevenlabs.json)
// y escribe la composición de HyperFrames: index.html + compositions/*.html.
//
//   node gen.mjs              -> con subtítulos
//   node gen.mjs --sin-subs   -> sin subtítulos
//   node gen.mjs --audio assets/mezcla.wav  -> usa otra pista de audio
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const DIR = path.dirname(new URL(import.meta.url).pathname);
const args = process.argv.slice(2);
const SIN_SUBS = args.includes("--sin-subs");
const audioArg = args.indexOf("--audio");
const AUDIO = audioArg >= 0 ? args[audioArg + 1] : "assets/voz.mp3";

const W = 1080, H = 1920;
const words = JSON.parse(fs.readFileSync(path.join(DIR, "palabras-elevenlabs.json"), "utf8"));
const voiceDur = parseFloat(
  execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${path.join(DIR, "assets/voz.mp3")}"`).toString(),
);
// Duración exacta de la voz, redondeada a fotogramas de 30 fps.
const DUR = Math.floor(voiceDur * 30) / 30;

// ---------- iconos (Lucide) ----------
function icon(name, { size = 48, color = "currentColor", stroke = 2.4, fill = "none", cls = "" } = {}) {
  const src = fs.readFileSync(path.join(DIR, "node_modules/lucide-static/icons", name + ".svg"), "utf8");
  const inner = src.slice(src.indexOf(">", src.indexOf("<svg")) + 1, src.lastIndexOf("</svg>")).trim();
  return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
}

// ---------- personajes SVG articulados ----------
// viewBox 200x400, pies en y=400. Partes con ids para animarlas.
const LOOKS = {
  nov: { skin: "#f1c27d", shirt: "#e5484d", shirt2: "#b8323a", pants: "#3a4a6b", shoe: "#f5f5f5", hair: "#3b2a1e", hood: true },
  pro: { skin: "#c68642", shirt: "#30a46c", shirt2: "#1f7a4f", pants: "#2b2b35", shoe: "#111", hair: "#151515", glasses: true },
};
function character(id, kind) {
  const L = LOOKS[kind];
  const arm = (side) => {
    const sx = side === "L" ? 64 : 136;
    return `<g id="${id}-arm${side}">
      <rect x="${sx - 12}" y="160" width="24" height="70" rx="12" fill="${L.shirt2}"/>
      <g id="${id}-fore${side}"><rect x="${sx - 11}" y="218" width="22" height="62" rx="11" fill="${L.shirt}"/>
      <circle cx="${sx}" cy="284" r="15" fill="${L.skin}"/></g></g>`;
  };
  const leg = (side) => {
    const lx = side === "L" ? 84 : 116;
    return `<g id="${id}-leg${side}"><rect x="${lx - 13}" y="255" width="26" height="130" rx="13" fill="${L.pants}"/>
      <ellipse cx="${lx + (side === "L" ? -6 : 6)}" cy="388" rx="24" ry="12" fill="${L.shoe}"/></g>`;
  };
  const hood = L.hood ? `<path d="M52 96 Q100 20 148 96 L148 130 Q100 150 52 130Z" fill="${L.shirt2}"/>` : "";
  const glasses = L.glasses
    ? `<g fill="none" stroke="#111" stroke-width="5"><circle cx="82" cy="98" r="14"/><circle cx="118" cy="98" r="14"/><path d="M96 98h8"/></g>`
    : "";
  const collar = L.glasses ? `<path d="M80 152 L100 182 L120 152Z" fill="#f5f5f5"/>` : `<path d="M86 152 Q100 168 114 152" stroke="#fff" stroke-width="5" fill="none"/>`;
  return `<div class="char" id="${id}"><div class="char-flip" id="${id}-flip">
  <svg viewBox="0 0 200 400" width="160" height="320" overflow="visible">
    <ellipse id="${id}-shadow" cx="100" cy="394" rx="62" ry="12" fill="rgba(0,0,0,.45)"/>
    <g id="${id}-rig">
      ${leg("L")}${leg("R")}
      <g id="${id}-upper">
        <g id="${id}-breath">
          ${arm("L")}
          <rect x="58" y="148" width="84" height="122" rx="32" fill="${L.shirt}"/>
          ${collar}
          ${arm("R")}
          <g id="${id}-head">
            ${hood}
            <circle cx="100" cy="100" r="46" fill="${L.skin}"/>
            <path d="M54 92 Q58 46 100 48 Q142 46 146 92 Q130 66 100 70 Q72 66 54 92Z" fill="${L.hair}"/>
            <g id="${id}-eyes"><ellipse id="${id}-eyeL" cx="82" cy="100" rx="6" ry="8" fill="#111"/><ellipse id="${id}-eyeR" cx="118" cy="100" rx="6" ry="8" fill="#111"/></g>
            ${glasses}
            <path id="${id}-mouth" d="M86 124 Q100 134 114 124" stroke="#5a2a1a" stroke-width="5" fill="none" stroke-linecap="round"/>
            <path id="${id}-mouthSad" d="M86 130 Q100 120 114 130" stroke="#5a2a1a" stroke-width="5" fill="none" stroke-linecap="round" opacity="0"/>
          </g>
        </g>
      </g>
    </g>
  </svg></div></div>`;
}

// ---------- estaciones (posiciones en el mundo) ----------
// El centro de la acción en pantalla es (540, 1000).
const ST = {
  hook: { x: 540, y: 1000 },
  d1: { x: 1700, y: 2950 },
  d2: { x: 540, y: 4900 },
  d3: { x: 1700, y: 6850 },
  d4: { x: 540, y: 8800 },
  cta: { x: 1700, y: 10750 },
};
const WORLD_W = 2400, WORLD_H = 12000;

// Mensajes de cada chat. El texto se escribe letra a letra (data-text).
const CHATS = {
  d1: [
    { id: "m1", who: "me", text: "Dame la respuesta" },
    { id: "m2", who: "ai", text: "La mitocondria produce la energía de la célula.", copy: true },
    { id: "m3", who: "me", text: "Hazme 5 preguntas de examen" },
    { id: "m4", who: "ai", list: ["¿Qué produce la mitocondria?", "¿Dónde está el ADN?", "¿Qué hace el ribosoma?"] },
  ],
};
function chat(key, cx, cy) {
  const id = key + "-chat";
  const items = (CHATS[key] || [])
    .map((m) => {
      const mid = `${key}-${m.id}`;
      if (m.list)
        return `<div class="bub ai" id="${mid}">${m.list
          .map((q, i) => `<div class="q" id="${mid}-q${i}"><span class="qn">${i + 1}</span><span>${q}</span></div>`)
          .join("")}</div>`;
      const copy = m.copy ? `<div class="copybtn" id="${mid}-copy">${icon("copy", { size: 46, color: "#fff" })}<span>Copiar</span></div>` : "";
      return `<div class="row ${m.who}"><div class="bub ${m.who}" id="${mid}" data-text="${m.text}"><span class="txt"></span><span class="caret"></span></div></div>${copy}`;
    })
    .join("");
  return `<div class="phone" id="${id}" style="left:${cx - 440}px;top:${cy - 420}px">
    <div class="phone-head">${icon("sparkles", { size: 46, color: "#7c5cff" })}<span>Chat IA</span></div>
    <div class="phone-body"><div class="phone-scroll" id="${id}-scroll">${items}</div></div>
  </div>`;
}

function duelStation(key, n) {
  const { x, y } = ST[key];
  return `<div class="station" id="${key}">
    <div class="badge" id="${key}-badge" style="left:${x - 60}px;top:${y - 565}px">${n}</div>
    ${chat(key, x, y)}
    <div class="pos" style="left:${x - 470}px;top:${y + 180}px">${character(key + "-nov", "nov")}</div>
    <div class="pos" style="left:${x + 310}px;top:${y + 180}px">${character(key + "-pro", "pro")}</div>
    <div class="ring red" id="${key}-ringN" style="left:${x - 470}px;top:${y + 470}px"></div>
    <div class="ring green" id="${key}-ringP" style="left:${x + 310}px;top:${y + 470}px"></div>
    <div class="verdict bad" id="${key}-vN" style="left:${x - 460}px;top:${y + 60}px">${icon("x", { size: 92, color: "#fff", stroke: 3.4 })}</div>
    <div class="verdict good" id="${key}-vP" style="left:${x + 320}px;top:${y + 60}px">${icon("check", { size: 92, color: "#fff", stroke: 3.4 })}</div>
  </div>`;
}

const h = ST.hook;
const hookStation = `<div class="station" id="hook">
  <div class="book" id="book" style="left:${h.x - 230}px;top:${h.y - 260}px">
    <div class="book-page left"><i></i><i></i><i></i><i></i></div>
    <div class="book-page right"><i></i><i></i><i></i><i></i></div>
    <div class="book-cover" id="book-cover"><span>APUNTES</span></div>
  </div>
  <div class="chip" id="iachip" style="left:${h.x - 150}px;top:${h.y - 470}px">${icon("sparkles", { size: 64, color: "#7c5cff" })}<span>IA</span></div>
  <div class="stamp" id="stamp" style="left:${h.x + 70}px;top:${h.y - 520}px">${icon("x", { size: 110, color: "#fff", stroke: 3.6 })}</div>
  <div class="pos" id="hook-novpos" style="left:${h.x - 430}px;top:${h.y + 180}px">${character("h-nov", "nov")}</div>
  <div class="pos" id="hook-propos" style="left:${h.x + 270}px;top:${h.y + 180}px">${character("h-pro", "pro")}</div>
  <div class="tag red" id="tagN" style="left:${h.x - 470}px;top:${h.y + 80}px">NOVATO</div>
  <div class="tag green" id="tagP" style="left:${h.x + 230}px;top:${h.y + 80}px">PRO</div>
  <div class="vs" id="vs" style="left:${h.x - 80}px;top:${h.y + 260}px">VS</div>
</div>`;

// camino que une todas las estaciones: un tramo por viaje (road1 = gancho -> duelo 1, ...)
const pts = [ST.hook, ST.d1, ST.d2, ST.d3, ST.d4, ST.cta];
let segs = "";
for (let i = 1; i < pts.length; i++) {
  const a = pts[i - 1], b = pts[i];
  const d = `M ${a.x} ${a.y + 560} C ${a.x} ${a.y + 1150}, ${b.x} ${b.y - 1200}, ${b.x} ${b.y - 600}`;
  segs += `<path d="${d}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="20" stroke-linecap="round"/>`;
  segs += `<path class="road-seg" id="road${i}" d="${d}" fill="none" stroke="#7c5cff" stroke-width="14" stroke-linecap="round"/>`;
}
const pathSvg = `<svg class="road" width="${WORLD_W}" height="${WORLD_H}" viewBox="0 0 ${WORLD_W} ${WORLD_H}">${segs}</svg>`;

// ---------- composición del mundo ----------
const css = fs.readFileSync(path.join(DIR, "src/world.css"), "utf8");
const js = fs.readFileSync(path.join(DIR, "src/world.js"), "utf8");
const icons = {
  copy: icon("copy", { size: 50, color: "#fff" }),
  cursor: icon("mouse-pointer-2", { size: 110, color: "#111", fill: "#fff", stroke: 1.6 }),
};

const world = `<template>
<style>
#root{position:absolute;inset:0;overflow:hidden;background:#07080c;font-family:Inter,sans-serif}
${css}
</style>
<div id="root" data-composition-id="world" data-width="${W}" data-height="${H}" data-layout-allow-overflow>
  <div id="bg"><div id="grid"></div><div id="glow"></div></div>
  <div id="cam"><div id="map" style="width:${WORLD_W}px;height:${WORLD_H}px">
    ${pathSvg}
    ${hookStation}
    ${duelStation("d1", 1)}
    <div class="cursor" id="cursor">${icons.cursor}</div>
  </div></div>
</div>
<script>
const WORDS = ${JSON.stringify(words)};
const ST = ${JSON.stringify(ST)};
const DUR = ${DUR};
const ICON_COPY = ${JSON.stringify(icons.copy)};
${js}
</script>
</template>
`;

// ---------- subtítulos ----------
const KEY_GOOD = new Set(["pro", "preguntas", "examen", "tarjetas", "explícamelo", "diez", "plan", "días", "prueba", "mejor", "recordaron", "trucos", "prompts"]);
const KEY_BAD = new Set(["mal", "novato", "copia", "relee", "tres", "nada", "noche", "releer"]);
const KEY_ACC = new Set(["ia", "diferencia", "uno", "dos", "cuatro", "estudio", "semana", "respuesta", "apuntes", "resumen"]);
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const groups = [];
let cur = [];
words.forEach((w, i) => {
  cur.push({ ...w, i });
  const next = words[i + 1];
  const endPunct = /[.,:;…!?]$/.test(w.text);
  const gap = next ? next.start - w.end : 1;
  if (!next || endPunct || gap >= 0.15 || cur.length >= 3) {
    groups.push(cur);
    cur = [];
  }
});
// fusiona grupos de una sola palabra corta con el siguiente si cabe
for (let g = 0; g < groups.length - 1; g++) {
  if (groups[g].length === 1 && groups[g + 1].length <= 2 && !/[.:…]$/.test(groups[g][0].text)) {
    groups[g] = groups[g].concat(groups[g + 1]);
    groups.splice(g + 1, 1);
  }
}
const capMarkup = groups
  .map((g, gi) => {
    const ws = g
      .map((w) => {
        const n = norm(w.text);
        const cls = KEY_GOOD.has(n) ? "k good" : KEY_BAD.has(n) ? "k bad" : KEY_ACC.has(n) ? "k acc" : "";
        const txt = w.text.replace(/[.,:;…]+$/, "");
        return `<span class="w ${cls}" id="cw${w.i}">${txt}</span>`;
      })
      .join(" ");
    return `<div class="cg" id="cg${gi}"><span class="cgi">${ws}</span></div>`;
  })
  .join("\n");
const capTimes = groups.map((g, gi) => ({
  id: "cg" + gi,
  start: g[0].start,
  end: gi < groups.length - 1 ? Math.min(groups[gi + 1][0].start, g[g.length - 1].end + 0.4) : DUR - 0.05,
  words: g.map((w) => ({ id: "cw" + w.i, start: w.start })),
}));
const captions = `<template>
<style>
#root{position:absolute;inset:0;pointer-events:none}
.cg{position:absolute;left:0;right:0;top:290px;text-align:center;font-family:Inter,sans-serif;font-weight:900;font-size:68px;line-height:1.15;color:#fff;opacity:0;padding:0 70px;letter-spacing:-0.01em;text-shadow:0 4px 0 rgba(0,0,0,.55),0 0 24px rgba(0,0,0,.6)}
.cgi{display:inline-block;background:rgba(7,8,12,.82);border-radius:28px;padding:10px 22px 14px;box-shadow:0 0 40px 20px rgba(7,8,12,.6)}
.w{display:inline-block;opacity:0}
.k{padding:2px 16px 6px;border-radius:14px;text-shadow:none;margin:0 2px}
.k.good{background:#30a46c}.k.bad{background:#e5484d}.k.acc{background:#7c5cff}
</style>
<div id="root" data-composition-id="captions" data-width="${W}" data-height="${H}">
${capMarkup}
</div>
<script>
const CAPS = ${JSON.stringify(capTimes)};
const tl = gsap.timeline({ paused: true });
for (const g of CAPS) {
  tl.set("#" + g.id, { opacity: 1, visibility: "visible" }, Math.max(0.05, g.start - 0.05));
  for (const w of g.words) {
    const el = document.getElementById(w.id);
    const isKey = el.classList.contains("k");
    tl.fromTo(el, { opacity: 0, y: 18, scale: isKey ? 0.6 : 0.9 }, { opacity: 1, y: 0, scale: 1, duration: isKey ? 0.22 : 0.12, ease: isKey ? "back.out(2.5)" : "power2.out" }, w.start);
  }
  tl.to("#" + g.id, { opacity: 0, duration: 0.08, ease: "power2.in" }, g.end - 0.08);
  tl.set("#" + g.id, { opacity: 0, visibility: "hidden" }, g.end);
}
window.__timelines["captions"] = tl;
</script>
</template>
`;

// ---------- raíz ----------
const index = `<!doctype html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${W}, height=${H}" />
<script src="assets/lib/gsap.min.js"></script>
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#07080c}
#root{width:100%;height:100%;position:relative}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}">
  <div id="world" data-composition-id="world" data-composition-src="compositions/world.html" data-start="0" data-duration="${DUR}" data-track-index="1" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="z-index:1"></div>
${SIN_SUBS ? "" : `  <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="${DUR}" data-track-index="2" data-track-kind="captions" data-width="${W}" data-height="${H}" style="z-index:2"></div>\n`}  <audio id="audio-main" class="clip" src="${AUDIO}" data-start="0" data-duration="${DUR}" data-track-index="3" data-volume="1"></audio>
</div>
<script>
window.__timelines = window.__timelines || {};
window.__timelines["main"] = gsap.timeline({ paused: true });
</script>
</body>
</html>
`;

fs.mkdirSync(path.join(DIR, "compositions"), { recursive: true });
fs.writeFileSync(path.join(DIR, "compositions/world.html"), world);
fs.writeFileSync(path.join(DIR, "compositions/captions.html"), captions);
fs.writeFileSync(path.join(DIR, "index.html"), index);
console.log(`OK · duración ${DUR.toFixed(3)} s · ${words.length} palabras · ${groups.length} grupos de subtítulos · ${SIN_SUBS ? "sin" : "con"} subtítulos · audio ${AUDIO}`);
