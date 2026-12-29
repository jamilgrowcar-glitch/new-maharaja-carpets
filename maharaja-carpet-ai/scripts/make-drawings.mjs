/**
 * Makes the drawings in public/drawings that the website designs use for rooms and materials (node scripts/make-drawings.mjs).
 * They are plainly drawings, so nobody takes them for photos of the shop's own goods or work.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/drawings");
const R = (x, y, w, h, fill, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${rx ? ` rx="${rx}"` : ""}/>`;
const P = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const L = (d, stroke, w = 4) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
const C = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>\n`;

/* ── Materials: square, filled to the edges ── */
const wood = (w, h, y = 0, a = "#c08a55", b = "#b37c48", c = "#cb9762") => {
  const row = 80, colours = [a, b, c, a, c, b];
  return `<g transform="translate(0 ${y})">` + R(0, 0, w, h, a) + times(Math.ceil(h / row), (r) => times(Math.ceil(w / 400) + 1, (i) => R(i * 400 - (r % 3) * 130, r * row, 397, row - 3, colours[(r * 2 + i) % 6]) + L(`M${i * 400 - (r % 3) * 130 + 40} ${r * row + 30}q120 16 260 0`, "#8f5f34", 2))) + "</g>";
};
const flower = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})">${times(8, (i) => `<ellipse cy="-30" rx="13" ry="26" fill="${i % 2 ? b : a}" transform="rotate(${i * 45})"/>`)}${C(0, 0, 14, "#e3b45c")}</g>`;
const carpet = R(0, 0, 800, 800, "#7c2230") + times(5, (r) => times(5, (c) => flower(c * 200 + (r % 2 ? 100 : 0), r * 200, 1.5, "#ecd9b4", "#d9a441") + C(c * 200 + (r % 2 ? 0 : 100), r * 200, 16, "#2d4a63") + L(`M${c * 200 + (r % 2 ? 100 : 0)} ${r * 200 + 78}q50 22 100 122`, "#4f7a6a", 6)));
const slats = (x, y, w, h, n, a, b) => times(n, (i) => R(x, y + (i * h) / n, w, h / n - 5, i % 2 ? a : b, 3));
const ribs = (x, y, w, h, n, a, b) => R(x, y, w, h, b) + times(n, (i) => R(x + (i * w) / n, y, (w / n) * 0.62, h, a));
const folds = (x, y, w, h, n, a, b) => R(x, y, w, h, a) + times(n, (i) => R(x + (i * w) / n, y, (w / n) * 0.42, h, b));
const blades = (w, h) => R(0, 0, w, h, "#3f7d3a") + times(420, (i) => { const x = (i * 137) % w, y = (i * 89) % (h + 40); return L(`M${x} ${y}q${(i % 5) * 4 - 8} -22 ${(i % 7) * 5 - 15} -46`, ["#5a9c4c", "#336a30", "#74b35e"][i % 3], 6); });

