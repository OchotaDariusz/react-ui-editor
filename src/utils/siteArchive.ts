import { unzipSync, zipSync } from 'fflate';

const MiB = 1024 * 1024;
const MAX_FILES = 1500;
const MAX_BYTES = 64 * MiB;
const htmlPath = /\.html?$/i;

export type SiteFile = Uint8Array | string;
export interface SiteArchive {
  name: string;
  files: Map<string, SiteFile>;
  pages: string[];
  root: string;
}

export function sourceLanguage(path: string) {
  if (htmlPath.test(path) || /\.svg$/i.test(path)) return 'html';
  if (/\.css$/i.test(path)) return 'css';
  if (/\.(?:[cm]?js|json)$/i.test(path)) return 'js';
}

export function readSource(file: SiteFile) {
  return typeof file === 'string' ? file : new TextDecoder().decode(file);
}

function bytes(file: SiteFile) {
  return typeof file === 'string' ? new TextEncoder().encode(file) : file;
}

const types = new Map(Object.entries({
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml',
  webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', ico: 'image/x-icon',
  bmp: 'image/bmp', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf',
  otf: 'font/otf', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg',
  wav: 'audio/wav', ogg: 'audio/ogg', json: 'application/json',
  css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', cjs: 'text/javascript',
}));

export function mediaType(path: string) {
  return types.get(path.split('.').pop()!.toLowerCase()) ?? 'application/octet-stream';
}

export function fileUrl(file: SiteFile, mime: string) {
  const data = bytes(file);
  let binary = '';
  for (let i = 0; i < data.length; i += 0x8000) {
    binary += String.fromCharCode(...data.subarray(i, i + 0x8000));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

function archivePath(name: string) {
  return name.replaceAll('\\', '/').replace(/^(\.\/)+/, '');
}

function checkSize(size: number) {
  if (size > MAX_BYTES) throw new Error('Archiwum może zawierać do 64 MB danych po rozpakowaniu.');
}

export async function readSiteArchive(file: File): Promise<SiteArchive> {
  if (!/\.zip$/i.test(file.name)) throw new Error('Wybierz plik ZIP.');
  if (file.size > MAX_BYTES) throw new Error('Maksymalny rozmiar ZIP to 64 MB.');
  const input = new Uint8Array(await file.arrayBuffer());
  const paths = new Set<string>();
  let total = 0;
  let count = 0;
  const unpacked = unzipSync(input, {
    // Check names and declared sizes before fflate allocates output buffers.
    filter(entry) {
      if (++count > MAX_FILES) throw new Error(`Limit to ${MAX_FILES} plików i folderów.`);
      const path = archivePath(entry.name);
      if (entry.name.endsWith('/') || path.endsWith('/') || path.startsWith('__MACOSX/') || /(^|\/)\.DS_Store$/.test(path)) return false;
      if (path.length > 1024 || /[\x00-\x1f:]/.test(path) ||
          path.split('/').some(part => !part || part === '.' || part === '..' || part === '__proto__') ||
          paths.has(path)) throw new Error('Nieprawidłowa lub powtórzona ścieżka w ZIP.');
      paths.add(path);
      total += entry.compression === 0 ? entry.size : entry.originalSize;
      checkSize(total);
      return true;
    },
  });
  const files = new Map<string, SiteFile>();
  for (const [path, data] of Object.entries(unpacked)) files.set(archivePath(path), data);
  const pages = Array.from(files.keys()).filter(path => htmlPath.test(path));
  if (!pages.length) throw new Error('ZIP nie zawiera strony .html ani .htm.');
  const index = (path: string) => Number(/(^|\/)index\.html?$/i.test(path));
  pages.sort((a, b) => index(b) - index(a) || a.split('/').length - b.split('/').length || a.localeCompare(b));

  // Treat a containing folder (common in downloaded repositories) as the web root.
  let root = pages[0].slice(0, pages[0].lastIndexOf('/') + 1);
  for (const path of files.keys()) {
    while (root && !path.startsWith(root)) root = root.slice(0, root.lastIndexOf('/', root.length - 2) + 1);
  }
  return { name: file.name, pages, files, root };
}

export function packSite(files: SiteArchive['files']) {
  const entries: Record<string, Uint8Array> = Object.create(null);
  let total = 0;
  for (const [path, file] of files) {
    entries[path] = bytes(file);
    total += entries[path].length;
    checkSize(total);
  }
  return zipSync(entries, { level: 4 });
}

// Resolve URLs like a browser, without using the editor's own origin or touching disk.
export function sitePath(site: SiteArchive, from: string, reference: string) {
  if (!reference || /^(?:#|\/\/|[a-z][\w+.-]*:)/i.test(reference)) return;
  const base = from.slice(site.root.length).split('/').map(encodeURIComponent).join('/');
  try {
    const url = new URL(reference, 'https://site.invalid/' + base);
    if (url.origin !== 'https://site.invalid') return;
    const path = site.root + decodeURIComponent(url.pathname.slice(1));
    return path.endsWith('/') || !path ? path + 'index.html' : path;
  } catch {
    return;
  }
}
