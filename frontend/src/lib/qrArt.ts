import qrcode from 'qrcode-generator';

/** The two looks a card's QR code can have. */
export type QrShape = 'heart' | 'square';

export interface QrLook { shape: QrShape; ink: string; paper: string }

const RED = '#C8102E';

/* ---------------------------------------------------------------- shared helpers */

function matrixOf(url: string, level: 'Q' | 'H') {
  const qr = qrcode(0, level);
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const rows: boolean[][] = [];
  for (let r = 0; r < n; r++) { rows.push([]); for (let c = 0; c < n; c++) rows[r].push(qr.isDark(r, c)); }
  return rows;
}

/** The same card always gets the same decoration. */
function seeded(text: string) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** A finder (the three big corner squares), drawn as soft rounded squares with a red heart-beat in the middle. */
function finder(g: CanvasRenderingContext2D, x: number, y: number, cell: number, ink: string) {
  g.fillStyle = ink;
  roundRect(g, x, y, 7 * cell, 7 * cell, 2 * cell); g.fill();
  g.save(); g.globalCompositeOperation = 'destination-out';
  roundRect(g, x + cell, y + cell, 5 * cell, 5 * cell, 1.3 * cell); g.fill(); g.restore();
  g.fillStyle = RED;
  roundRect(g, x + 2 * cell, y + 2 * cell, 3 * cell, 3 * cell, 1.1 * cell); g.fill();
}

const isFinderArea = (r: number, c: number, n: number) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);

/** Draws the code's dark modules as soft dots, finders excluded. */
function dots(g: CanvasRenderingContext2D, rows: boolean[][], ox: number, oy: number, cell: number, ink: string, skip: (r: number, c: number) => boolean) {
  g.fillStyle = ink;
  const pad = cell * 0.04, rad = cell * 0.32;
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) {
    if (!rows[r][c] || skip(r, c)) continue;
    roundRect(g, ox + c * cell + pad, oy + r * cell + pad, cell - 2 * pad, cell - 2 * pad, rad); g.fill();
  }
}

/* ---------------------------------------------------------------- heart */

/** Is this point (0 to 1 across the heart's box, 0 at the top) inside the heart? */
function insideHeart(u: number, v: number) {
  const x = (u - 0.5) * 2 * 1.15, y = (1 - v) * 2.3 - 1.05;
  return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0;
}

/** A heart of dots with the real, scannable code in the middle and the same-colour pattern filling the rest. */
function heartLayout(url: string) {
  const code = matrixOf(url, 'Q'), n = code.length, gap = 2;
  for (let G = n + 4; G < 220; G++) {
    const ox = Math.floor((G - n) / 2);
    for (let oy = 0; oy <= G - n; oy++) {
      const probes: [number, number][] = [[oy - gap, ox - gap], [oy - gap, ox + n + gap - 1], [oy + n + gap - 1, ox - gap], [oy + n + gap - 1, ox + n + gap - 1], [oy - gap, ox + (n >> 1)], [oy + n + gap - 1, ox + (n >> 1)]];
      if (!probes.every(([r, c]) => insideHeart((c + 0.5) / G, (r + 0.5) / G))) continue;
      const rand = seeded(url);
      const grid: boolean[][] = [];
      for (let r = 0; r < G; r++) {
        grid.push([]);
        for (let c = 0; c < G; c++) {
          let on = false;
          if (insideHeart((c + 0.5) / G, (r + 0.5) / G)) {
            const inCode = r >= oy && r < oy + n && c >= ox && c < ox + n;
            const near = r >= oy - gap && r < oy + n + gap && c >= ox - gap && c < ox + n + gap;
            if (inCode) on = code[r - oy][c - ox]; else if (!near) on = rand() < 0.5;
          }
          grid[r].push(on);
        }
      }
      return { grid, G, n, ox, oy };
    }
  }
  throw new Error('Could not lay out the heart');
}

