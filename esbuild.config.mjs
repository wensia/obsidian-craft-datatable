import esbuild from "esbuild";
import builtins from "builtin-modules";

const isWatch = process.argv.includes("--watch");

const ctx = await esbuild.context({
  entryPoints: ["src/main.ts"],
  bundle: true,
  external: ["obsidian", "electron", ...builtins],
  format: "cjs",
  target: "es2018",
  logLevel: "info",
  sourcemap: isWatch ? "inline" : false,
  treeShaking: true,
  outfile: "main.js",
});

if (isWatch) {
  await ctx.watch();
} else {
  await ctx.rebuild();
  process.exit(0);
}