/* ── Rooms: 1600 x 1000, the main things in the middle so every crop works ── */
const FLOOR = 660;
const sofa = (x, y, a, b, legs = "#5b3b22") => R(x + 50, y + 170, 16, 46, legs) + R(x + 534, y + 170, 16, 46, legs) + R(x + 40, y, 520, 150, b, 34) + R(x, y + 60, 90, 126, a, 32) + R(x + 510, y + 60, 90, 126, a, 32) + R(x + 80, y + 100, 218, 76, a, 16) + R(x + 302, y + 100, 218, 76, a, 16);
const cushion = (x, y, a) => `<g transform="rotate(-9 ${x + 45} ${y + 45})">${R(x, y, 92, 88, a, 18)}</g>`;
const table = (x, y, a = "#7a4b2a") => R(x, y, 280, 20, a, 10) + R(x + 30, y + 18, 14, 74, a) + R(x + 236, y + 18, 14, 74, a);
const plant = (x, y) => times(7, (i) => `<ellipse cx="${x}" cy="${y - 95}" rx="17" ry="84" fill="${i % 2 ? "#4d8557" : "#3b6d47"}" transform="rotate(${(i - 3) * 21} ${x} ${y - 20})"/>`) + P(`M${x - 44} ${y - 30}h88l-14 86h-60z`, "#c56f43");
const lamp = (x) => R(x - 4, 330, 8, 380, "#4a4038") + P(`M${x - 40} 250h80l26 90h-132z`, "#f1cf86") + R(x - 44, 704, 88, 10, "#4a4038", 5);
const picture = (x, y, w, h, a, b) => R(x, y, w, h, "#4a3a2c", 3) + R(x + 9, y + 9, w - 18, h - 18, "#f7f0e2") + C(x + w / 2, y + h * 0.42, Math.min(w, h) * 0.2, a) + P(`M${x + 9} ${y + h - 9}v-${h * 0.25}q${w / 2 - 9} -${h * 0.3} ${w - 18} 0v${h * 0.25}z`, b);
const view = (x, y, w, h) => R(x - 14, y - 14, w + 28, h + 28, "#fffaf0") + R(x, y, w, h, "#bfdce6") + P(`M${x} ${y + h}v-${h * 0.3}q${w / 3} -${h * 0.24} ${w} -${h * 0.06}v${h * 0.36}z`, "#9dbd94") + R(x + w / 2 - 5, y, 10, h, "#fffaf0") + R(x, y + h / 2 - 5, w, 10, "#fffaf0");
const rug = (a, b) => P("M420 930L520 770H1080L1180 930Z", a) + P("M462 912L545 788H1055L1138 912Z", b) + times(5, (i) => `<g transform="translate(${600 + i * 100} 850) scale(1 .55)">${flower(0, 0, 0.95, a, "#d9a441")}</g>`);
const room = (wall, body, floor = wood(1600, 340, FLOOR)) => svg(1600, 1000, R(0, 0, 1600, FLOOR, wall) + floor + R(0, FLOOR - 22, 1600, 22, "#fffaf0") + body);
const square = (body) => svg(800, 800, body);

