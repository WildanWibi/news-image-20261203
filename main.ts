import { chmodSync, closeSync, fstatSync, mkdirSync, openSync, readSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { deflateSync } from 'node:zlib';

const WIDTH = 1024;
const HEIGHT = 1024;
const MAX_BYTES = 1048576;

type RGB = readonly [number, number, number];

const PALETTE = {
  paper: [247, 243, 233] as RGB,
  cardBg: [253, 251, 246] as RGB,
  leadBg: [255, 253, 249] as RGB,
  ink: [20, 22, 26] as RGB,
  muted: [78, 82, 90] as RGB,
  rule: [195, 186, 170] as RGB,
  darkRule: [35, 38, 44] as RGB,
  navy: [23, 52, 94] as RGB,
  crimson: [148, 28, 36] as RGB,
  teal: [18, 102, 98] as RGB,
  amber: [176, 98, 14] as RGB,
  forest: [34, 102, 56] as RGB,
  indigo: [62, 54, 132] as RGB,
  slate: [68, 84, 102] as RGB,
  white: [255, 255, 255] as RGB,
  softGold: [242, 228, 196] as RGB,
  softBlue: [224, 234, 246] as RGB,
  softRed: [248, 228, 228] as RGB,
};

// 5x7 crisp bitmap font (each string row has 5 chars: '#' = on, '.' = off)
const FONT_5X7: Record<string, readonly string[]> = {
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  A: ['..#..', '.#.#.', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#..##', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  b: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
  c: ['.....', '.....', '.####', '#....', '#....', '#....', '.####'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.####'],
  f: ['..##.', '.#...', '####.', '.#...', '.#...', '.#...', '.#...'],
  g: ['.....', '.....', '.####', '#...#', '.####', '....#', '.###.'],
  h: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'],
  i: ['..#..', '.....', '.##..', '..#..', '..#..', '..#..', '.###.'],
  j: ['...#.', '.....', '..##.', '...#.', '...#.', '#..#.', '.##..'],
  k: ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.'],
  l: ['.re..'.replace('re', '##'), '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#...#', '#...#'],
  n: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#'],
  o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  p: ['.....', '.....', '####.', '#...#', '####.', '#....', '#....'],
  q: ['.....', '.....', '.####', '#...#', '.####', '....#', '....#'],
  r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
  s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.'],
  t: ['.#...', '.#...', '####.', '.#...', '.#...', '.#...', '..##.'],
  u: ['.....', '.....', '#...#', '#...#', '#...#', '#...#', '.####'],
  v: ['.....', '.....', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  w: ['.....', '.....', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  y: ['.....', '.....', '#...#', '#...#', '.####', '....#', '.###.'],
  z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['#...#', '#...#', '#...#', '#####', '....#', '....#', '....#'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '####.', '#...#', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.....', '..#..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '&': ['.##..', '#..#.', '.##..', '.#.#.', '#..#.', '#..#.', '.##.#'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#.##.', '#..##'],
  '°': ['.###.', '#...#', '.###.', '.....', '.....', '.....', '.....'],
  '€': ['..###', '.#...', '####.', '.#...', '####.', '.#...', '..###'],
  '·': ['.....', '.....', '.##..', '.##..', '.....', '.....', '.....'],
};

class Canvas {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;

  constructor(width: number, height: number, bg: RGB) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 3);
    for (let i = 0; i < this.data.length; i += 3) {
      this.data[i] = bg[0];
      this.data[i + 1] = bg[1];
      this.data[i + 2] = bg[2];
    }
  }

  setPixel(x: number, y: number, color: RGB): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    const idx = (iy * this.width + ix) * 3;
    this.data[idx] = color[0];
    this.data[idx + 1] = color[1];
    this.data[idx + 2] = color[2];
  }

  fillRect(x: number, y: number, w: number, h: number, color: RGB): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.floor(x + w));
    const y1 = Math.min(this.height, Math.floor(y + h));
    for (let py = y0; py < y1; py++) {
      let idx = (py * this.width + x0) * 3;
      for (let px = x0; px < x1; px++) {
        this.data[idx] = color[0];
        this.data[idx + 1] = color[1];
        this.data[idx + 2] = color[2];
        idx += 3;
      }
    }
  }

  strokeRect(x: number, y: number, w: number, h: number, thickness: number, color: RGB): void {
    this.fillRect(x, y, w, thickness, color);
    this.fillRect(x, y + h - thickness, w, thickness, color);
    this.fillRect(x, y, thickness, h, color);
    this.fillRect(x + w - thickness, y, thickness, h, color);
  }

  fillCircle(cx: number, cy: number, r: number, color: RGB): void {
    const r2 = r * r;
    const x0 = Math.floor(cx - r);
    const x1 = Math.ceil(cx + r);
    const y0 = Math.floor(cy - r);
    const y1 = Math.ceil(cy + r);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy <= r2) {
          this.setPixel(px, py, color);
        }
      }
    }
  }

  strokeCircle(cx: number, cy: number, r: number, thickness: number, color: RGB): void {
    const outer2 = (r + thickness * 0.5) ** 2;
    const inner2 = Math.max(0, r - thickness * 0.5) ** 2;
    const x0 = Math.floor(cx - r - thickness);
    const x1 = Math.ceil(cx + r + thickness);
    const y0 = Math.floor(cy - r - thickness);
    const y1 = Math.ceil(cy + r + thickness);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const d2 = (px - cx) ** 2 + (py - cy) ** 2;
        if (d2 <= outer2 && d2 >= inner2) {
          this.setPixel(px, py, color);
        }
      }
    }
  }

  drawLine(x0: number, y0: number, x1: number, y1: number, thickness: number, color: RGB): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
    const half = Math.floor(thickness / 2);
    for (let i = 0; i <= steps; i++) {
      const px = Math.round(x0 + (dx * i) / steps);
      const py = Math.round(y0 + (dy * i) / steps);
      this.fillRect(px - half, py - half, thickness, thickness, color);
    }
  }

  drawChar(ch: string, x: number, y: number, scale: number, color: RGB, bold = false): void {
    const glyph = FONT_5X7[ch] ?? FONT_5X7['?']!;
    for (let row = 0; row < 7; row++) {
      const line = glyph[row]!;
      for (let col = 0; col < 5; col++) {
        if (line[col] === '#') {
          this.fillRect(x + col * scale, y + row * scale, scale, scale, color);
          if (bold) {
            this.fillRect(x + col * scale + 1, y + row * scale, scale, scale, color);
          }
        }
      }
    }
  }

  drawText(text: string, x: number, y: number, scale: number, color: RGB, bold = false): void {
    const step = 6 * scale;
    for (let i = 0; i < text.length; i++) {
      this.drawChar(text[i]!, x + i * step, y, scale, color, bold);
    }
  }

  measureText(text: string, scale: number): number {
    if (text.length === 0) return 0;
    return text.length * 6 * scale - scale;
  }

  drawCenteredText(text: string, centerX: number, y: number, scale: number, color: RGB, bold = false): void {
    const w = this.measureText(text, scale);
    this.drawText(text, Math.round(centerX - w / 2), y, scale, color, bold);
  }
}

