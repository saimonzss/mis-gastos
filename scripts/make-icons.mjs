// Renders the app icons (a white "$" on blue) to PNG with Playwright. Usage: node scripts/make-icons.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const glyph = (scale) => `<text x="256" y="256" dy="0.35em" text-anchor="middle" font-family="Roboto, Arial, sans-serif"
  font-weight="500" font-size="${300 * scale}" fill="#FFFFFF">$</text>`;
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="#1D5FB8"/>${glyph(1)}</svg>`;
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#1D5FB8"/>${glyph(0.8)}</svg>`;

const browser = await chromium.launch();
for (const [file, size, svg] of [['icon-192.png', 192, rounded], ['icon-512.png', 512, rounded], ['maskable-512.png', 512, maskable]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body>`);
  await page.screenshot({ path: `icons/${file}`, omitBackground: true });
  await page.close();
}
await browser.close();
