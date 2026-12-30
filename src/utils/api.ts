/**
 * Helper to resolve backend API URLs across both same-origin (local / AI Studio)
 * and split-origin (GitHub Pages frontend + separate Express backend) deployments.
 * Set VITE_API_BASE_URL (public backend origin only, never secrets) when building for GitHub Pages.
 */
export function buildApiUrl(base: string, path: string): string {
  const cleanBase = base.trim().replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

export function isStaticOnlyHost(): boolean {
  const envBase = (import.meta.env?.VITE_API_BASE_URL ?? '').trim();
  if (envBase) return false;
  if (typeof window === 'undefined') return false;
  return window.location.hostname.toLowerCase().endsWith('.github.io');
}

export function apiUrl(path: string): string {
  const envBase = import.meta.env?.VITE_API_BASE_URL ?? '';
  return buildApiUrl(envBase, path);
}