function wrapText(text: string, maxWidthPx: number, scale: number): string[] {
  const step = 6 * scale;
  const maxChars = Math.max(1, Math.floor((maxWidthPx + scale) / step));
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

// Pure standard-library PNG encoder (8-bit RGB, filter type 0)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, payload: Uint8Array): Buffer {
  const len = payload.length;
  const out = Buffer.alloc(12 + len);
  out.writeUInt32BE(len, 0);
  out.write(type, 4, 4, 'ascii');
  out.set(payload, 8);
  const crc = crc32(out.subarray(4, 8 + len));
  out.writeUInt32BE(crc, 8 + len);
  return out;
}

function encodePng(width: number, height: number, rgb: Uint8Array): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter None
    raw.set(rgb.subarray(y * stride, (y + 1) * stride), rowStart + 1);
  }

  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

interface SubItem {
  readonly subhead?: string;
  readonly text: string;
}

interface Story {
  readonly regionBeat: string;
  readonly accent: RGB;
  readonly headline: string;
  readonly items: readonly SubItem[];
  readonly icon: 'quantum' | 'diplomacy' | 'tanker' | 'chips' | 'climate' | 'aid';
}

function drawSubItems(
  c: Canvas,
  items: readonly SubItem[],
  x: number,
  startY: number,
  maxWidthPx: number,
  maxLinesTotal: number,
  lineH: number,
  itemGap: number,
  accent: RGB,
): void {
  const scale = 2;
  const step = 6 * scale;
  const maxChars = Math.max(1, Math.floor((maxWidthPx + scale) / step));
  let y = startY;
  let usedLines = 0;

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx]!;
    if (usedLines >= maxLinesTotal) break;

    if (item.subhead) {
      const prefix = item.subhead + ' ';
      const firstLineBudget = Math.max(8, maxChars - prefix.length);
      const words = item.text.split(/\s+/);
      let line1Rest = '';
      let wordIdx = 0;
      while (wordIdx < words.length) {
        const w = words[wordIdx]!;
        if (!line1Rest) {
          if (w.length <= firstLineBudget) {
            line1Rest = w;
            wordIdx++;
          } else {
            break;
          }
        } else if (line1Rest.length + 1 + w.length <= firstLineBudget) {
          line1Rest += ' ' + w;
          wordIdx++;
        } else {
          break;
        }
      }
      c.drawText(item.subhead, x, y, scale, accent, true);
      if (line1Rest) {
        c.drawText(line1Rest, x + prefix.length * step, y, scale, PALETTE.muted, false);
      }
      y += lineH;
      usedLines++;

      const remaining = words.slice(wordIdx).join(' ');
      if (remaining && usedLines < maxLinesTotal) {
        const restLines = wrapText(remaining, maxWidthPx, scale);
        for (const rl of restLines) {
          if (usedLines >= maxLinesTotal) break;
          c.drawText(rl, x, y, scale, PALETTE.muted, false);
          y += lineH;
          usedLines++;
        }
      }
    } else {
      const lines = wrapText(item.text, maxWidthPx, scale);
      for (const ln of lines) {
        if (usedLines >= maxLinesTotal) break;
        c.drawText(ln, x, y, scale, PALETTE.muted, false);
        y += lineH;
        usedLines++;
      }
    }

    if (idx + 1 < items.length) {
      y += itemGap;
    }
  }
}

