/**
 * Helpers to resolve backend API URLs across:
 * 1. Same-origin Express + SQLite (local dev / AI Studio)
 * 2. Split-origin Express + SQLite (GitHub Pages + Docker/VPS backend)
 * 3. Split-origin Cloudflare Workers AI proxy (GitHub Pages + *.workers.dev, progress stored locally)
 */
export function buildApiUrl(base: string, path: string): string {
  const cleanBase = base.trim().replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

export function getApiBase(): string {
  return (import.meta.env?.VITE_API_BASE_URL ?? '').trim();
}

export function isWorkerBaseUrl(base: string): boolean {
  const clean = base.trim().toLowerCase();
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    return parsed.hostname.endsWith('.workers.dev');
  } catch {
    return clean.includes('.workers.dev');
  }
}

export function isStaticOnlyHost(hostname: string, apiBase: string): boolean {
  if (apiBase.trim().length > 0) return false;
  return hostname.toLowerCase().endsWith('.github.io');
}

export function apiUrl(path: string): string {
  return buildApiUrl(getApiBase(), path);
}
