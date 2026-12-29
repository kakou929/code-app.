// Captures des fiches : 430x932 à l'échelle 3 = 1290x2796 (iPhone 6,7 pouces).
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const out = process.argv[2];
const steps = JSON.parse(process.argv[3] || '[]');
const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'], headless: true });
const pg = await b.newPage();
await pg.setViewport({ width: 430, height: 932, deviceScaleFactor: 3 });
await pg.goto('http://127.0.0.1:8799/', { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 9000));
for (const s of steps) {
  if (s.tap) await pg.mouse.click(s.tap[0], s.tap[1]);
  if (s.wheel) { await pg.mouse.move(215, 500); await pg.mouse.wheel({ deltaY: s.wheel }); }
  await new Promise((r) => setTimeout(r, s.wait ?? 1200));
  if (s.shot) await pg.screenshot({ path: `${out}/${s.shot}.png` });
}
await b.close();