function drawHeart(url: string, look: QrLook, size: number): HTMLCanvasElement {
  const { grid, G, n, ox, oy } = heartLayout(url);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d')!;
  g.fillStyle = look.paper; g.fillRect(0, 0, size, size);
  const margin = size * 0.07, cell = (size - 2 * margin) / G;
  const inCodeFinder = (r: number, c: number) => r >= oy && r < oy + n && c >= ox && c < ox + n && isFinderArea(r - oy, c - ox, n);
  // the dots go on their own layer so the finders can punch their hollows out
  const layer = document.createElement('canvas'); layer.width = layer.height = size;
  const lg = layer.getContext('2d')!;
  dots(lg, grid, margin, margin, cell, look.ink, inCodeFinder);
  for (const [fr, fc] of [[0, 0], [0, n - 7], [n - 7, 0]]) finder(lg, margin + (ox + fc) * cell, margin + (oy + fr) * cell, cell, look.ink);
  g.drawImage(layer, 0, 0);
  return cv;
}

/* ---------------------------------------------------------------- square */

const logoSvg = (ink: string, paper: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${paper}"/><rect x="10" y="18" width="44" height="30" rx="4" fill="${paper}" stroke="${ink}" stroke-width="4"/><path d="M12 21 32 36 52 21" fill="none" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/><path d="M32 44c-7-5-9-8-9-11a4.5 4.5 0 0 1 9-1.5 4.5 4.5 0 0 1 9 1.5c0 3-2 6-9 11z" fill="${RED}"/></svg>`)}`;

const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** A neat framed square: ink border, paper inside, the code with the card's seal in the middle. */
async function drawSquare(url: string, look: QrLook, size: number): Promise<HTMLCanvasElement> {
  const code = matrixOf(url, 'H'), n = code.length;
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d')!;
  g.fillStyle = look.ink; roundRect(g, 0, 0, size, size, size * 0.09); g.fill();
  const band = size * 0.035;
  g.fillStyle = look.paper; roundRect(g, band, band, size - 2 * band, size - 2 * band, size * 0.065); g.fill();
  g.strokeStyle = look.ink; g.globalAlpha = 0.35; g.lineWidth = size * 0.004;
  roundRect(g, band * 1.9, band * 1.9, size - 3.8 * band, size - 3.8 * band, size * 0.045); g.stroke(); g.globalAlpha = 1;

  const inner = size - 2 * band * 1.9;
  const cell = (inner * 0.8) / n;   // the code fills 80% of the inner area, which leaves a clear margin all round
  const codeSize = cell * n, ox = (size - codeSize) / 2, oy = (size - codeSize) / 2;
  const hole = Math.ceil(n * 0.22), h0 = Math.floor((n - hole) / 2);
  const inHole = (r: number, c: number) => r >= h0 - 1 && r <= h0 + hole && c >= h0 - 1 && c <= h0 + hole;
  const layer = document.createElement('canvas'); layer.width = layer.height = size;
  const lg = layer.getContext('2d')!;
  dots(lg, code, ox, oy, cell, look.ink, (r, c) => isFinderArea(r, c, n) || inHole(r, c));
  for (const [fr, fc] of [[0, 0], [0, n - 7], [n - 7, 0]]) finder(lg, ox + fc * cell, oy + fr * cell, cell, look.ink);
  g.drawImage(layer, 0, 0);
  const logo = await loadImage(logoSvg(look.ink, look.paper));
  const ls = hole * cell;
  g.drawImage(logo, ox + h0 * cell, oy + h0 * cell, ls, ls);
  return cv;
}

/* ---------------------------------------------------------------- public */

/** The finished QR picture for a card, as a canvas. */
export async function drawQr(url: string, look: QrLook, size: number): Promise<HTMLCanvasElement> {
  return look.shape === 'heart' ? drawHeart(url, look, size) : drawSquare(url, look, size);
}

export const canvasToBlob = (cv: HTMLCanvasElement) =>
  new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('No image'))), 'image/png'));
