#!/usr/bin/env node
/**
 * Converts newly exported Figma assets into On Catalogue production formats:
 *
 *   node scripts/convert-asset.mjs spread <in.png> <out.jpg>
 *     -> Flattens white background, converts to sRGB JPEG (q=90), verifies 4320x3072 & <5MB.
 *
 *   node scripts/convert-asset.mjs cutout <in.png> <out.jpg>
 *     -> Flattens white background, converts to sRGB JPEG (q=90), verifies <5MB.
 *
 *   node scripts/convert-asset.mjs qr <raw-qr.png> <out.png> "<Label>"
 *     -> Builds a 450x522 white-background QR sticker with crisp nearest-neighbor QR
 *        (450x450 top) and centered Helvetica 36px label underneath.
 */
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const MAX_BYTES = 5 * 1024 * 1024;
const [mode, inputPath, outputPath, label] = process.argv.slice(2);

if (!mode || !inputPath || !outputPath || (mode === 'qr' && !label)) {
  console.error('Usage:');
  console.error('  node scripts/convert-asset.mjs spread <in.png> <out.jpg>');
  console.error('  node scripts/convert-asset.mjs cutout <in.png> <out.jpg>');
  console.error('  node scripts/convert-asset.mjs qr <raw-qr.png> <out.png> "<Label>"');
  process.exit(1);
}

await mkdir(path.dirname(outputPath), { recursive: true });

const escapeXml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

if (mode === 'spread' || mode === 'cutout') {
  await sharp(inputPath)
    .flatten({ background: '#ffffff' })
    .toColorspace('srgb')
    .jpeg({ quality: 90, mozjpeg: false })
    .toFile(outputPath);

  const meta = await sharp(outputPath).metadata();
  const info = await stat(outputPath);

  if (mode === 'spread' && (meta.width !== 4320 || meta.height !== 3072)) {
    console.error(`ERROR: Spread is ${meta.width}x${meta.height}, expected 4320x3072 (${outputPath})`);
    process.exit(1);
  }
  if (info.size >= MAX_BYTES) {
    console.error(`ERROR: Output exceeds 5MB PWA limit (${(info.size / 1024 / 1024).toFixed(2)} MB): ${outputPath}`);
    process.exit(1);
  }
  console.log(`${mode}: ${outputPath} (${meta.width}x${meta.height}, ${(info.size / 1024).toFixed(1)} KB)`);
} else if (mode === 'qr') {
  const W = 450;
  const H = 522;
  const qrBuffer = await sharp(inputPath)
    .flatten({ background: '#ffffff' })
    .resize(W, W, { kernel: sharp.kernel.nearest })
    .png()
    .toBuffer();

  const labelSvg = Buffer.from(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#ffffff"/>
      <text x="${W / 2}" y="496" text-anchor="middle"
        font-family="Helvetica, Arial, sans-serif" font-size="36" fill="#000000">${escapeXml(label)}</text>
    </svg>`
  );

  await sharp(labelSvg)
    .composite([{ input: qrBuffer, top: 0, left: 0 }])
    .png()
    .toFile(outputPath);

  const info = await stat(outputPath);
  console.log(`qr: ${outputPath} (${W}x${H}, ${(info.size / 1024).toFixed(1)} KB, label="${label}")`);
} else {
  console.error(`Unknown mode: ${mode}`);
  process.exit(1);
}
