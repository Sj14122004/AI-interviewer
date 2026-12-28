import tailwind from "bun-plugin-tailwind";
import { cp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const outdir = path.join(process.cwd(), "dist");
await rm(outdir, { recursive: true, force: true });

const entrypoints = [...new Bun.Glob("src/**/*.html").scanSync()];

const result = await Bun.build({
  entrypoints,
  outdir,
  // Full paths, so pages like /interview/123 find their files after a refresh.
  publicPath: "/",
  plugins: [tailwind],
  minify: true,
  // Pages loaded with import() become their own files.
  splitting: true,
  // Names carry a hash of the contents, so they can be cached for a year.
  naming: { entry: "[name].[ext]", chunk: "[name]-[hash].[ext]", asset: "[name]-[hash].[ext]" },
  target: "browser",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
});

// Some Bun versions write the wrong script into index.html when the code is
// split: a shared piece instead of the app's starting file, which leaves the
// page blank. Point the page at the file that draws the app into #root.
const scripts = result.outputs.filter((o) => o.path.endsWith(".js"));
const mounting: string[] = [];
for (const o of scripts) {
  if ((await readFile(o.path, "utf8")).includes('getElementById("root")')) mounting.push(o.path);
}
if (mounting.length !== 1) throw new Error(`Expected one script that starts the app, found ${mounting.length}.`);
const entryName = path.basename(mounting[0]!);
const htmlFile = path.join(outdir, "index.html");
const html = await readFile(htmlFile, "utf8");
const scriptTag = /<script type="module"([^>]*) src="\/[^"]+\.js"/;
if (!scriptTag.test(html)) throw new Error("index.html has no module script.");
await writeFile(htmlFile, html.replace(scriptTag, `<script type="module"$1 src="/${entryName}"`));

// Files served as they are: robots.txt, sitemap.xml and the social preview
// image. The site's address goes into them and into the page's head tags.
// Set SITE_URL when the site moves to its own domain.
const SITE_URL = (process.env.SITE_URL ?? "https://ai-interviewer-sepia-five.vercel.app").replace(/\/$/, "");
await cp(path.join(process.cwd(), "public"), outdir, { recursive: true });
for (const name of await readdir(outdir)) {
  if (!/\.(html|txt|xml)$/.test(name)) continue;
  const file = path.join(outdir, name);
  await writeFile(file, (await readFile(file, "utf8")).replaceAll("%SITE_URL%", SITE_URL));
}

for (const output of result.outputs) {
  console.log(` ${path.relative(process.cwd(), output.path)}  ${(output.size / 1024).toFixed(1)} KB`);
}
