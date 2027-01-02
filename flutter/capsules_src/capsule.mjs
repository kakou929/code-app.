// node capsule.mjs plans.json <dossier> [apercu]
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const [,, plansF, out, mode] = process.argv;
const plans = JSON.parse(fs.readFileSync(plansF, 'utf8'));
const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--allow-file-access-from-files'], headless: true });
const pg = await b.newPage();
await pg.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
await pg.goto('file:///home/user/work/capsules/scene.html', { waitUntil: 'load' });
await pg.evaluate(() => document.fonts.ready);
const fps = 15;
for (const plan of plans) {
  if (mode === 'apercu') {
    let i = 0;
    for (const sc of plan.timeline) {
      const t = sc.debut + (sc.fin - sc.debut) * 0.7;
      await pg.evaluate((pl, t) => window.render(pl, t), plan, t);
      await pg.screenshot({ path: `${out}/${plan.id}-${String(i++).padStart(2, '0')}.png` });
    }
    continue;
  }
  const dir = `${out}/${plan.id}`; fs.mkdirSync(dir, { recursive: true });
  const n = Math.ceil(plan.duree * fps);
  for (let f = 0; f < n; f++) {
    await pg.evaluate((pl, t) => window.render(pl, t), plan, f / fps);
    await pg.screenshot({ path: `${dir}/${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 88 });
  }
  console.log(plan.id, n);
}
await b.close();
