export function siteUrl(path = '') {
  const baseUrl = document.querySelector('base')?.href || new URL('/', window.location.origin).href;
  return new URL(String(path).replace(/^\/+/, ''), baseUrl).href;
}
