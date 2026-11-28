// Gera os ícones do app em PNG, sem dependências. Rode com: npm run icons
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, "..", "public", "icons");

const TEAL = [15, 118, 110, 255];
const PAPER = [255, 255, 255, 255];
const INK = [15, 118, 110, 255];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBytes = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])));
  return Buffer.concat([length, typeBytes, data, crc]);
}

/** Desenho: fundo teal e uma página branca com linhas de texto. */
function pixel(u, v, { maskable }) {
  const box = maskable
    ? { x0: 0.3, x1: 0.7, y0: 0.3, y1: 0.7 }
    : { x0: 0.22, x1: 0.78, y0: 0.26, y1: 0.74 };
  const inside = u >= box.x0 && u <= box.x1 && v >= box.y0 && v <= box.y1;
  if (!inside) return TEAL;
  const spine = Math.abs(u - (box.x0 + box.x1) / 2) < 0.012;
  if (spine) return INK;
  const lines = [0.38, 0.47, 0.56];
  const onLine = lines.some((y) => Math.abs(v - y) < 0.018) && u > box.x0 + 0.06 && u < box.x1 - 0.06;
  return onLine ? INK : PAPER;
}

function encodePng(size, options) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * stride] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a] = pixel((x + 0.5) / size, (y + 0.5) / size, options);
      const offset = y * stride + 1 + x * 4;
      raw[offset] = r;
      raw[offset + 1] = g;
      raw[offset + 2] = b;
      raw[offset + 3] = a;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // profundidade de bits
  header[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const targets = [
  ["icon-192.png", 192, { maskable: false }],
  ["icon-512.png", 512, { maskable: false }],
  ["icon-512-maskable.png", 512, { maskable: true }],
  ["apple-touch-icon.png", 180, { maskable: false }],
];

for (const [name, size, options] of targets) {
  writeFileSync(path.join(outDir, name), encodePng(size, options));
  console.log(`ícone gerado: public/icons/${name} (${size}px)`);
}
