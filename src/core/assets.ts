/** A problem with a file in assets/, worded for whoever edited that file. */
export class AssetError extends Error {}

/** Loads a JSON file from the assets folder. */
export async function loadJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  const isWebPage = response.headers.get('content-type')?.includes('text/html');
  // The development server answers with a web page when a file does not exist.
  if (!response.ok || isWebPage) throw new AssetError(`Could not find assets/${path}`);

  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new AssetError(`assets/${path} has a typing mistake: ${reason}`);
  }
}
