/**
 * Generates crisp multi-resolution Windows ICO (assets/icon.ico) and PNG (assets/icon.png)
 * using zero external dependencies (pure Node zlib + PNG/ICO encoder).
 * Design: Clean architectural slate-navy rounded square with crisp geometric stacked database rings.
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const assetsDir = path.resolve(__dirname, '..', 'assets');

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// Signed distance to rounded box centered at (0,0) with half-extents (bx, by) and radius r
function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// First-order exact Euclidean signed distance to ellipse centered at (cx, cy)
function ellipseSignedDist(px, py, cx, cy, rx, ry) {
  const dx = px - cx;
  const dy = py - cy;
  const k0 = Math.hypot(dx / rx, dy / ry);
  if (k0 < 1e-6) return -Math.min(rx, ry);
  const k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry));
  return (k0 * (k0 - 1)) / k1;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const aa = 1.6 / size;

  // Colors: restrained slate-navy industrial icon
  const bgTop = [24, 43, 69];      // #182B45
  const bgBot = [15, 27, 44];      // #0F1B2C
  const borderCol = [58, 92, 134]; // #3A5C86
  const fgLight = [240, 245, 250]; // #F0F5FA
  const fgAccent = [108, 170, 224];// #6CAAE0

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Normalized coordinates [-1, 1]
      const u = ((x + 0.5) / size) * 2 - 1;
      const v = ((y + 0.5) / size) * 2 - 1;

      const dBox = sdRoundedBox(u, v, 0.88, 0.88, 0.24);
      const boxAlpha = 1 - smoothstep(-aa, aa, dBox);

      if (boxAlpha <= 0) continue;

      const gradT = clamp01((v + 0.88) / 1.76);
      let r = bgTop[0] + (bgBot[0] - bgTop[0]) * gradT;
      let g = bgTop[1] + (bgBot[1] - bgTop[1]) * gradT;
      let b = bgTop[2] + (bgBot[2] - bgTop[2]) * gradT;

      // Crisp inner hairline border
      const borderBand = smoothstep(-0.04 - aa, -0.04 + aa, dBox) * (1 - smoothstep(-aa, aa, dBox));
      r = r * (1 - borderBand * 0.65) + borderCol[0] * borderBand * 0.65;
      g = g * (1 - borderBand * 0.65) + borderCol[1] * borderBand * 0.65;
      b = b * (1 - borderBand * 0.65) + borderCol[2] * borderBand * 0.65;

      // Geometric 3-tier database cylinder with uniform stroke width
      const rx = 0.46;
      const ry = 0.14;
      const halfStroke = 0.036;

      // Top cap ellipse
      const dTop = ellipseSignedDist(u, v, 0, -0.35, rx, ry);
      const topFillA = (1 - smoothstep(-aa, aa, dTop)) * 0.18;
      const topStrokeA = 1 - smoothstep(halfStroke - aa, halfStroke + aa, Math.abs(dTop));

      // Vertical cylinder walls from y = -0.35 to y = +0.37
      let wallA = 0;
      if (v >= -0.35 - aa && v <= 0.37 + aa) {
        const dWall = Math.min(Math.abs(u + rx), Math.abs(u - rx));
        wallA = 1 - smoothstep(halfStroke - aa, halfStroke + aa, dWall);
      }

      // Uniform lower arcs clipped cleanly to cylinder width
      const arcMask = (cy) => {
        if (v < cy - 0.002) return 0;
        const d = Math.abs(ellipseSignedDist(u, v, 0, cy, rx, ry));
        const clipX = 1 - smoothstep(rx + halfStroke - aa, rx + halfStroke + aa, Math.abs(u));
        return (1 - smoothstep(halfStroke - aa, halfStroke + aa, d)) * clipX;
      };

      const midArcA = arcMask(-0.11);
      const lowArcA = arcMask(0.13);
      const botArcA = arcMask(0.37);

      // Subtle inner accent bar on top cap
      const accentDot = 1 - smoothstep(-aa, aa, sdRoundedBox(u, v + 0.35, 0.15, 0.022, 0.014));

      const fgAlpha = clamp01(Math.max(topStrokeA, wallA, midArcA, lowArcA, botArcA));

      r = r * (1 - topFillA) + fgAccent[0] * topFillA;
      g = g * (1 - topFillA) + fgAccent[1] * topFillA;
      b = b * (1 - topFillA) + fgAccent[2] * topFillA;

      r = r * (1 - accentDot * 0.85) + fgAccent[0] * accentDot * 0.85;
      g = g * (1 - accentDot * 0.85) + fgAccent[1] * accentDot * 0.85;
      b = b * (1 - accentDot * 0.85) + fgAccent[2] * accentDot * 0.85;

      r = r * (1 - fgAlpha) + fgLight[0] * fgAlpha;
      g = g * (1 - fgAlpha) + fgLight[1] * fgAlpha;
      b = b * (1 - fgAlpha) + fgLight[2] * fgAlpha;

      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(r);
      rgba[idx + 1] = Math.round(g);
      rgba[idx + 2] = Math.round(b);
      rgba[idx + 3] = Math.round(boxAlpha * 255);
    }
  }

  return encodePng(size, size, rgba);
}

function buildIco(pngEntries) {
  // ICONDIR header (6 bytes) + entries (16 bytes each)
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(pngEntries.length, 4);

  const dirEntries = [];
  let offset = 6 + pngEntries.length * 16;

  for (const { size, png } of pngEntries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0; // palette
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngEntries.map((e) => e.png)]);
}

fs.mkdirSync(assetsDir, { recursive: true });
const sizes = [16, 32, 48, 64, 128, 256];
const rendered = sizes.map((size) => ({ size, png: renderIcon(size) }));

fs.writeFileSync(path.join(assetsDir, 'icon.png'), rendered[rendered.length - 1].png);
fs.writeFileSync(path.join(assetsDir, 'icon.ico'), buildIco(rendered));
console.log('Generated assets/icon.png and assets/icon.ico successfully.');
