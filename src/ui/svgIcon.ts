import type { Silhouette } from './silhouette';

/** A picture drawn by hand, for things whose model is only a lump from the side. Both are SVG shapes. */
export function svgIcon(width: number, height: number, body: string, light: string): Silhouette {
  const toUrl = (shapes: string) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${shapes}</svg>`;
    return `"data:image/svg+xml,${encodeURIComponent(svg)}"`;
  };
  return { body: toUrl(body), light: toUrl(light), aspect: width / height };
}