const drawings = {
  carpet: square(carpet),
  "carpet-roll": square(R(0, 0, 800, 800, "#e9dcc6") + R(90, 300, 600, 220, "#7c2230") + times(4, (i) => flower(230 + i * 130, 410, 1.1, "#ecd9b4", "#d9a441")) + R(90, 318, 600, 12, "#d9a441") + R(90, 490, 600, 12, "#d9a441") + times(4, (i) => C(110, 410, 110 - i * 27, i % 2 ? "#ecd9b4" : "#5b1722")) + times(20, (i) => L(`M694 ${308 + i * 11}h28`, "#cdb98f", 5))),
  wood: square(wood(800, 800)),
  samples: square(R(0, 0, 800, 800, "#efe6d6") + times(7, (i) => `<g transform="rotate(${(i - 3) * 14} 400 760)">${R(345, 130, 110, 560, ["#d8b183", "#8f623b", "#c08a55", "#6d5644", "#b9a48a", "#a1683a", "#e2c79c"][i], 6)}</g>`)),
  blind: square(R(0, 0, 800, 800, "#d9e6e8") + slats(0, 0, 800, 800, 16, "#d6a873", "#c4935c") + L("M200 0V800M600 0V800", "#8f6a44", 5)),
  curtain: square(folds(0, 0, 800, 800, 9, "#4f7480", "#628a96")),
  panel: square(ribs(0, 0, 800, 800, 16, "#a8713f", "#5b3a20")),
  grass: square(blades(800, 800)),
  "carpet-room": room("#efe3cf", view(1130, 170, 260, 330) + rug("#7c2230", "#ecd9b4") + sofa(500, 520, "#2f6470", "#28555f") + cushion(610, 545, "#d9a441") + picture(670, 210, 240, 200, "#7c2230", "#2f6470") + plant(1230, 720) + lamp(390)),
  "wood-room": room("#e6ece4", view(470, 150, 300, 380) + view(840, 150, 300, 380) + plant(1230, 720) + R(560, 690, 190, 26, "#5b7d63", 12) + R(576, 712, 14, 74, "#5b3b22") + R(720, 712, 14, 74, "#5b3b22")),
  "blind-room": room("#f1e6d6", view(500, 130, 600, 430) + slats(486, 116, 628, 250, 11, "#d6a873", "#c4935c") + sofa(500, 590, "#8d5a3b", "#7a4c30") + plant(1240, 740)),
  "curtain-room": room("#eee7dc", view(560, 120, 480, 500) + folds(400, 96, 190, 566, 5, "#4f7480", "#628a96") + folds(1010, 96, 190, 566, 5, "#4f7480", "#628a96") + R(370, 82, 860, 16, "#7a4b2a", 8) + table(660, 740)),
  "panel-room": room("#dfd5c5", ribs(380, 0, 840, 638, 34, "#a8713f", "#5b3a20") + sofa(500, 560, "#e6dcc8", "#d8ccb4") + cushion(620, 585, "#2f6470") + lamp(1300)),
  "wall-room": room("#5d7f86", picture(560, 130, 220, 270, "#d9a441", "#7c2230") + picture(820, 130, 220, 270, "#c56f43", "#2f6470") + sofa(500, 520, "#e6dcc8", "#d8ccb4") + cushion(620, 545, "#c56f43") + lamp(1210)),
  "living-room": room("#47664f", picture(590, 100, 180, 230, "#d96a34", "#d9a441") + picture(810, 80, 220, 160, "#2d4a63", "#c56f43") + picture(810, 262, 130, 130, "#d9a441", "#47664f") + rug("#efe3cf", "#d8c7a6") + sofa(470, 500, "#d96a34", "#c45a28") + cushion(860, 520, "#f1cf86") + table(720, 760) + plant(1210, 700) + lamp(400)),
  sofa: room("#e9e1d2", view(660, 120, 280, 300) + sofa(500, 520, "#2f6f86", "#285f73") + cushion(600, 545, "#e9e1d2") + plant(1210, 710)),
  leather: room("#eadcc9", sofa(500, 520, "#9a5a32", "#844a27") + picture(690, 180, 220, 220, "#9a5a32", "#d9a441") + lamp(1210)),
  clean: room("#eef3f1", view(520, 130, 260, 380) + view(840, 130, 260, 380) + P("M700 720h130l-16 120h-98z", "#3b83a3") + L("M706 722q59 -84 118 0", "#285f73", 8) + L("M960 440L890 790", "#8f623b", 14) + P("M850 780h84l22 74h-124z", "#e0b04f") + times(4, (i) => { const x = [600, 1040, 1130, 470][i], y = [740, 800, 700, 820][i]; return P(`M${x} ${y - 34}l9 25l25 9l-25 9l-9 25l-9 -25l-25 -9l25 -9z`, "#fffdf5"); })),
  dining: room("#efe3cf", R(796, 0, 8, 190, "#4a4038") + P("M720 270q80 -130 160 0z", "#c56f43") + times(3, (i) => R(520 + i * 220, 470, 120, 200, "#8f623b", 14) + R(530 + i * 220, 660, 12, 160, "#6d4526") + R(618 + i * 220, 660, 12, 160, "#6d4526")) + R(450, 620, 700, 34, "#6d4526", 10) + R(500, 650, 26, 200, "#6d4526") + R(1074, 650, 26, 200, "#6d4526")),
  chair: room("#dfe6e6", R(660, 270, 280, 290, "#2f6470", 50) + R(640, 570, 320, 70, "#28555f", 30) + R(790, 636, 20, 130, "#3c3f42") + L("M800 766L650 830M800 766L950 830M800 766V840", "#3c3f42", 18) + C(650, 844, 16, "#222") + C(950, 844, 16, "#222") + C(800, 850, 16, "#222") + R(600, 470, 24, 120, "#3c3f42", 10) + R(976, 470, 24, 120, "#3c3f42", 10), R(0, FLOOR, 1600, 340, "#8c979b") + times(9, (i) => L(`M${i * 200} ${FLOOR}L${i * 360 - 640} 1000`, "#7d888c", 4))),
  office: room("#e8ecec", times(3, (i) => R(380 + i * 290, 330, 250, 150, "#3c3f42", 10) + R(392 + i * 290, 342, 226, 126, "#9fc3cf") + R(496 + i * 290, 480, 18, 50, "#3c3f42")) + R(330, 530, 940, 24, "#c08a55", 6) + times(4, (i) => R(350 + i * 295, 554, 16, 190, "#5a6266")), times(4, (r) => times(10, (c) => R(c * 160, FLOOR + r * 85, 158, 83, (r + c) % 2 ? "#5d7f86" : "#4c6c74")))),
  bedroom: room("#d9cdd8", R(500, 300, 600, 300, "#7a4b2a", 24) + R(480, 560, 640, 210, "#f6efe2", 26) + R(480, 640, 640, 150, "#7c4a63", 20) + R(550, 500, 220, 90, "#fffaf0", 30) + R(830, 500, 220, 90, "#fffaf0", 30) + picture(690, 90, 220, 160, "#d9a441", "#7c4a63") + lamp(1240)),
};

mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(drawings)) writeFileSync(path.join(out, `${name}.svg`), body);
console.log(`${Object.keys(drawings).length} drawings in public/drawings`);
