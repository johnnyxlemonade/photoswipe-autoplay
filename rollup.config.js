/**
 * PhotoSwipe Autoplay plugin v0.1.0
 * https://github.com/johnnyxlemonade/photoswipe-autoplay
 *
 * By https://lemonadeframework.cz
 */
import { copyFile, mkdir } from "node:fs/promises";
import terser from "@rollup/plugin-terser";
import packageDefinition from "./package.json" with { type: "json" };

const banner = `/**
 * PhotoSwipe Autoplay plugin v${packageDefinition.version}
 * https://github.com/johnnyxlemonade/photoswipe-autoplay
 *
 * By https://lemonadeframework.cz
 */`;

/**
 * Copies distributable CSS and type declarations after the ESM build
 *
 * @returns {import("rollup").Plugin}
 */
function copyPublicAssets() {
  return {
    name: "copy-public-assets",
    async writeBundle() {
      await mkdir("dist", { recursive: true });
      await Promise.all([
        copyFile("photoswipe-autoplay.css", "dist/photoswipe-autoplay.css"),
        copyFile("photoswipe-autoplay.d.ts", "dist/photoswipe-autoplay.d.ts"),
      ]);
    },
  };
}

/**
 * Adds the package header after minification
 *
 * @returns {import("rollup").Plugin}
 */
function addPackageBanner() {
  return {
    name: "add-package-banner",
    renderChunk(code) {
      return {
        code: `${banner}\n${code}`,
        map: null,
      };
    },
  };
}

const input = "photoswipe-autoplay.esm.js";

export default [
  {
    input,
    output: {
      file: "dist/photoswipe-autoplay.esm.min.js",
      format: "esm",
    },
    plugins: [terser(), addPackageBanner(), copyPublicAssets()],
  },
  {
    input,
    output: {
      file: "dist/photoswipe-autoplay.umd.min.js",
      format: "umd",
      name: "PhotoSwipeAutoplay",
    },
    plugins: [terser(), addPackageBanner()],
  },
];
