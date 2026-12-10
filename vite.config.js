/**
 * PhotoSwipe Autoplay plugin v0.1.0
 * https://github.com/johnnyxlemonade/photoswipe-autoplay
 *
 * By https://lemonadeframework.cz
 */
import { defineConfig } from "vite";

const ddevOrigin = process.env.DDEV_PRIMARY_URL_WITHOUT_PORT;
const server = {
  host: "0.0.0.0",
  port: 5173,
  strictPort: true,
  cors: {
    origin: /https?:\/\/([A-Za-z0-9\-.]+)?(\.ddev\.site)(?::\d+)?$/,
  },
};

if (ddevOrigin !== undefined) {
  server.origin = `${ddevOrigin}:5173`;
}

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/photoswipe-autoplay/" : "/",
  build: {
    emptyOutDir: true,
    outDir: "../demo-dist",
  },
  server,
}));
