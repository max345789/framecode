import { DEFAULT_TEMPLATE } from '../data/templates';
import { clamp, MAX_DURATION, normalizeExportRange, type AspectId } from './runtime';

export interface ProjectRecord {
  id: string;
  title: string;
  code: string;
  duration: number;
  fps: number;
  aspect: AspectId;
  inPoint: number;
  outPoint: number;
  thumbnail?: string;
  updatedAt: number;
}

export interface ProjectFileV1 {
  version: 1;
  title: string;
  code: string;
  duration: number;
  fps: number;
  aspect: AspectId;
  inPoint?: number;
  outPoint?: number;
}

const DB_NAME = 'framecode-db';
const DB_VERSION = 1;
const PROJECTS_STORE = 'projects';
const META_STORE = 'meta';
const LEGACY_STORAGE_KEY = 'framecode.project.v1';

export function makeProjectId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function sanitizeProjectFields(raw: Partial<ProjectRecord>): Omit<ProjectRecord, 'id' | 'updatedAt'> {
  const aspect: AspectId =
    raw.aspect === '1:1' || raw.aspect === '9:16' || raw.aspect === '4:5' || raw.aspect === '16:9' ? raw.aspect : '16:9';
  const duration =
    typeof raw.duration === 'number' && Number.isFinite(raw.duration)
      ? Math.round(clamp(raw.duration, 1, MAX_DURATION) * 10) / 10
      : DEFAULT_TEMPLATE.duration;
  const fps = raw.fps === 60 ? 60 : 30;
  const code = typeof raw.code === 'string' && raw.code.trim().length > 0 ? raw.code : DEFAULT_TEMPLATE.code;
  const title =
    typeof raw.title === 'string' && raw.title.trim().length > 0 ? raw.title.trim().slice(0, 48) : DEFAULT_TEMPLATE.name;
  const { startTime, endTime } = normalizeExportRange(raw.inPoint, raw.outPoint, duration);
  return {
    title,
    code,
    duration,
    fps,
    aspect,
    inPoint: startTime,
    outPoint: endTime,
    thumbnail: typeof raw.thumbnail === 'string' ? raw.thumbnail : undefined,
  };
}

export function createNewProject(seed?: Partial<ProjectRecord>): ProjectRecord {
  const clean = sanitizeProjectFields(seed ?? {});
  return {
    id: seed?.id || makeProjectId(),
    ...clean,
    updatedAt: Date.now(),
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        const store = db.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open IndexedDB'));
  });
}

export async function listProjects(): Promise<ProjectRecord[]> {
  try {
    const db = await openDb();
    return await new Promise<ProjectRecord[]>((resolve, reject) => {
      const tx = db.transaction(PROJECTS_STORE, 'readonly');
      const store = tx.objectStore(PROJECTS_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as ProjectRecord[]).map((item) => ({
          ...item,
          ...sanitizeProjectFields(item),
        }));
        items.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveProject(project: ProjectRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROJECTS_STORE, 'readwrite');
      tx.objectStore(PROJECTS_STORE).put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback to single-project localStorage in restricted environments.
    try {
      window.localStorage.setItem(
        LEGACY_STORAGE_KEY,
        JSON.stringify({
          title: project.title,
          code: project.code,
          duration: project.duration,
          fps: project.fps,
          aspect: project.aspect,
        }),
      );
    } catch {
      // Ignore storage errors.
    }
  }
}

export async function deleteProject(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROJECTS_STORE, 'readwrite');
      tx.objectStore(PROJECTS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function getActiveProjectId(): Promise<string | null> {
  try {
    const db = await openDb();
    return await new Promise<string | null>((resolve) => {
      const tx = db.transaction(META_STORE, 'readonly');
      const req = tx.objectStore(META_STORE).get('activeProjectId');
      req.onsuccess = () => resolve((req.result as { value?: string } | undefined)?.value ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setActiveProjectId(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put({ key: 'activeProjectId', value: id });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

/**
 * Load initial projects from IndexedDB, migrating any legacy localStorage project
 * on first run, or creating a default project if empty.
 */
export async function initProjectLibrary(): Promise<{ projects: ProjectRecord[]; active: ProjectRecord }> {
  let projects = await listProjects();
  if (projects.length === 0) {
    let seed: Partial<ProjectRecord> = {};
    try {
      const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) seed = JSON.parse(raw) as Partial<ProjectRecord>;
    } catch {
      // Ignore
    }
    const first = createNewProject(seed);
    await saveProject(first);
    await setActiveProjectId(first.id);
    projects = [first];
    return { projects, active: first };
  }

  const activeId = await getActiveProjectId();
  const active = projects.find((p) => p.id === activeId) ?? projects[0];
  if (active.id !== activeId) {
    await setActiveProjectId(active.id);
  }
  return { projects, active };
}

export function serializeProjectFile(
  project: Pick<ProjectRecord, 'title' | 'code' | 'duration' | 'fps' | 'aspect' | 'inPoint' | 'outPoint'>,
): string {
  const payload: ProjectFileV1 = {
    version: 1,
    title: project.title,
    code: project.code,
    duration: project.duration,
    fps: project.fps,
    aspect: project.aspect,
    inPoint: project.inPoint,
    outPoint: project.outPoint,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseProjectFile(raw: string): Omit<ProjectRecord, 'id' | 'updatedAt'> {
  const parsed = JSON.parse(raw) as Partial<ProjectFileV1>;
  if (!parsed || typeof parsed !== 'object' || typeof parsed.code !== 'string' || parsed.code.trim().length === 0) {
    throw new Error('Invalid .framecode.json file: missing scene code.');
  }
  return sanitizeProjectFields(parsed);
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function gzipCompress(text: string): Promise<Uint8Array> {
  const input = new TextEncoder().encode(text);
  if (typeof CompressionStream === 'undefined') return input;
  const cs = new CompressionStream('gzip');
  const writer = cs.writable.getWriter();
  await writer.write(input);
  await writer.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(buf);
}

async function gzipDecompress(bytes: Uint8Array): Promise<string> {
  if (typeof DecompressionStream === 'undefined') {
    return new TextDecoder().decode(bytes);
  }
  // Check gzip magic header 0x1f 0x8b
  if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    return new TextDecoder().decode(bytes);
  }
  const ds = new DecompressionStream('gzip');
  const writer = ds.writable.getWriter();
  await writer.write(bytes as unknown as BufferSource);
  await writer.close();
  const buf = await new Response(ds.readable).arrayBuffer();
  return new TextDecoder().decode(buf);
}

export async function encodeSharePayload(
  project: Pick<ProjectRecord, 'title' | 'code' | 'duration' | 'fps' | 'aspect' | 'inPoint' | 'outPoint'>,
): Promise<string> {
  const json = serializeProjectFile(project);
  const compressed = await gzipCompress(json);
  return toBase64Url(compressed);
}

export async function decodeSharePayload(encoded: string): Promise<Omit<ProjectRecord, 'id' | 'updatedAt'> | null> {
  try {
    const bytes = fromBase64Url(encoded);
    const json = await gzipDecompress(bytes);
    return parseProjectFile(json);
  } catch {
    return null;
  }
}

export async function buildShareUrl(
  project: Pick<ProjectRecord, 'title' | 'code' | 'duration' | 'fps' | 'aspect' | 'inPoint' | 'outPoint'>,
): Promise<string> {
  const encoded = await encodeSharePayload(project);
  const url = new URL(window.location.href);
  url.hash = `s=${encoded}`;
  return url.toString();
}
