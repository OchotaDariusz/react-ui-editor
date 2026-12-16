import { checkPath, indexSite, MAX_BYTES, MAX_FILES, type SiteArchive, type SiteFile } from './siteArchive';
import { updateSiteReferences } from './siteReferences';

export type FileAction =
  | { kind: 'add'; entries: Map<string, SiteFile> }
  | { kind: 'move'; path: string; to: string }
  | { kind: 'remove'; path: string };

export const parentPath = (path: string) => path.slice(0, path.lastIndexOf('/', path.length - 2) + 1);
export const fileName = (path: string) => path.slice(parentPath(path).length).replace(/\/$/, '');

export function fileTree(files: SiteArchive['files']) {
  const tree = new Map<string, string[]>([['', []]]);
  function add(path: string) {
    const parent = parentPath(path);
    if (!tree.has(parent)) add(parent);
    if (path.endsWith('/')) {
      if (tree.has(path)) return;
      tree.set(path, []);
    }
    tree.get(parent)!.push(path);
  }
  for (const path of files.keys()) add(path);
  for (const children of tree.values()) {
    children.sort((a, b) => Number(b.endsWith('/')) - Number(a.endsWith('/')) || a.localeCompare(b));
  }
  return tree;
}

function checkNewPath(files: SiteArchive['files'], path: string) {
  checkPath(path);
  const base = path.replace(/\/$/, '');
  if (files.has(base) || Array.from(files.keys()).some(key => key.startsWith(base + '/'))) {
    throw new Error('Plik lub folder o tej nazwie już istnieje.');
  }
}

// Work on a copy so a collision or invalid entry in a batch changes nothing.
export function changeFiles(site: SiteArchive, action: FileAction) {
  const files = new Map(site.files);
  let relocate = (path: string) => path;
  if (action.kind === 'add') {
    for (const [path, content] of action.entries) {
      checkNewPath(files, path);
      files.set(path, content);
    }
  } else {
    const { path } = action;
    const folder = path.endsWith('/');
    const affected = (key: string) => key === path || (folder && key.startsWith(path));
    const entries = Array.from(files).filter(([key]) => affected(key));
    if (!path || !entries.length) throw new Error('Nie znaleziono pliku lub folderu.');
    if (action.kind === 'move') {
      const { to } = action;
      if (folder !== to.endsWith('/') || (folder && to.startsWith(path))) {
        throw new Error('Wybierz prawidłowe miejsce docelowe poza przenoszonym folderem.');
      }
      checkNewPath(files, to);
      relocate = key => affected(key) ? to + key.slice(path.length) : key;
    }
    for (const [key, value] of entries) {
      files.delete(key);
      if (action.kind === 'move') files.set(relocate(key), value);
    }
    const parent = parentPath(path);
    if (parent && !Array.from(files.keys()).some(key => key.startsWith(parent))) files.set(parent, '');
  }
  const next = indexSite(site.name, files);
  if (action.kind === 'move' || next.root !== site.root) {
    updateSiteReferences(site, next, relocate);
    indexSite(next.name, next.files);
  }
  return { next, relocate };
}

export async function readLocalFiles(files: File[], parent = '', folder = false) {
  if (files.length > MAX_FILES || files.reduce((total, file) => total + file.size, 0) > MAX_BYTES) {
    throw new Error('Wybierz maksymalnie 1500 plików o łącznym rozmiarze do 64 MB.');
  }
  const entries = new Map<string, SiteFile>();
  for (const file of files) {
    const relative = folder ? file.webkitRelativePath.split('/').slice(1).join('/') : file.name;
    if (/(^|\/)\.DS_Store$/.test(relative) || relative.startsWith('__MACOSX/')) continue;
    const path = parent + relative;
    checkPath(path);
    if (entries.has(path)) throw new Error('Powtórzona nazwa pliku.');
    entries.set(path, new Uint8Array(await file.arrayBuffer()));
  }
  return entries;
}