function drawStoryIcon(c: Canvas, kind: Story['icon'], x: number, y: number, size: number, accent: RGB): void {
  c.fillRect(x, y, size, size, PALETTE.paper);
  c.strokeRect(x, y, size, size, 2, accent);
  const cx = Math.round(x + size / 2);
  const cy = Math.round(y + size / 2);

  if (kind === 'quantum') {
    // Shield + padlock motif for post-quantum encryption
    c.strokeCircle(cx, cy - 5, 11, 3, accent);
    c.fillRect(cx - 12, cy - 2, 24, 17, accent);
    c.fillCircle(cx, cy + 5, 3, PALETTE.white);
    c.fillRect(cx - 1, cy + 6, 2, 5, PALETTE.white);
  } else if (kind === 'diplomacy') {
    // Two overlapping summit globes + rail bar
    c.fillCircle(cx - 8, cy - 5, 10, accent);
    c.fillCircle(cx + 8, cy - 5, 10, PALETTE.crimson);
    c.fillRect(x + 8, cy + 11, size - 16, 4, PALETTE.ink);
    c.fillRect(x + 12, cy + 16, size - 24, 2, PALETTE.muted);
  } else if (kind === 'tanker') {
    // Tanker hull + warning burst + sea line
    c.fillRect(x + 9, cy + 2, size - 18, 10, accent);
    c.fillRect(x + 15, cy - 8, 14, 10, PALETTE.ink);
    c.fillCircle(cx + 10, cy - 11, 5, PALETTE.crimson);
    c.fillRect(x + 6, cy + 15, size - 12, 3, PALETTE.navy);
  } else if (kind === 'chips') {
    // AI semiconductor die + pins
    c.fillRect(cx - 11, cy - 11, 22, 22, accent);
    c.fillRect(cx - 6, cy - 6, 12, 12, PALETTE.white);
    c.fillRect(cx - 3, cy - 3, 6, 6, PALETTE.crimson);
    for (let i = -8; i <= 8; i += 8) {
      c.fillRect(cx + i - 1, cy - 17, 3, 5, PALETTE.ink);
      c.fillRect(cx + i - 1, cy + 12, 3, 5, PALETTE.ink);
      c.fillRect(cx - 17, cy + i - 1, 5, 3, PALETTE.ink);
      c.fillRect(cx + 12, cy + i - 1, 5, 3, PALETTE.ink);
    }
  } else if (kind === 'climate') {
    // Thermometer + 2C trend line
    c.fillRect(cx - 4, cy - 16, 8, 22, PALETTE.crimson);
    c.fillCircle(cx, cy + 10, 8, PALETTE.crimson);
    c.fillRect(cx - 1, cy - 12, 2, 14, PALETTE.white);
    c.drawLine(x + 7, cy + 2, cx - 7, cy - 4, 2, accent);
    c.drawLine(cx + 7, cy - 6, x + size - 7, cy - 13, 2, accent);
  } else if (kind === 'aid') {
    // Humanitarian cross + alert ring
    c.strokeCircle(cx, cy, 17, 3, accent);
    c.fillRect(cx - 3, cy - 11, 6, 22, PALETTE.crimson);
    c.fillRect(cx - 11, cy - 3, 22, 6, PALETTE.crimson);
  }
}

