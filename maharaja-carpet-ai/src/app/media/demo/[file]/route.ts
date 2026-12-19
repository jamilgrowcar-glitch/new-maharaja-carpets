/**
 * Placeholder product images for DEMO listings only: an SVG line drawing of the
 * product type on a tinted background, labelled "Demo image". Real products use
 * photos uploaded in admin. URL format: /media/demo/<kind>-<tone>.svg
 */

const tones = [
  { bg: "#e9e2d6", line: "#315548", accent: "#b38a4a" },
  { bg: "#dfe6df", line: "#1f392a", accent: "#b38a4a" },
  { bg: "#f1e7d7", line: "#252827", accent: "#315548" },
  { bg: "#1f392a", line: "#d9c09a", accent: "#b38a4a" },
];

const drawings: Record<string, string> = {
  chair: `<path d="M300 170h200a30 30 0 0 1 30 30v190H270V200a30 30 0 0 1 30-30Z"/><path d="M240 420h320a20 20 0 0 1 0 40H240a20 20 0 0 1 0-40Z"/><path d="M250 340v80M550 340v80M400 460v130M400 590l-150 60M400 590l150 60M400 590v80M400 590l-90 90M400 590l90 90"/><circle cx="250" cy="660" r="12"/><circle cx="550" cy="660" r="12"/><circle cx="310" cy="690" r="12"/><circle cx="490" cy="690" r="12"/>`,
  desk: `<path d="M110 330h580v26H110z"/><path d="M140 356v330M660 356v330"/><path d="M470 356h170v220H470zM470 430h170M470 504h170M540 393h30M540 467h30M540 541h30"/><path d="M250 330V200h180v130M300 330v-30h80v30"/>`,
  sofa: `<path d="M190 380v-90a24 24 0 0 1 24-24h372a24 24 0 0 1 24 24v90"/><path d="M130 560V410a34 34 0 0 1 68 0v60h404v-60a34 34 0 0 1 68 0v150Z"/><path d="M198 470h404M400 470v90M260 300h110M430 300h110"/><path d="M160 560v40M640 560v40"/>`,
  carpet: `<path d="M180 280h440l120 380H60Z"/><path d="M215 310h370l100 320H115Z"/><path d="M300 400h200l40 130H260Z"/><path d="M400 400l70 65-70 65-70-65Z"/>`,
  rug: `<path d="M190 200h420v460H190z"/><path d="M225 235h350v390H225z"/><ellipse cx="400" cy="430" rx="110" ry="140"/><ellipse cx="400" cy="430" rx="50" ry="70"/>${Array.from({ length: 12 }, (_, i) => { const x = 205 + i * 35.5; return `<path d="M${x} 200v-30M${x} 660v30"/>`; }).join("")}`,
  floor: `<path d="M60 660 260 200h280l200 460Z"/><path d="M127 506h546M186 370h428M230 268h340M330 200l-60 460M470 200l60 460M200 506l30-136M600 506l-30-136M400 370v136M300 268l-15 102M500 268l15 102"/>`,
  grass: `<path d="M80 640h640"/>${Array.from({ length: 34 }, (_, i) => { const x = 95 + i * 18.5; const h = 140 + ((i * 53) % 90); const lean = ((i * 37) % 40) - 20; return `<path d="M${x} 640q${lean / 2} ${-h / 2} ${lean} ${-h}"/>`; }).join("")}`,
  wallpaper: `<path d="M150 130h500v560H150z"/>${[0, 1, 2].map((r) => [0, 1, 2].map((c) => { const x = 230 + c * 170, y = 230 + r * 170; return `<path d="M${x - 50} ${y + 60}V${y}a50 50 0 0 1 100 0v60"/><circle cx="${x}" cy="${y + 5}" r="10"/>`; }).join("")).join("")}`,
  curtain: `<path d="M110 160h580M130 150v20M670 150v20"/><path d="M160 170q-20 250 10 520h170q-30-260 0-520Z"/><path d="M640 170q20 250-10 520H460q30-260 0-520Z"/><path d="M210 170q-10 260 20 520M280 170q-15 260 10 520M590 170q10 260-20 520M520 170q15 260-10 520"/><path d="M340 420q-60 10-100 0M460 420q60 10 100 0"/>`,
  blind: `<path d="M170 140h460v540H170z"/><path d="M150 140h500v40H150z"/>${Array.from({ length: 11 }, (_, i) => `<path d="M190 ${215 + i * 38}h420"/>`).join("")}<path d="M600 180v330"/><circle cx="600" cy="520" r="8"/>`,
  accessory: `<path d="M110 250h580M110 235v30M690 235v30"/>${Array.from({ length: 9 }, (_, i) => `<circle cx="${160 + i * 60}" cy="270" r="16"/><path d="M${160 + i * 60} 286v40"/>`).join("")}<path d="M300 470h200l-30 220H330Z"/><path d="M340 470v-40a60 60 0 0 1 120 0v40"/>`,
  cabinet: `<path d="M220 150h360v520H220z"/><path d="M220 280h360M220 410h360M220 540h360M370 215h60M370 345h60M370 475h60M370 605h60"/><path d="M240 670v30M560 670v30"/>`,
  bed: `<path d="M120 300h560v200H120z"/><path d="M120 500v140M680 500v140M120 420h560"/><path d="M180 360h180v60H180zM440 360h180v60H440z"/><path d="M100 300V180h600v120"/>`,
  table: `<path d="M150 360h500v30H150z"/><path d="M190 390l-30 280M610 390l30 280M260 390l-10 200M540 390l10 200"/><path d="M330 300h140M400 300v-80M360 220h80"/>`,
};

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const m = /^([a-z]+)-(\d)\.svg$/.exec(file);
  const kind = m && drawings[m[1]] ? m[1] : "accessory";
  const tone = tones[(m ? Number(m[2]) : 0) % tones.length];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
<rect width="800" height="800" fill="${tone.bg}"/>
<g fill="none" stroke="${tone.line}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${drawings[kind]}</g>
<path d="M60 730h120" stroke="${tone.accent}" stroke-width="4"/>
<text x="60" y="770" font-family="system-ui, sans-serif" font-size="26" fill="${tone.line}" opacity="0.8">Demo image</text>
</svg>`;

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
