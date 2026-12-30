// Reads plan.json, checks it, and makes short copies of the files for the editor. The originals are never changed.
import fs from 'fs'; import path from 'path'; import {spawnSync} from 'child_process';
const VID = /\.(mp4|mov|m4v|mkv|webm|avi)$/i, PIC = /\.(png|jpe?g|webp)$/i, AUD = /\.(mp3|wav|m4a|aac|ogg|flac)$/i;
const ff = (args, what) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], {encoding: 'utf8'}); if (r.status) throw new Error(`FFmpeg could not read ${what}: ${String(r.stderr).trim().slice(0, 300)}`); };
export const seconds = (f) => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], {encoding: 'utf8'}).stdout) || 0;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const titleSvg = (big, small, color) => { const size = Math.min(190, Math.round(2500 / Math.max(1, big.length))), t = (y, s, fill, w, txt) => `<text x="960" y="${y}" font-size="${s}" fill="${fill}" stroke="#0a1020" stroke-width="${w}" paint-order="stroke" stroke-linejoin="round">${esc(txt)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080"><g font-family="Segoe UI Black, Arial Black, Arial" font-weight="900" text-anchor="middle">${t(840, size, color, Math.round(size * 0.18), big)}${small ? t(950, Math.min(62, Math.round(2600 / small.length)), '#fff', 16, small) : ''}</g></svg>`; };
const SPOT = {'top-left': [80, 80], 'top-right': [1920 - 80, 80], 'bottom-left': [80, 1080 - 80], 'bottom-right': [1920 - 80, 1080 - 80], center: [960, 540]};

export const check = (dir) => {
  const errors = [], bad = (m) => errors.push('- ' + m); let p;
  try { p = JSON.parse(fs.readFileSync(path.join(dir, 'plan.json'), 'utf8')); } catch (e) { return {errors: ['- plan.json is missing or broken: ' + e.message]}; }
  const find = (f, w) => { if (typeof f !== 'string' || !f || !fs.existsSync(path.join(dir, f))) { bad(`${w}: file not found: ${f}`); return false; } return true; };
  if (!Array.isArray(p.clips) || p.clips.length < 1 || p.clips.length > 10) return {errors: ['- "clips" needs 1 to 10 items']};
  let total = 0;
  p.clips.forEach((c, i) => { const w = `clip ${i + 1}`; if (!find(c.file, w)) return; if (!VID.test(c.file) && !PIC.test(c.file)) return bad(`${w}: use a video or a photo`);
    const s = Number(c.seconds), from = Number(c.from ?? 0); if (!(s >= 1.5 && s <= 15)) return bad(`${w}: "seconds" must be from 1.5 to 15`); if (!(from >= 0)) return bad(`${w}: "from" must be 0 or more`);
    if (VID.test(c.file)) { const len = seconds(path.join(dir, c.file)); if (from + s > len + 0.05) bad(`${w}: ${c.file} is ${len.toFixed(1)} s long, but the plan needs ${(from + s).toFixed(1)} s`); } total += s; });
  if (total > 60) bad(`the video is ${total.toFixed(1)} s, the limit is 60 s`);
  const used = new Set(); (p.pictures ?? []).forEach((c, i) => { const w = `picture ${i + 1}`; if (!(Number.isInteger(c.clip) && c.clip >= 1 && c.clip <= p.clips.length)) return bad(`${w}: "clip" must be a clip number`); if (used.has(c.clip)) return bad(`${w}: clip ${c.clip} already has a picture`); used.add(c.clip);
    if (c.title) return; if (find(c.file, w) && !PIC.test(c.file) && !/\.svg$/i.test(c.file)) bad(`${w}: use png, jpg, webp or svg`); if (c.place && !SPOT[c.place]) bad(`${w}: "place" must be one of ${Object.keys(SPOT).join(', ')}`); });
  if (p.music && find(p.music, 'music') && !AUD.test(p.music)) bad('music: use mp3, wav, m4a, aac, ogg or flac');
  return {errors, plan: p, total};
};
export const prepare = (dir, out, {plan, total}) => {
  fs.mkdirSync(out, {recursive: true});
  const safe = (f) => path.parse(f).name.toLowerCase().replace(/^\d+[-_ ]*/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 12).replace(/-+$/, '') || 'clip';
  const fit = 'split[a][b];[a]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,boxblur=40:2,eq=brightness=-0.12[c];[b]scale=1920:1080:force_original_aspect_ratio=decrease[d];[c][d]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=30,format=yuv420p', enc = ['-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-g', '15', '-movflags', '+faststart'];
  const clips = plan.clips.map((c, i) => { const src = path.join(dir, c.file), name = `${i + 1}-${safe(c.file)}.mp4`, want = Number(c.seconds), from = Number(c.from ?? 0), photo = PIC.test(c.file);
    const left = photo ? 99 : seconds(src) - from, len = left - want > 0.4 ? want + Math.min(1.5, left - want) : Math.min(left, want); // a little spare, so there is something to trim
    ff([...(photo ? ['-loop', '1', '-framerate', '30'] : ['-ss', String(from)]), '-i', src, '-t', len.toFixed(3), '-vf', fit, ...enc, path.join(out, name)], c.file); return {name, want, trim: len - want > 0.3}; });
  const pictures = (plan.pictures ?? []).slice().sort((a, b) => a.clip - b.clip).map((c, i) => { let name;
    if (c.title) { name = `title-${i + 1}.svg`; fs.writeFileSync(path.join(out, name), titleSvg(String(c.title), c.small ? String(c.small) : '', /^#[0-9a-f]{3,8}$/i.test(c.color ?? '') ? c.color : '#ffc83d')); }
    else if (/\.svg$/i.test(c.file)) { name = `${safe(c.file)}-${i + 1}.svg`; fs.copyFileSync(path.join(dir, c.file), path.join(out, name)); }
    else { name = `${safe(c.file)}-${i + 1}.png`; const [x, y] = SPOT[c.place ?? 'top-right'], X = x === 960 ? '(ow-iw)/2' : x < 960 ? x : `${x}-iw`, Y = y === 540 ? '(oh-ih)/2' : y < 540 ? y : `${y}-ih`; ff(['-i', path.join(dir, c.file), '-vf', `scale=520:420:force_original_aspect_ratio=decrease,format=rgba,pad=1920:1080:${X}:${Y}:color=black@0`, '-frames:v', '1', path.join(out, name)], c.file); }
    return {name, clip: c.clip - 1}; });
  let music = null; if (plan.music) { music = 'music.wav'; ff(['-stream_loop', '-1', '-i', path.join(dir, plan.music), '-t', total.toFixed(3), '-vn', '-af', `afade=t=out:st=${Math.max(0, total - 1.2).toFixed(2)}:d=1.2`, '-ar', '48000', '-ac', '2', path.join(out, music)], plan.music); }
  return {clips, pictures, music, total};
};