function drawLeadGraphic(c: Canvas, x: number, y: number, w: number, h: number): void {
  c.fillRect(x, y, w, h, PALETTE.softRed);
  c.strokeRect(x, y, w, h, 2, PALETTE.crimson);

  // Stylized urban skyline + window accents + impact/alert ring
  const baseY = y + h - 30;
  const buildings: readonly (readonly [number, number, number])[] = [
    [14, 46, 26],
    [45, 72, 30],
    [80, 54, 24],
    [109, 86, 32],
    [146, 60, 28],
  ];
  for (const [bx, bh, bw] of buildings) {
    c.fillRect(x + bx, baseY - bh, bw, bh, PALETTE.navy);
    for (let wy = baseY - bh + 8; wy < baseY - 10; wy += 12) {
      c.fillRect(x + bx + 6, wy, 4, 5, PALETTE.softGold);
      if (bw >= 28) c.fillRect(x + bx + 16, wy, 4, 5, PALETTE.softGold);
    }
  }
  c.fillRect(x + 10, baseY, w - 20, 4, PALETTE.ink);
  c.strokeCircle(x + 125, y + 34, 18, 3, PALETTE.crimson);
  c.fillCircle(x + 125, y + 34, 7, PALETTE.crimson);
  c.drawCenteredText('KYIV & KHARKIV', x + w / 2, y + h - 21, 2, PALETTE.crimson, true);
}

