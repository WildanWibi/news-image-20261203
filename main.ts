import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const MAX_BYTES = 1048576;
const MAX_WIDTH = 1024;
const MAX_HEIGHT = 1024;
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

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

function validateWholePng(buf: Uint8Array): { width: number; height: number } {
  if (buf.length < 33 || !buf.subarray(0, 8).every((b, i) => b === PNG_SIG[i])) {
    throw new Error('Invalid PNG signature in entry.png');
  }
  let pos = 8;
  let width = 0;
  let height = 0;
  let sawIhdr = false;
  let sawIdat = false;
  let sawIend = false;

  while (pos + 12 <= buf.length) {
    const len = ((buf[pos]! << 24) | (buf[pos + 1]! << 16) | (buf[pos + 2]! << 8) | buf[pos + 3]!) >>> 0;
    const end = pos + 12 + len;
    if (end > buf.length) {
      throw new Error(`Truncated PNG chunk at byte ${pos}`);
    }
    const type = String.fromCharCode(buf[pos + 4]!, buf[pos + 5]!, buf[pos + 6]!, buf[pos + 7]!);
    const expectedCrc = ((buf[end - 4]! << 24) | (buf[end - 3]! << 16) | (buf[end - 2]! << 8) | buf[end - 1]!) >>> 0;
    const actualCrc = crc32(buf.subarray(pos + 4, end - 4));
    if (expectedCrc !== actualCrc) {
      throw new Error(`CRC mismatch in ${type} chunk at byte ${pos}`);
    }
    if (type === 'IHDR') {
      if (len !== 13 || sawIhdr) throw new Error('Malformed IHDR chunk');
      width = ((buf[pos + 8]! << 24) | (buf[pos + 9]! << 16) | (buf[pos + 10]! << 8) | buf[pos + 11]!) >>> 0;
      height = ((buf[pos + 12]! << 24) | (buf[pos + 13]! << 16) | (buf[pos + 14]! << 8) | buf[pos + 15]!) >>> 0;
      sawIhdr = true;
    } else if (type === 'IDAT') {
      sawIdat = true;
    } else if (type === 'IEND') {
      if (len !== 0) throw new Error('Non-empty IEND chunk');
      sawIend = true;
      pos = end;
      break;
    }
    pos = end;
  }

  if (!sawIhdr || !sawIdat || !sawIend || pos !== buf.length) {
    throw new Error('Incomplete PNG stream or trailing bytes after IEND');
  }
  return { width, height };
}

function main(): void {
  const sourcePath = new URL('./entry.png', import.meta.url);
  const pngBytes = readFileSync(sourcePath);

  if (pngBytes.length === 0 || pngBytes.length > MAX_BYTES) {
    throw new Error(`entry.png size ${pngBytes.length} out of allowed range (1..${MAX_BYTES})`);
  }

  const { width, height } = validateWholePng(pngBytes);
  if (width !== MAX_WIDTH || height !== MAX_HEIGHT) {
    throw new Error(`entry.png dimensions ${width}x${height} do not match ${MAX_WIDTH}x${MAX_HEIGHT}`);
  }

  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const outPath = join(outDir, 'entry.png');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, pngBytes, { mode: 0o644 });
  try {
    chmodSync(outPath, 0o644);
  } catch {
    // Ignore on filesystems without POSIX mode support
  }
}

main();
