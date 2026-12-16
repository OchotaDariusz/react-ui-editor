import type {
  BootstrapVersion,
  NodesMap,
  SavedProjectRecord,
  SeoMetadata,
  TailwindVersion,
  TargetFramework,
  ThemeMode,
  ThemeVariable,
  UiGraphicFramework,
} from '../types/editor';
import type { StorageLike } from './autoSave';
import { validateNodesMap } from './editorLogic';
import { getLocalStorage, readStoredString, writeStoredString } from './storage';
import { isUiGraphicFramework, UI_FRAMEWORK_PROFILES } from './uiFrameworkEngine';
import { DEFAULT_SEO_METADATA, DEFAULT_THEME_VARS, INITIAL_NODES } from '../constants/editorDefaults';
import { DEFAULT_SHARED_THEME_CSS } from './cssEditor';
import { openStyledPage } from './projectStyle';

export const SAVED_PROJECTS_STORAGE_KEY = 'react_ui_editor_saved_projects_v1';
export const ACTIVE_PROJECT_ID_STORAGE_KEY =
  'react_ui_editor_active_project_id_v1';
export const DARK_MODE_STORAGE_KEY = 'react_ui_editor_dark_mode_v1';
export const TARGET_FRAMEWORK_STORAGE_KEY =
  'react_ui_editor_target_framework_v1';

