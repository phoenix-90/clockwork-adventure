import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

/** Some tests play through a whole level, which takes longer when all of them run at the same time. */
export default mergeConfig(viteConfig, defineConfig({ test: { testTimeout: 30_000 } }));