function renderEdition(): Canvas {
  const c = new Canvas(WIDTH, HEIGHT, PALETTE.paper);

  // Outer editorial double border
  c.strokeRect(16, 16, WIDTH - 32, HEIGHT - 32, 3, PALETTE.darkRule);
  c.strokeRect(22, 22, WIDTH - 44, HEIGHT - 44, 1, PALETTE.rule);

  // Masthead
  c.drawCenteredText('THE WORLD CHRONICLE', WIDTH / 2, 36, 6, PALETTE.ink, true);
  c.drawCenteredText('ONE DAY OF GLOBAL NEWS IN BRIEF', WIDTH / 2, 82, 2, PALETTE.muted, false);

  // High-contrast Date Banner (clearly legible at ~300px wide)
  c.fillRect(32, 104, WIDTH - 64, 44, PALETTE.navy);
  c.drawCenteredText('THURSDAY, 3 DECEMBER 2026', WIDTH / 2, 113, 4, PALETTE.white, true);

  // Lead Story (Full Width)
  const leadX = 32;
  const leadY = 160;
  const leadW = WIDTH - 64; // 960
  const leadH = 186;
  c.fillRect(leadX, leadY, leadW, leadH, PALETTE.leadBg);
  c.fillRect(leadX, leadY, 8, leadH, PALETTE.crimson);
  c.strokeRect(leadX, leadY, leadW, leadH, 2, PALETTE.darkRule);

  const gfxW = 190;
  const gfxH = 158;
  drawLeadGraphic(c, leadX + leadW - gfxW - 14, leadY + 14, gfxW, gfxH);

  // Lead kicker
  const leadKickerW = c.measureText('EUROPE · CONFLICT', 2) + 18;
  c.fillRect(leadX + 20, leadY + 14, leadKickerW, 24, PALETTE.crimson);
  c.drawText('EUROPE · CONFLICT', leadX + 29, leadY + 19, 2, PALETTE.white, true);

  const leadTextW = leadW - gfxW - 48;
  const leadHead = wrapText('KYIV OBOLON MALL HIT (3 DEC); 24 KILLED IN 2 DEC STRIKES', leadTextW, 4);
  for (let i = 0; i < Math.min(2, leadHead.length); i++) {
    c.drawText(leadHead[i]!, leadX + 20, leadY + 44 + i * 30, 4, PALETTE.ink, true);
  }
  c.fillRect(leadX + 20, leadY + 106, leadTextW, 1, PALETTE.rule);

  drawSubItems(
    c,
    [
      { subhead: '3 DEC STRIKES:', text: "Daytime hits on Kyiv's Obolon mall & Kharkiv." },
      {
        subhead: '2 DEC TOLL (REP. 3 DEC):',
        text: 'Officials reported 24+ killed across regions in 2 Dec attacks. (UN, ISW, Reuters)',
      },
    ],
    leadX + 20,
    leadY + 114,
    leadTextW,
    3,
    18,
    4,
    PALETTE.crimson,
  );

  // 6 Regional/Beat Story Cards (3 rows x 2 cols)
  const stories: readonly Story[] = [
    {
      regionBeat: 'GLOBAL · TECH',
      accent: PALETTE.indigo,
      headline: '8 TECH FIRMS URGE POST-QUANTUM SHIFT',
      items: [
        {
          text: 'Amazon, Anthropic, Apple, Cloudflare, Google, Microsoft, OpenAI & Oracle urged rapid PQC migration after NSA AI warnings. (CNN, PBS)',
        },
      ],
      icon: 'quantum',
    },
    {
      regionBeat: 'ASIA · DIPLOMACY',
      accent: PALETTE.crimson,
      headline: 'KIM JONG UN ENDS BEIJING VISIT',
      items: [
        {
          text: 'After talks with President Xi Jinping on bilateral ties, Kim toured Tianjin port on 3 Dec before departing by train. (CNN, MFA)',
        },
      ],
      icon: 'diplomacy',
    },
    {
      regionBeat: 'MIDEAST · ENERGY',
      accent: PALETTE.amber,
      headline: 'HORMUZ MINE CLAIM; UBL RULE',
      items: [
        { subhead: 'HORMUZ:', text: 'IRGC claimed a tanker hit a sea mine near the strait.' },
        { subhead: 'UBL RULE:', text: 'Treasury/FinCEN proposed cutting UBL UAE access (not final).' },
      ],
      icon: 'tanker',
    },
    {
      regionBeat: 'AMERICAS · ECONOMY',
      accent: PALETTE.navy,
      headline: 'HUANG SENATE HEARING; JOBS LOW',
      items: [
        { subhead: 'SENATE:', text: 'Nvidia CEO Jensen Huang testified on China AI chip curbs.' },
        { subhead: 'U.S. JOBS:', text: 'Weekly initial jobless claims fell to a 57-year low.' },
      ],
      icon: 'chips',
    },
    {
      regionBeat: 'GLOBAL · CLIMATE',
      accent: PALETTE.forest,
      headline: 'WMO EL NINO ALERT; NOV AT 2.05°C',
      items: [
        { subhead: 'WMO:', text: 'Strong El Nino forecast to persist well into 2027.' },
        { subhead: 'NOV DATA:', text: 'Preliminary data showed Nov hit 2.05°C above preindustrial.' },
      ],
      icon: 'climate',
    },
    {
      regionBeat: 'AFRICA · CRISIS',
      accent: PALETTE.teal,
      headline: 'DARFUR AID STRIKE; BOAT TRAGEDY',
      items: [
        { subhead: 'SUDAN:', text: '2 AM drone hit CARE site in Nyala; no staff injured.' },
        { subhead: 'MAURITANIA:', text: 'Over 100 migrants feared dead after boat tragedy.' },
      ],
      icon: 'aid',
    },
  ];

  const colGap = 18;
  const rowGap = 14;
  const cardW = (WIDTH - 64 - colGap) / 2; // 471
  const cardH = 196;
  const startY = 358;

  for (let idx = 0; idx < stories.length; idx++) {
    const s = stories[idx]!;
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = 32 + col * (cardW + colGap);
    const cy = startY + row * (cardH + rowGap);

    c.fillRect(cx, cy, cardW, cardH, PALETTE.cardBg);
    c.fillRect(cx, cy, 6, cardH, s.accent);
    c.strokeRect(cx, cy, cardW, cardH, 2, PALETTE.rule);

    // Icon top-right
    const iconSize = 52;
    drawStoryIcon(c, s.icon, cx + cardW - iconSize - 12, cy + 12, iconSize, s.accent);

    // Kicker badge
    const kickerW = c.measureText(s.regionBeat, 2) + 16;
    c.fillRect(cx + 16, cy + 12, kickerW, 22, s.accent);
    c.drawText(s.regionBeat, cx + 24, cy + 16, 2, PALETTE.white, true);

    // Headline (scale 3 beside icon)
    const headLines = wrapText(s.headline, cardW - iconSize - 44, 3);
    for (let i = 0; i < Math.min(2, headLines.length); i++) {
      c.drawText(headLines[i]!, cx + 16, cy + 40 + i * 25, 3, PALETTE.ink, true);
    }

    // Subtle divider rule between headline and summary
    const ruleY = cy + 92;
    c.fillRect(cx + 16, ruleY, cardW - 32, 1, PALETTE.rule);

    // Structured summary items (scale 2, full card width)
    drawSubItems(c, s.items, cx + 16, ruleY + 8, cardW - 32, 4, 19, 6, s.accent);
  }

  // Footer
  c.fillRect(32, 980, WIDTH - 64, 2, PALETTE.darkRule);
  c.drawCenteredText(
    '3 DECEMBER 2026 · 7 CARDS · UN, ISW, REUTERS, CNN, PBS, WMO, CARE, IOM',
    WIDTH / 2,
    989,
    2,
    PALETTE.ink,
    false,
  );

  return c;
}

