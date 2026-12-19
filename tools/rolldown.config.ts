import { readdirSync } from "node:fs";
import { defineConfig } from "rolldown";

const input = Object.fromEntries(
  readdirSync("src", { withFileTypes: true, recursive: false })
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.endsWith(".ts") &&
        !entry.name.endsWith(".d.ts"),
    )
    .map((entry) => [entry.name.slice(0, -3), `src/${entry.name}`]),
);

export default defineConfig(
  Object.entries(input).map(([name, path], index) =>
    defineConfig({
      input: { [name]: path },
      external: [/^photoshop(?:\/.*)?$/],
      platform: "neutral",
      transform: {
        target: "es2017",
      },
      output: {
        dir: "dist",
        format: "cjs",
        codeSplitting: false,
        entryFileNames: "[name].js",
        cleanDir: index === 0,
      },
    }),
  ),
);