export interface ProjectCaptureInput {
  id?: string | null;
  name: string;
  description?: string;
  nodes: NodesMap;
  themeVars: ThemeVariable[];
  seoMeta: SeoMetadata;
  sharedThemeCss: string;
  tailwindVersion: TailwindVersion;
  bootstrapVersion: BootstrapVersion;
  enableMd2: boolean;
  enableMd3: boolean;
  targetFramework?: TargetFramework;
  uiFramework?: UiGraphicFramework;
  now?: number;
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function loadSavedThemeMode(): ThemeMode {
  return readStoredString<ThemeMode>(DARK_MODE_STORAGE_KEY, 'light', ['dark', 'light']);
}

export function persistThemeMode(mode: ThemeMode): void {
  writeStoredString(DARK_MODE_STORAGE_KEY, mode);
}

export function loadSavedTargetFramework(): TargetFramework {
  return readStoredString<TargetFramework>(TARGET_FRAMEWORK_STORAGE_KEY, 'react', ['html5', 'react']);
}

export function persistTargetFramework(framework: TargetFramework): void {
  writeStoredString(TARGET_FRAMEWORK_STORAGE_KEY, framework);
}

export function projectFramework(project: Partial<ProjectCaptureInput>): UiGraphicFramework {
  const framework = project.uiFramework ?? project.nodes?.root?.projectStyle?.uiFramework;
  if (isUiGraphicFramework(framework)) return framework;
  return project.enableMd2 || project.enableMd3 ? 'material' : 'tailwind';
}

export function isThemeVariableList(value: unknown): value is ThemeVariable[] {
  return Array.isArray(value) && value.every(item =>
    item &&
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.label === 'string' &&
    typeof item.value === 'string' &&
    (item.category === 'color' || item.category === 'fontSize')
  );
}

export function sanitizeProjectName(rawName: string): string {
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  return trimmed.slice(0, 80) || 'Projekt bez nazwy';
}

export interface NewProjectOptions {
  name: string;
  uiFramework: UiGraphicFramework;
  targetFramework: TargetFramework;
  tailwindVersion: TailwindVersion;
  bootstrapVersion: BootstrapVersion;
}

export function createBlankProject(options: NewProjectOptions): SavedProjectRecord {
  const { uiFramework, bootstrapVersion } = options;
  const themeVars = UI_FRAMEWORK_PROFILES[uiFramework].defaultThemeVars;
  const nodes = openStyledPage(
    { root: { ...INITIAL_NODES.root, children: [] } },
    { uiFramework, bootstrapVersion, themeVars }
  );
  return createSavedProjectRecord({
    ...options,
    nodes,
    themeVars,
    seoMeta: DEFAULT_SEO_METADATA,
    sharedThemeCss: '',
    enableMd2: false,
    enableMd3: false,
  });
}

// Compare only when starting a project, not on every keystroke. A restored
// autosave can have unsaved changes even when the undo stack is empty.
export function hasProjectChanges(
  current: Omit<ProjectCaptureInput, 'name'>,
  saved: SavedProjectRecord | null
): boolean {
  const baseline = saved?.nodes ?? openStyledPage(INITIAL_NODES, {
    uiFramework: 'tailwind', bootstrapVersion: '5.2.3', themeVars: DEFAULT_THEME_VARS,
  });
  return current.sharedThemeCss !== (saved?.sharedThemeCss ?? DEFAULT_SHARED_THEME_CSS)
    || current.targetFramework !== (saved?.targetFramework ?? 'react')
    || current.tailwindVersion !== (saved?.tailwindVersion ?? 'v4')
    || JSON.stringify(current.seoMeta) !== JSON.stringify(saved?.seoMeta ?? DEFAULT_SEO_METADATA)
    || JSON.stringify(current.nodes) !== JSON.stringify(baseline);
}

export function createSavedProjectRecord(
  input: ProjectCaptureInput,
  existingRecord?: SavedProjectRecord
): SavedProjectRecord {
  const timestamp = input.now ?? Date.now();
  const id =
    (input.id && input.id.trim()) ||
    existingRecord?.id ||
    `proj-${timestamp}-${Math.random().toString(36).slice(2, 7)}`;

  const clonedNodes = deepClone(input.nodes);
  const nodeCount = Object.keys(clonedNodes).length;

  return {
    id,
    name: sanitizeProjectName(input.name),
    description: input.description?.trim() ?? existingRecord?.description ?? '',
    createdAt: existingRecord?.createdAt ?? timestamp,
    updatedAt: timestamp,
    nodeCount,
    nodes: clonedNodes,
    themeVars: deepClone(input.themeVars),
    seoMeta: deepClone(input.seoMeta),
    sharedThemeCss: input.sharedThemeCss,
    tailwindVersion: input.tailwindVersion,
    bootstrapVersion: input.bootstrapVersion,
    enableMd2: input.enableMd2,
    enableMd3: input.enableMd3,
    targetFramework:
      input.targetFramework ?? existingRecord?.targetFramework ?? 'react',
    uiFramework:
      input.uiFramework ?? existingRecord?.uiFramework ?? projectFramework(input),
  };
}

export function upsertSavedProject(
  projects: SavedProjectRecord[],
  input: ProjectCaptureInput
): { projects: SavedProjectRecord[]; saved: SavedProjectRecord } {
  const targetId = input.id?.trim() || null;
  const existing = targetId
    ? projects.find((item) => item.id === targetId)
    : undefined;

  const saved = createSavedProjectRecord(input, existing);
  return { projects: mergeSavedProject(projects, saved), saved };
}

export function mergeSavedProject(
  projects: SavedProjectRecord[],
  saved: SavedProjectRecord
): SavedProjectRecord[] {
  return [saved, ...projects.filter(project => project.id !== saved.id)].sort(
    (a, b) => b.updatedAt - a.updatedAt
  );
}

export function deleteSavedProject(
  projects: SavedProjectRecord[],
  projectId: string
): SavedProjectRecord[] {
  return projects.filter((item) => item.id !== projectId);
}

export function renameSavedProject(
  projects: SavedProjectRecord[],
  projectId: string,
  nextName: string,
  now = Date.now()
): SavedProjectRecord[] {
  const sanitized = sanitizeProjectName(nextName);
  const project = projects.find(item => item.id === projectId);
  if (!project || sanitized === project.name) return projects;
  return mergeSavedProject(projects, { ...project, name: sanitized, updatedAt: now });
}

function readProjectLibrary(storage: StorageLike) {
  try {
    const raw = storage.getItem(SAVED_PROJECTS_STORAGE_KEY);
    const records: unknown = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(records)) return null;
    const projects: SavedProjectRecord[] = [];
    const unrecognized: unknown[] = [];
    for (const record of records) {
      if (isValidSavedProjectRecord(record)) projects.push(record);
      else unrecognized.push(record);
    }
    return { projects, unrecognized };
  } catch {
    return null;
  }
}

export function loadSavedProjectsFromStorage(): SavedProjectRecord[] {
  const storage = getLocalStorage();
  return storage ? readProjectLibrary(storage)?.projects ?? [] : [];
}