function pictureSize(b: Uint8Array): { width: number; height: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && png.every((v, i) => b[i] === v) && String.fromCharCode(...b.subarray(12, 16)) === 'IHDR') {
    return { width: u32(16), height: u32(20) };
  }
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const m = b[at + 1]!;
    if (m === 0xff) at += 1;
    else if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) at += 2;
    else if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { width: u16(at + 7), height: u16(at + 5) };
    } else if (m === 0xd9 || m === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}

function pictureRefusals(filePath: string, limits: { maxBytes: number; maxWidth: number; maxHeight: number }): string[] {
  const fd = openSync(filePath, 'r');
  let bytes: number;
  let head: Buffer;
  try {
    bytes = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(bytes, 4 * 1024 * 1024));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const size = pictureSize(head);
  const found: string[] = [];
  if (bytes > limits.maxBytes) found.push(`picture cap: entry.png is ${bytes} bytes (max ${limits.maxBytes})`);
  if (size === null) found.push('picture: entry.png is neither a readable PNG nor JPEG');
  else if (size.width > limits.maxWidth || size.height > limits.maxHeight) {
    found.push(`picture cap: entry.png is ${size.width}x${size.height} pixels (max ${limits.maxWidth}x${limits.maxHeight})`);
  } else if (size.width < 1 || size.height < 1) {
    found.push(`picture cap: entry.png is ${size.width}x${size.height} pixels (min 1x1)`);
  }
  return found;
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const outFile = join(outDir, 'entry.png');
mkdirSync(dirname(outFile), { recursive: true });

const canvas = renderEdition();
const pngBuffer = encodePng(canvas.width, canvas.height, canvas.data);
writeFileSync(outFile, pngBuffer, { mode: 0o644 });
try {
  chmodSync(outFile, 0o644);
} catch {
  // Ignore chmod errors on filesystems without POSIX permissions
}

for (const msg of pictureRefusals(outFile, { maxBytes: MAX_BYTES, maxWidth: WIDTH, maxHeight: HEIGHT })) {
  console.error(msg);
}
