#!/usr/bin/env node
/**
 * Transcribe guide images (一图流) from Skland posts with agy (multimodal). Output raw/community/transcripts/<postId>_<n>.md
 * Transcripts are AI OCR: shown as grade D and labelled "AI 转录，可能有误"; numbers are later cross-checked against the database.
 * usage: node scripts/research/agy_transcribe.mjs [maxPosts=40] [model=gemini-3.8-flash-medium]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const OUT = path.join(ROOT, 'raw', 'community', 'transcripts');
const WORK = '/tmp/agy_transcribe_' + (process.argv[4] || '0/1').replace('/', '_');
const MAX = Number(process.argv[2] || 40);
const MODEL = process.argv[3] || 'gemini-3.8-flash-medium';
const [SHARD, NSHARD] = (process.argv[4] || '0/1').split('/').map(Number);
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(WORK, { recursive: true });
const posts = JSON.parse(fs.readFileSync(path.join(ROOT, 'raw', 'community', 'skland_posts.json'), 'utf8')).posts;
const GUIDE = /一图流|攻略|阵容|流派|运营|教学|思路|叠层|速查|推荐|心得|分队|盟约/;
const score = (p) => { const s = p.stats || {}; return Number(s.liked || 0) + 3 * Number(s.collected || 0); };
const cand = posts.filter((p) => p.images?.length && GUIDE.test((p.title || '') + (p.text || '').slice(0, 200))).sort((a, b) => score(b) - score(a)).slice(0, MAX);
const PROMPT = '只读取当前目录下的图片文件 IMG（用 read_file），不要联网，不要使用图片以外的知识。把图片中的文字逐字转录（保持原有分区、表格结构，用 markdown）；看不清的字用 □ 代替；如果图片里没有攻略文字（例如只是游戏截图/战绩），只输出一行：NO_GUIDE_TEXT。不要加任何解释。';
let done = 0;
for (const [pi, p] of cand.entries()) {
  if (pi % NSHARD !== SHARD) continue;
  for (const [n, url] of p.images.slice(0, 3).entries()) {
    const out = path.join(OUT, `${p.id}_${n}.md`);
    if (fs.existsSync(out)) continue;
    try {
      let buf = null;
      for (let k = 0; k < 4 && !buf; k++) {
        try {
          const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.skland.com/' }, signal: AbortSignal.timeout(45000) });
          if (r.ok) buf = Buffer.from(await r.arrayBuffer());
        } catch { /* retry */ }
        if (!buf) await new Promise((x) => setTimeout(x, 3000 * (k + 1)));
      }
      if (!buf) { console.log('fail', p.id, n, 'image download failed after retries'); continue; }
      const meta = await sharp(buf).metadata();
      const file = path.join(WORK, 'img.png');
      await sharp(buf).resize({ width: Math.min(meta.width || 1600, 1600), withoutEnlargement: true }).png().toFile(file);
      const text = execFileSync('agy', ['-p', PROMPT.replace('IMG', 'img.png'), '--model', MODEL, '--output-format', 'text', '--dangerously-skip-permissions'], { cwd: WORK, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 24 });
      fs.writeFileSync(out, `<!-- post=${p.id} image=${n} url=${url} model=${MODEL} -->\n` + text.trim() + '\n');
      done++;
      console.log(p.id, n, text.trim().slice(0, 60).replace(/\n/g, ' '));
    } catch (e) { console.log('fail', p.id, n, String(e).slice(0, 160)); if (/quota|RESOURCE_EXHAUSTED/.test(String(e))) process.exit(2); }
  }
}
console.log('transcribed', done, 'images from', cand.length, 'candidate posts');