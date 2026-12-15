/**
 * Safe localStorage read/write helpers that handle SSR/restricted storage contexts cleanly.
 */

export function getLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredJson<T>(
  key: string,
  fallback: T,
  validate?: (parsed: unknown) => T | null
): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validate) {
      const validated = validate(parsed);
      return validated !== null ? validated : fallback;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function writeStoredJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readStoredBoolean(key: string, fallback = false): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

export function readStoredString<T extends string = string>(
  key: string,
  fallback: T,
  allowed?: readonly T[]
): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    if (!allowed || (allowed as readonly string[]).includes(raw)) {
      return raw as T;
    }
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

export function writeStoredString(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
