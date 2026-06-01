import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import preact from "@preact/preset-vite";
import { resolve } from "node:path";

function stripBangPrefix(): Plugin {
  return {
    name: "strip-bang-prefix",
    enforce: "pre",
    async resolveId(source, importer) {
      if (source.startsWith("!")) {
        return this.resolve(source.slice(1), importer, { skipSelf: true });
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [stripBangPrefix(), preact(), viteSingleFile()],
  root: resolve(__dirname, "src/ui"),
  build: {
    outDir: resolve(__dirname, "dist"),
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(__dirname, "src/ui/ui.html"),
      output: {
        entryFileNames: "[name].js",
      },
    },
    target: "es2017",
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 100000000,
  },
});
