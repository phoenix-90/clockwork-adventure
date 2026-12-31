import { resolve } from 'node:path';
import { createServer } from 'vite';

/**
 * Serves the game to the desktop app. What players unlock is saved for this address, so another port would
 * look like a new game. It is not the port of `npm run dev`, so both can run at the same time.
 */
const PORT = 5180;
const root = resolve(import.meta.dirname, '..');

try {
  const server = await createServer({
    root,
    configFile: resolve(root, 'vite.config.ts'),
    cacheDir: resolve(root, 'node_modules/.vite-desktop'),
    server: { port: PORT, strictPort: true, open: false },
  });
  await server.listen();
  process.parentPort.postMessage({ address: `http://localhost:${PORT}/` });
} catch (error) {
  process.parentPort.postMessage({ problem: error.message });
}
