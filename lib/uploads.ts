import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { publicCityUploadDir, publicCityUploadUrl, stagingCityDir } from './paths';

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export type ImageKind = 'jpeg' | 'png' | 'webp';

export function detectImageKind(buffer: Buffer): ImageKind | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg';
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export function assertSafeUploadName(filename: string) {
  const ext = path.extname(filename || '').toLowerCase();
  if (!ALLOWED_EXT.has(ext)) {
    throw new Error('Only .jpg, .png and .webp images are allowed.');
  }
}

export async function reencodeImage(buffer: Buffer) {
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Each image must be 3MB or smaller.');
  }
  const kind = detectImageKind(buffer);
  if (!kind) {
    throw new Error('The uploaded file is not a valid JPEG, PNG or WebP image.');
  }
  const image = sharp(buffer, { failOn: 'error', animated: false }).rotate();
  const metadata = await image.metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error('The uploaded file could not be decoded as an image.');
  }
  const output = await image.webp({ quality: 86 }).toBuffer();
  return output;
}

export async function stageCityImage(slug: string, filename: string, buffer: Buffer) {
  assertSafeUploadName(filename);
  const encoded = await reencodeImage(buffer);
  const stored = `${randomBytes(16).toString('hex')}.webp`;
  const dest = path.join(stagingCityDir(slug), stored);
  fs.writeFileSync(dest, encoded, { mode: 0o640 });
  return stored;
}

export function stagingFilePath(slug: string, filename: string) {
  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    throw new Error('Invalid staged filename.');
  }
  return path.join(stagingCityDir(slug), filename);
}

export function deleteIfExists(filePath: string | null | undefined) {
  if (!filePath) return;
  try {
    fs.unlinkSync(filePath);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') throw error;
  }
}

export function publishStagedImage(slug: string, stagingName: string, publicName: string) {
  const source = stagingFilePath(slug, stagingName);
  if (!fs.existsSync(source)) {
    throw new Error('Staged upload is missing.');
  }
  const destDir = publicCityUploadDir(slug);
  const dest = path.join(destDir, publicName);
  fs.copyFileSync(source, dest);
  fs.unlinkSync(source);
  return publicCityUploadUrl(slug, publicName);
}

export function publicFileFromUrl(urlPath: string | null | undefined) {
  if (!urlPath || !urlPath.startsWith('/uploads/cities/')) return null;
  const relative = urlPath.replace(/^\//, '');
  const resolved = path.resolve(process.cwd(), 'public', relative);
  const root = path.resolve(process.cwd(), 'public', 'uploads', 'cities');
  if (!resolved.startsWith(root + path.sep) && resolved !== root) return null;
  return resolved;
}

export async function imageHasExif(buffer: Buffer) {
  const metadata = await sharp(buffer).metadata();
  return Boolean(metadata.exif || metadata.icc || metadata.iptc || metadata.xmp);
}
