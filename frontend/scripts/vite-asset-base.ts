import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Production only. When VITE_ASSET_BASE is set (your R2 public address), every path in the code or CSS that
 * points into a public/ media folder, such as '/pack/my-card/art.webp' or url(/landing/hero.webp), is
 * pointed at R2 instead of your web host. Write plain '/folder/file' paths in your cards and this does the rest.
 */
export function assetBase(base?: string): Plugin {
  const root = process.cwd();
  const publicDir = join(root, 'public');
  // The media folders are not in git (they live in R2), so on Cloudflare they are missing from public/. The list is therefore
  // kept in media-folders.json (updated by `pnpm assets:upload`) and combined with whatever folders exist on this machine.
  const listFile = join(root, 'media-folders.json');
  const listed: string[] = existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : [];
  const onDisk = existsSync(publicDir) ? readdirSync(publicDir).filter((n) => statSync(join(publicDir, n)).isDirectory()) : [];
  const folders = [...new Set([...listed, ...onDisk])];
  const clean = (base || '').replace(/\/+$/, '');

  return {
    name: 'dearly-asset-base',
    apply: 'build',
    enforce: 'pre',
    buildStart() {
      // A media folder named like a page address would break links such as /designs/gold. Fail loudly instead.
      const app = join(root, 'src', 'App.tsx');
      if (!existsSync(app)) return;
      const routes = new Set([...readFileSync(app, 'utf8').matchAll(/path="\/([a-z0-9_-]+)/g)].map((m) => m[1]));
      const clash = folders.filter((f) => routes.has(f));
      if (clash.length) this.error(`public/${clash[0]} has the same name as the page /${clash[0]}, so links like /${clash[0]}/gold would be sent to R2. If nothing in src uses the folder, delete it from git (git rm -r --cached frontend/public/${clash[0]}). If a card uses it, rename the folder (for example public/${clash[0]}-art) and change those paths in src.`);
    },
    transform(code, id) {
      if (!clean || !folders.length || id.includes('node_modules') || !/\.(tsx?|css|html|json)$/.test(id.split('?')[0])) return null;
      const dirs = folders.join('|');
      const out = code
        .replace(new RegExp(`(["'\`])/(${dirs})/`, 'g'), `$1${clean}/$2/`)
        .replace(new RegExp(`url\\(\\s*(["']?)/(${dirs})/`, 'g'), `url($1${clean}/$2/`);
      return out === code ? null : { code: out, map: null };
    },
    transformIndexHtml(html) {
      if (!clean || !folders.length) return html;
      return html.replace(new RegExp(`(["'])/(${folders.join('|')})/`, 'g'), `$1${clean}/$2/`);
    },
  };
}
