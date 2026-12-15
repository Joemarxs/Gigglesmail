#!/usr/bin/env node
/**
 * Media helper.
 *   pnpm assets:upload            copy every media file in public/ to R2 (only what is new or changed)
 *   pnpm assets:upload --dry      show what would be uploaded
 *   pnpm assets:upload pack/my-card   only that folder
 *   pnpm assets:check             make sure every '/folder/file.ext' used in the code exists in public/
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { loadEnv, root } from './env.mjs';

const publicDir = join(root, 'public');
const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.avif': 'image/avif',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webm': 'video/webm', '.json': 'application/json', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };

const folders = () => readdirSync(publicDir).filter((n) => statSync(join(publicDir, n)).isDirectory());
function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out); else if (!n.startsWith('.')) out.push(p);
  }
  return out;
}
const keyOf = (file) => relative(publicDir, file).split(sep).join('/');

/** Keeps media-folders.json in step with public/. Cloudflare has no media folders (they are in R2), so it reads this list to know which paths to point at R2. */
function syncFolderList() {
  const file = join(root, 'media-folders.json');
  let listed = [];
  try { listed = JSON.parse(readFileSync(file, 'utf8')); } catch { /* first time */ }
  const all = [...new Set([...listed, ...folders()])].sort();
  if (JSON.stringify(all) !== JSON.stringify(listed)) {
    writeFileSync(file, JSON.stringify(all, null, 2) + '\n');
    console.log('Updated media-folders.json. Commit and push it: Cloudflare uses it to point these folders at R2.');
  }
}

async function upload(args) {
  const dry = args.includes('--dry');
  const only = args.find((a) => !a.startsWith('--'));
  const env = loadEnv();
  const need = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'];
  const missing = need.filter((k) => !env[k]);
  const bucket = env.R2_ASSETS_BUCKET || env.R2_BUCKET_NAME;
  if ((missing.length || !bucket) && !dry) {
    console.error(`Missing ${[...missing, ...(bucket ? [] : ['R2_ASSETS_BUCKET'])].join(', ')}. Put them in backend/.env or frontend/.env (see docs/ASSETS_AND_R2.md).`);
    process.exit(1);
  }
  if (!dry) syncFolderList();
  const files = folders().filter((f) => !only || only.startsWith(f)).flatMap((f) => walk(join(publicDir, f))).filter((f) => !only || keyOf(f).startsWith(only));
  if (!files.length) { console.log('Nothing to upload.'); return; }

  let s3, S3, remote = new Map();
  if (!missing.length && bucket) {
    S3 = await import('@aws-sdk/client-s3');
    s3 = new S3.S3Client({ region: 'auto', endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`, credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY } });
    let token;
    do {
      const r = await s3.send(new S3.ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }));
      for (const o of r.Contents || []) remote.set(o.Key, { size: o.Size, etag: (o.ETag || '').replace(/"/g, '') });
      token = r.IsTruncated ? r.NextContinuationToken : undefined;
    } while (token);
  }

  let sent = 0, same = 0, bytes = 0;
  for (const file of files) {
    const key = keyOf(file), body = readFileSync(file);
    const r = remote.get(key);
    const md5 = createHash('md5').update(body).digest('hex');
    if (r && r.size === body.length && (r.etag === md5 || r.etag.includes('-'))) { same++; continue; }
    sent++; bytes += body.length;
    console.log(`${dry ? 'would upload' : 'uploading'}  ${key}  (${(body.length / 1024).toFixed(0)} KB)`);
    if (!dry) await s3.send(new S3.PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: MIME[extname(file).toLowerCase()] || 'application/octet-stream', CacheControl: 'public, max-age=86400' }));
  }
  console.log(`\n${dry ? 'Would upload' : 'Uploaded'} ${sent} file${sent === 1 ? '' : 's'} (${(bytes / 1048576).toFixed(1)} MB). ${same} already up to date.`);
  if (!env.VITE_ASSET_BASE) console.log('Reminder: set VITE_ASSET_BASE on your frontend host to the public address of this bucket, then redeploy.');
}

function check() {
  if (process.env.CF_PAGES === '1' || process.env.SKIP_MEDIA_CHECK === '1') { console.log('Media files are served from R2 on this build, so they are not checked here.'); return; }
  const dirs = folders();
  const re = new RegExp(`["'\`(]/((?:${dirs.join('|')})/[^"'\`)\\s$]+\\.(?:webp|png|jpe?g|gif|svg|avif|mp3|ogg|wav|m4a|mp4|webm|glb))`, 'g');
  const bad = new Map();
  const scan = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) { scan(p); continue; }
      if (!/\.(tsx?|css|json|html)$/.test(n)) continue;
      for (const m of readFileSync(p, 'utf8').matchAll(re)) if (!existsSync(join(publicDir, m[1]))) bad.set(`${m[1]}  (used in ${relative(root, p)})`, 1);
    }
  };
  scan(join(root, 'src'));
  if (existsSync(join(root, 'index.html'))) { /* root html only references favicon */ }
  if (bad.size) { console.error('These files are used but not found in public/:\n' + [...bad.keys()].map((b) => '  ' + b).join('\n')); process.exit(1); }
  console.log('Every media path used in the code exists in public/.');
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'upload') await upload(rest);
else if (cmd === 'check') check();
else { console.log('Use: assets.mjs upload [--dry] [folder] | check'); process.exit(1); }
