/**
 * Resolves static asset paths from public/ respecting Vite's BASE_URL
 * so images load correctly on both "/" and GitHub Pages subpaths like "/repo-name/".
 */
export function buildAssetUrl(baseUrl: string, assetPath: string): string {
  if (/^(https?:|data:|blob:)/i.test(assetPath)) {
    return assetPath;
  }
  const cleanBase = (baseUrl || '/').replace(/\/+$/, '');
  const cleanPath = assetPath.replace(/^\/+/, '');
  return `${cleanBase}/${cleanPath}`;
}

export function assetUrl(assetPath: string): string {
  const envBase = import.meta.env?.BASE_URL ?? '/';
  return buildAssetUrl(envBase, assetPath);
}
