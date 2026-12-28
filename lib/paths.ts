import fs from 'node:fs';
import path from 'node:path';

export function projectRoot() {
  return process.cwd();
}

export function dataDir() {
  const configured = process.env.PLANETHIKE_DATA_DIR?.trim();
  const dir = configured ? path.resolve(configured) : path.resolve(projectRoot(), 'data');
  fs.mkdirSync(dir, { recursive: true, mode: 0o750 });
  return dir;
}

export function databasePath() {
  return path.join(dataDir(), 'planethike.sqlite');
}

export function stagingRoot() {
  const dir = path.join(dataDir(), 'staging');
  fs.mkdirSync(dir, { recursive: true, mode: 0o750 });
  return dir;
}

export function stagingCityDir(slug: string) {
  const dir = path.join(stagingRoot(), 'cities', slug);
  fs.mkdirSync(dir, { recursive: true, mode: 0o750 });
  return dir;
}

export function publicCityUploadDir(slug: string) {
  const dir = path.join(projectRoot(), 'public', 'uploads', 'cities', slug);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function publicCityUploadUrl(slug: string, filename: string) {
  return `/uploads/cities/${slug}/${filename}`;
}
