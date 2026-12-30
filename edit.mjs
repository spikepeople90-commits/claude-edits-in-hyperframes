// Watch HyperFrames edit your video. Run: npm start (my-files/plan.json) or npm run demo (the sample trailer)
// It opens its own Chrome window and uses its own mouse, so your mouse stays free.
import fs from 'fs'; import path from 'path'; import {spawn, spawnSync} from 'child_process'; import {createRequire} from 'module'; import {fileURLToPath} from 'url';
import puppeteer from 'puppeteer-core'; import {check, prepare} from './prepare.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, process.argv.includes('--demo') ? 'demo' : 'my-files');
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3), HIDDEN = process.argv.includes('--test');
const SPEED = Math.min(3, Math.max(0.3, Number(arg('speed') ?? 1) || 1)), PORT = arg('port') ?? '3066';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
if (spawnSync('ffmpeg', ['-version']).error) { console.log('FFmpeg is missing. Install it first, then run npm start again.'); process.exit(1); }
const found = check(SRC);
if (found.errors.length) { console.log('The plan needs a fix:\n' + found.errors.join('\n')); process.exit(1); }
if (process.argv.includes('--check')) { console.log(`The plan is good: ${found.plan.clips.length} clips, ${found.total.toFixed(1)} seconds.`); process.exit(0); }
// every run makes a new project in the videos folder, so nothing is overwritten
let num = 1; while (fs.existsSync(path.join(HERE, 'videos', `video-${num}`))) num++;
const DIR = path.join(HERE, 'videos', `video-${num}`), FILE = path.join(DIR, 'index.html'); fs.mkdirSync(DIR, {recursive: true});
console.log('Preparing your files...');
let job; try { job = prepare(SRC, path.join(DIR, 'assets'), found); } catch (e) { console.log(e.message); process.exit(1); }
for (const f of ['hyperframes.json', 'package.json']) fs.copyFileSync(path.join(HERE, 'template', f), path.join(DIR, f));
fs.writeFileSync(path.join(DIR, 'meta.json'), JSON.stringify({id: `video-${num}`, name: `video-${num}`, createdAt: new Date().toISOString()}));
fs.writeFileSync(FILE, fs.readFileSync(path.join(HERE, 'template', 'start.html'), 'utf8').replaceAll('data-duration="12"', `data-duration="${+found.total.toFixed(2)}"`));
const pkg = createRequire(import.meta.url).resolve('hyperframes/package.json'), bin = JSON.parse(fs.readFileSync(pkg, 'utf8')).bin;
const server = spawn(process.execPath, [path.join(path.dirname(pkg), typeof bin === 'string' ? bin : bin.hyperframes), 'preview', DIR, `--port=${PORT}`, '--foreground', '--no-open']);
let browser, page, ads, closing = false;
const quit = async (code) => { if (closing) return; closing = true; clearInterval(ads); await browser?.close().catch(() => {}); server.kill(); process.exit(code); };
process.on('SIGINT', () => quit(0));
console.log('Starting HyperFrames...');
const url = await new Promise((ok, no) => { let s = ''; const d = (x) => { s += x; const m = s.match(/Studio\s+(http:\S+)/); if (m) ok(m[1]); }; server.stdout.on('data', d); server.stderr.on('data', d); setTimeout(() => no(new Error(s)), 60000).unref(); }).catch((e) => { console.log('HyperFrames did not start:\n' + e.message.slice(-600)); return null; });
if (!url) await quit(1);
const chrome = arg('chrome') ? {executablePath: arg('chrome')} : {channel: 'chrome'};
const launch = (args, o = {}) => puppeteer.launch({...chrome, headless: HIDDEN, defaultViewport: null, ignoreDefaultArgs: ['--enable-automation'], args: ['--no-first-run', '--no-default-browser-check', '--lang=en-US', '--disable-features=Translate,CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', ...args], ...o});
try {
  if (HIDDEN) { const [w, h] = (arg('size') ?? '1536x864').split('x').map(Number); browser = await launch(['--mute-audio', '--app=' + url], {defaultViewport: {width: w, height: h}}); }
  else { // the page is scaled so the editor has the same room on every screen
    const b = await launch([]), p = (await b.pages())[0], [w, h] = await p.evaluate(() => [screen.width * devicePixelRatio, screen.height * devicePixelRatio]); await b.close();
    browser = await launch([`--force-device-scale-factor=${Math.min(w / 1536, h / 864).toFixed(3)}`, ...(arg('window') ? arg('window').split('+') : ['--start-fullscreen']), '--app=' + url]);
  }
} catch (e) { console.log('Google Chrome did not open. Install Chrome, or pass --chrome=PATH.\n' + e.message.slice(0, 300)); await quit(1); }
browser.on('disconnected', () => quit(0));
for (let k = 0; k < 40 && !(page = (await browser.pages()).find((p) => p.url().startsWith('http'))); k++) await wait(250);
await page.bringToFront(); await wait(5000);
const [W, H] = await page.evaluate(() => [innerWidth, innerHeight]);
// a drawn arrow that shows where this script's mouse is
await page.evaluate(() => { const c = document.createElement('div'); c.id = 'edit-cursor'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(700px,500px)'; c.innerHTML = '<svg width="22" height="30" viewBox="0 0 22 30"><path d="M2 1 L2 23 L7.5 18 L11.5 28 L15.5 26.3 L11.5 16.7 L19 16.7 Z" fill="#fff" stroke="#111" stroke-width="1.8" stroke-linejoin="round"/></svg>'; document.documentElement.append(c); for (const e of ['pointermove', 'mousemove', 'dragover', 'drag']) addEventListener(e, (v) => { if (v.clientX || v.clientY) c.style.transform = `translate(${v.clientX - 2}px,${v.clientY - 1}px)`; }, true); });
let mx = 700, my = 500;
const M = {
  move: async (x, y, ms = 450) => { const a = mx, b = my, t0 = Date.now(), T = ms / SPEED, bend = Math.min(40, (Math.abs(x - a) + Math.abs(y - b)) * 0.05); for (;;) { const t = Math.min(1, (Date.now() - t0) / T), k = t * t * (3 - 2 * t); mx = a + (x - a) * k; my = b + (y - b) * k - Math.sin(Math.PI * k) * bend; await page.mouse.move(mx, my); if (t >= 1) return; await wait(12); } },
  down: () => page.mouse.down(), up: () => page.mouse.up(),
};
const click = async (x, y) => { await M.move(x, y); await wait(90); await M.down(); await wait(40); await M.up(); await wait(150); };
const drag = async (a, b, ms = 700) => { await M.move(...a); await wait(60); await M.down(); await wait(60); await M.move(a[0] + 10, a[1] - 6, 120); await M.move(...b, ms); for (const d of [2, -1, 0]) { await wait(60); await M.move(b[0] + d, b[1], 40); } await wait(90); await M.up(); await wait(350); };
const btn = (label) => page.evaluate((l) => { const e = [...document.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') || x.innerText || '').trim() === l && x.offsetWidth); e?.click(); }, label);
const at = (t, y0 = 0, y1 = 9999) => page.evaluate((t, y0, y1) => { const e = [...document.querySelectorAll('button,span,div,p')].filter((x) => { const b = x.getBoundingClientRect(); return b.width && x.children.length === 0 && x.textContent.trim().toLowerCase() === t.toLowerCase() && b.y >= y0 && b.y < y1; })[0]; if (!e) return null; const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, t, y0, y1);
let tlY = H * 0.7;
const scale = () => page.evaluate((y0) => { const L = [...document.querySelectorAll('span,div')].filter((x) => x.children.length === 0 && /^\d\d:\d\d$/.test(x.textContent.trim()) && x.getBoundingClientRect().y > y0 && x.offsetWidth).map((x) => { const b = x.getBoundingClientRect(), [m, s] = x.textContent.trim().split(':'); return {x: b.x, y: b.y, t: m * 60 + +s}; }).sort((a, b) => a.t - b.t); const p = (L[1].x - L[0].x) / (L[1].t - L[0].t); return {p, x0: L[0].x, y: L[0].y}; }, tlY + 30).then((r) => ({...r, x: (t) => r.x0 - 3 + t * r.p}));
const clips = () => [...fs.readFileSync(FILE, 'utf8').matchAll(/<(?:video|img|audio)[^>]*>/g)].map(([s]) => ({id: s.match(/ id="([^"]+)"/)?.[1], src: s.match(/assets\/([^"?]+)/)?.[1], start: +s.match(/data-start="([^"]+)"/)?.[1], dur: +s.match(/data-duration="([^"]+)"/)?.[1], track: +s.match(/data-track-index="([^"]+)"/)?.[1]}));
const rec = arg('record') ? await page.screencast({path: arg('record')}) : null; // optional: save what the window shows
const step = (name) => console.log('  ' + name + (HIDDEN ? '  ' + clips().map((c) => `${c.id}[${c.start}+${c.dur} t${c.track}]`).join(' ') : ''));
try {
  await btn('Switch to dark theme'); ads = setInterval(() => btn('Close').catch(() => {}), 250); await wait(700);
  await page.mouse.click(...(await at('Assets', 0, 120))); await wait(900);
  tlY = (await at('Timeline'))[1];
  if (Math.abs(tlY - 605) > 8) { await page.mouse.move(W / 2, tlY - 25); await page.mouse.down(); await page.mouse.move(W / 2, tlY - 10, {steps: 4}); await page.mouse.move(W / 2, 580, {steps: 10}); await page.mouse.up(); await wait(600); tlY = (await at('Timeline'))[1]; }
  const get = (src) => { const c = clips().filter((c) => c.src === src).at(-1); if (!c) throw new Error('not on the timeline: ' + src); return c; };
  const end = (c) => c.start + c.dur;
  const poll = (f) => async (c) => { let v = null; for (let k = 0; k < 150 && v == null; k++) { v = await f(c); if (v == null) await wait(100); } if (v == null) throw new Error('clip not visible ' + c.id); return v; };
  const laneY = poll((c) => page.evaluate((id, y0) => { const e = [...document.querySelectorAll('span,div')].filter((x) => x.children.length === 0 && x.offsetWidth && x.getBoundingClientRect().y > y0 && x.textContent.trim().toLowerCase().replace(/\W/g, '') === id.toLowerCase().replace(/\W/g, ''))[0]; const b = e?.getBoundingClientRect(); return b ? b.y + b.height / 2 + 16 : null; }, c.id, tlY + 45));
  const tab = async (name) => { const p = await page.evaluate((n) => { const e = [...document.querySelectorAll('button')].find((x) => x.offsetWidth && new RegExp('^' + n + '\\s*\\d+$').test(x.innerText.replace(/\s+/g, ' ').trim())); const b = e?.getBoundingClientRect(); return b ? [b.x + b.width / 2, b.y + b.height / 2] : null; }, name); if (!p) throw new Error('no filter ' + name); await click(...p); await wait(200); };
  const until = async (ok, ms = 6000) => { for (let k = 0; k < ms / 150; k++) { if (ok()) return true; await wait(150); } return false; };
  const show = (t) => page.evaluate((t) => { [...document.querySelectorAll('button,span,div,p')].find((x) => x.children.length === 0 && x.textContent.trim().toLowerCase() === t.toLowerCase())?.scrollIntoView({block: 'nearest'}); }, t).then(() => wait(150));
  const put = async (file, t, y) => { const src = file === 'music' ? 'music.wav' : file;
    for (let k = 0; k < 3; k++) { await show(file); const a = await at(file, 0, tlY - 10); if (!a) throw new Error('no asset ' + file); const s = await scale(), yy = typeof y === 'function' ? await y() : y; await drag(a, [Math.min(Math.max(s.x(t), 60), W - 60), yy]); if (await until(() => clips().some((c) => c.src === src))) return get(src); }
    throw new Error('drop failed ' + file); };
  const below = async (c) => (await laneY(c)) + 44;
  console.log('Editing. Your own mouse stays free.');
  await tab('Video');
  const left = poll((c) => page.evaluate((id, y0) => { const k = (t) => t.toLowerCase().replace(/\W/g, ''); const e = [...document.querySelectorAll('span,div')].filter((x) => x.children.length === 0 && x.offsetWidth && x.getBoundingClientRect().y > y0 && x.getBoundingClientRect().x > 78 && k(x.textContent) === k(id))[0]; return e ? e.getBoundingClientRect().x - 3.5 : null; }, c.id, tlY + 45));
  const trim = async (src, to) => { await wait(250); for (let k = 0; k < 3; k++) { const c = get(src), s = await scale(), x = await left(c), y = await laneY(c); await drag([x + c.dur * s.p - 5, y], [x + to * s.p - 2, y]); if (await until(() => get(src).dur < c.dur - 0.05)) break; console.log('retry trim'); } await step('trim ' + src); };
  const snap = async (src, prev) => { await wait(350); for (let k = 0; k < 3; k++) { const c = get(src), s = await scale(), x = await left(c), y = await laneY(c), g = Math.min(90, c.dur * s.p * 0.5), to = end(get(prev)); await drag([x + g, y], [s.x(to) + g + 4, y]); if (await until(() => Math.abs(get(src).start - to) < Math.max(0.06, 1.5 / s.p))) break; console.log('retry snap', get(src).start, to); } await step('snap ' + src); };
  const scrub = async (a, b, ms) => { const s = await scale(); await M.move(s.x(a), s.y + 6); await M.down(); await M.move(s.x(b), s.y + 6, ms); await wait(80); await M.up(); await wait(200); };
  let prev = null, lane = tlY + 138;
  for (const c of job.clips) {
    await put(c.name, prev ? end(get(prev)) + 0.9 : 0, lane);
    if (prev) await snap(c.name, prev); else { await wait(700); lane = await laneY(get(c.name)); step('clip 1 on the timeline'); }
    if (c.trim) await trim(c.name, c.want); prev = c.name;
  }
  const last = () => end(get(prev));
  await scrub(0.3, last() * 0.35, 1200);
  const free = async () => { const p = await at('Drop media here', tlY + 45); return Math.min(p ? p[1] + 30 : H * 0.945, H - 30); };
  const slide = async (src, to) => { for (let k = 0; k < 3; k++) { const c = get(src), s = await scale(), x = await left(c), y = await laneY(c), g = Math.min(90, c.dur * s.p * 0.5); await drag([x + g, y], [s.x(to) + g, y]); if (await until(() => Math.abs(get(src).start - to) < 0.3)) break; console.log('retry slide', get(src).start); } step('slide ' + src); };
  if (job.pictures.length) await tab('Images');
  for (const [i, c] of job.pictures.entries()) {
    const under = get(job.clips[c.clip].name), first = job.pictures[0].name;
    await put(c.name, i ? under.start + 0.02 : 0.4, i ? () => laneY(get(first)) : free); step(c.name + ' on the timeline');
    const spot = under.start + (c.clip === job.clips.length - 1 ? Math.max(0, under.dur - get(c.name).dur) : 0); // on the last clip it stays until the end
    if (Math.abs(get(c.name).start - spot) > 0.3) await slide(c.name, spot + 0.02);
    if (get(c.name).dur > under.dur + 0.3) await trim(c.name, under.dur);
  }
  await scrub(last() * 0.65, last() * 0.88, 700);
  if (job.music) { await tab('Audio'); await put('music', 0.4, free); step('music on the timeline'); }
  await scrub(last() * 0.88, 0, 900);
  await click(...(await page.evaluate(() => { const e = [...document.querySelectorAll('[aria-label]')].find((x) => x.offsetWidth && /^Play/.test(x.getAttribute('aria-label')) && x.getBoundingClientRect().x > innerWidth * 0.3), b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }))); await M.move(W * 0.62, H * 0.62, 500);
  step('play'); await wait(last() * 1000 + 700);
  if (rec) await rec.stop();
  console.log(`\nDone. The project is in videos/video-${num}. Keep editing, or press Export.\nPress Ctrl+C here to close.`);
  clearInterval(ads); await page.evaluate(() => document.getElementById('edit-cursor')?.remove());
  if (HIDDEN) { if (arg('shot')) await page.screenshot({path: arg('shot')}); await quit(0); }
} catch (e) { if (!closing) { console.log('Stopped: ' + e.message + '\nRun the same command to try again. Do not click in the editor while it works.'); if (HIDDEN && arg('shot')) await page.screenshot({path: arg('shot')}); await quit(1); } }
