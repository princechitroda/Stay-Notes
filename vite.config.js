import { defineConfig } from 'vite';

/** Start fetching the 3D code with the page itself instead of after the shop's code has run. */
const preloadStage = {
  name: 'preload-stage',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const stage = Object.values(bundle ?? {}).find((f) => f.type === 'chunk' && f.name === 'stage');
      return stage ? [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${stage.fileName}` }, injectTo: 'head' }] : html;
    },
  },
};

// Relative paths, so the build works under the GitHub Pages project path.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 900 },
  plugins: [preloadStage],
});
