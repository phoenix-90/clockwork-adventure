import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const assetsDir = resolve(import.meta.dirname, 'assets');

/** Reloads the game when a file in assets/ is saved, so edits show up at once. */
function reloadOnAssetChange(): Plugin {
  return {
    name: 'reload-on-asset-change',
    configureServer(server) {
      server.watcher.add(assetsDir);
      server.watcher.on('change', (file) => {
        if (resolve(file).startsWith(assetsDir)) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

export default defineConfig({
  // Relative paths let the same build run from a website or a desktop app.
  base: './',
  publicDir: 'assets',
  server: { port: 5173 },
  build: { assetsDir: 'code', chunkSizeWarningLimit: 6000 },
  plugins: [reloadOnAssetChange()],
});
