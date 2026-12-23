// Erzeugt die App-Symbole aus einem SVG: node scripts/symbole.mjs
import { chromium } from "@playwright/test";

/** Ein gedeckter Tisch von oben: runder Teller auf korallenrotem Grund mit İznik-Blüte. */
const svg = (size, plate) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#c93a26"/>
<g transform="translate(256 256) scale(${plate})"><circle r="200" fill="#fff"/><circle r="168" fill="none" stroke="#1e3f8a" stroke-width="10"/>
${[0, 60, 120, 180, 240, 300].map((r) => `<ellipse cy="-74" rx="30" ry="56" fill="${r % 120 ? "#0f6f70" : "#1e3f8a"}" transform="rotate(${r})"/>`).join("")}
<circle r="26" fill="#c93a26"/></g></svg>`;

const browser = await chromium.launch();
for (const [file, size, plate] of [["public/icon-192.png", 192, 1.05], ["public/icon-512.png", 512, 1.05], ["public/icon-maskable-512.png", 512, 0.82], ["src/app/apple-icon.png", 180, 0.98], ["src/app/icon.png", 64, 1.15]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg(size, plate)}`);
  await page.screenshot({ path: file });
  await page.close();
}
await browser.close();
