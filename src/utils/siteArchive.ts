import { unzipSync, zipSync } from 'fflate';

const MiB = 1024 * 1024;
export const MAX_FILES = 1500;
export const MAX_BYTES = 64 * MiB;
const htmlPath = /\.html?$/i;

export type SiteFile = Uint8Array | string;
export interface SiteArchive {
  name: string;
  files: Map<string, SiteFile>;
  pages: string[];
  root: string;
}

export function sourceLanguage(path: string, file?: SiteFile) {
  if (htmlPath.test(path) || /\.svg$/i.test(path)) return 'html';
  if (/\.css$/i.test(path)) return 'css';
  if (/\.(?:[cm]?js|json)$/i.test(path)) return 'js';
  if (/\.(?:txt|md|xml|csv|yml|yaml|webmanifest|ts|jsx|tsx|scss|less|map)$/i.test(path)) return 'text';
  if (file !== undefined && mediaType(path) === 'application/octet-stream') {
    // Support extensionless and unfamiliar source files without decoding
    // an arbitrary binary into a lossy editable string.
    if (typeof file === 'string') return 'text';
    try {
      if (!file.includes(0)) {
        new TextDecoder('utf-8', { fatal: true }).decode(file);
        return 'text';
      }
    } catch { return; }
  }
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
      if (!path || path.startsWith('__MACOSX/') || /(^|\/)\.DS_Store$/.test(path)) return false;
      checkPath(path);
      if (paths.has(path)) throw new Error('Powtórzona ścieżka w ZIP.');
      paths.add(path);
      total += entry.compression === 0 ? entry.size : entry.originalSize;
      checkSize(total);
      return true;
    },
  });
  const files = new Map<string, SiteFile>();
  for (const [path, data] of Object.entries(unpacked)) files.set(archivePath(path), data);
  return indexSite(file.name, files);
}

// Directory entries end in a slash, including empty folders that need to
// survive downloading and reopening the ZIP.
export function checkPath(path: string) {
  const parts = path.replace(/\/$/, '').split('/');
  if (path.length > 1024 || /[\x00-\x1f:\\]/.test(path) || parts.some(part =>
    !part.trim() || part === '.' || part === '..' || part === '__proto__' || part === '.DS_Store' || part === '__MACOSX')) {
    throw new Error('Nieprawidłowa ścieżka pliku lub folderu.');
  }
}

export function indexSite(name: string, files: SiteArchive['files']): SiteArchive {
  if (files.size > MAX_FILES) throw new Error(`Limit to ${MAX_FILES} plików i folderów.`);
  let size = 0;
  for (const [path, content] of files) {
    checkPath(path);
    for (let i = path.indexOf('/'); i >= 0; i = path.indexOf('/', i + 1)) {
      if (files.has(path.slice(0, i))) throw new Error('Plik i folder mają tę samą nazwę.');
    }
    size += bytes(content).length;
    checkSize(size);
  }
  const pages = Array.from(files.keys()).filter(path => htmlPath.test(path));

  const index = (path: string) => Number(/(^|\/)index\.html?$/i.test(path));
  pages.sort((a, b) => index(b) - index(a) || a.split('/').length - b.split('/').length || a.localeCompare(b));

  // Treat a containing folder (common in downloaded repositories) as the web root.
  const first = pages[0] ?? '';
  let root = first.slice(0, first.lastIndexOf('/') + 1);
  for (const path of files.keys()) {
    while (root && !path.startsWith(root) && !(path.endsWith('/') && root.startsWith(path))) root = root.slice(0, root.lastIndexOf('/', root.length - 2) + 1);
  }
  return { name, pages, files, root };
}

export function packSite(files: SiteArchive['files']) {
  indexSite('workspace.zip', files);
  const entries: Record<string, Uint8Array> = Object.create(null);
  for (const [path, file] of files) entries[path] = bytes(file);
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

export function relativePath(from: string, to: string) {
  const directory = from.split('/').slice(0, -1);
  const parts = to.split('/');
  while (directory.length && parts.length > 1 && directory[0] === parts[0]) { directory.shift(); parts.shift(); }
  return '../'.repeat(directory.length) + parts.map(part => encodeURIComponent(part).replaceAll("'", '%27')).join('/');
}