/** Re-read before editing so a stale tab or a pending file import keeps other projects. */
export function updateStoredProjects(
  update: (projects: SavedProjectRecord[]) => SavedProjectRecord[],
  storage: StorageLike | null = getLocalStorage()
): SavedProjectRecord[] | null {
  if (!storage) return null;
  const library = readProjectLibrary(storage);
  if (!library) return null;
  const next = update(library.projects);
  try {
    storage.setItem(
      SAVED_PROJECTS_STORAGE_KEY,
      JSON.stringify([...next, ...library.unrecognized])
    );
    return next;
  } catch {
    return null;
  }
}

export function loadActiveProjectId(): string | null {
  return readStoredString(ACTIVE_PROJECT_ID_STORAGE_KEY, '').trim() || null;
}

export function persistActiveProjectId(projectId: string | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (projectId) {
      window.localStorage.setItem(ACTIVE_PROJECT_ID_STORAGE_KEY, projectId);
    } else {
      window.localStorage.removeItem(ACTIVE_PROJECT_ID_STORAGE_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
}

export function isValidSavedProjectRecord(
  value: unknown
): value is SavedProjectRecord {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<SavedProjectRecord>;
  return Boolean(
    typeof candidate.id === 'string' &&
      typeof candidate.name === 'string' &&
      (candidate.description === undefined || typeof candidate.description === 'string') &&
      validateNodesMap(candidate.nodes).ok &&
      isThemeVariableList(candidate.themeVars)
  );
}

export function serializeProjectToFileContent(
  record: SavedProjectRecord
): string {
  return JSON.stringify(
    {
      format: 'react-ui-studio-project',
      version: 1,
      project: record,
    },
    null,
    2
  );
}

export function parseImportedProjectJson(
  rawJson: string
): SavedProjectRecord | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return null;

    const envelope = parsed as {
      format?: string;
      project?: unknown;
    } & Partial<SavedProjectRecord>;

    const candidate =
      envelope.project && typeof envelope.project === 'object'
        ? (envelope.project as Partial<SavedProjectRecord>)
        : envelope;

    const tree = validateNodesMap(candidate.nodes);
    if (!tree.ok) return null;
    const style = tree.nodes.root.projectStyle;
    const themeVars = candidate.themeVars ?? style?.themeVars ?? [];
    if (!isThemeVariableList(themeVars)) return null;

    const now = Date.now();
    return {
      id:
        typeof candidate.id === 'string' && candidate.id.trim()
          ? candidate.id.trim()
          : `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: sanitizeProjectName(
        typeof candidate.name === 'string' ? candidate.name : 'Zaimportowany projekt'
      ),
      description:
        typeof candidate.description === 'string' ? candidate.description : '',
      createdAt:
        typeof candidate.createdAt === 'number' ? candidate.createdAt : now,
      updatedAt: now,
      nodeCount: Object.keys(tree.nodes).length,
      nodes: tree.nodes,
      themeVars,
      seoMeta:
        candidate.seoMeta && typeof candidate.seoMeta === 'object'
          ? {
              title: String(candidate.seoMeta.title ?? ''),
              description: String(candidate.seoMeta.description ?? ''),
              canonicalUrl: String(candidate.seoMeta.canonicalUrl ?? ''),
            }
          : { title: '', description: '', canonicalUrl: '' },
      sharedThemeCss:
        typeof candidate.sharedThemeCss === 'string'
          ? candidate.sharedThemeCss
          : '',
      tailwindVersion: candidate.tailwindVersion === 'v3' ? 'v3' : 'v4',
      bootstrapVersion:
        (candidate.bootstrapVersion ?? style?.bootstrapVersion) === '4.6.2' ? '4.6.2' : '5.2.3',
      enableMd2: Boolean(candidate.enableMd2),
      enableMd3: Boolean(candidate.enableMd3),
      targetFramework:
        candidate.targetFramework === 'html5' ? 'html5' : 'react',
      uiFramework: projectFramework(candidate),
    };
  } catch {
    return null;
  }
}

export function buildProjectFileName(projectName: string): string {
  const slug = projectName
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'ui-project'}.ui-project.json`;
}
