// Verifies that the LibAV files copied into the build (and optionally the ones
// served by a deployment) are byte-identical to the installed packages.
//
// On 2026-12-04 one deployment served a remux .wasm with a single flipped bit
// (and another a flipped bit in a glue .mjs). Every browser then failed LibAV
// initialization with a WebAssembly RuntimeError (queue.generic_error) until
// the next deploy replaced the file.
//
//   node scripts/verify-libav-assets.mjs                 # check .svelte-kit/cloudflare/_libav
//   node scripts/verify-libav-assets.mjs --url <origin>  # also check a deployment
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const moduleDir = join(webRoot, "node_modules", "@imput");
const buildDir = join(webRoot, ".svelte-kit", "cloudflare", "_libav");

const urlIndex = process.argv.indexOf("--url");
const origin = urlIndex > -1 ? process.argv[urlIndex + 1]?.replace(/\/+$/, "") : null;
if (urlIndex > -1 && !origin) {
    console.error("[verify-libav] --url needs an origin, e.g. https://freesavevideo.online");
    process.exit(2);
}

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

const sources = [];
for (const module of (await readdir(moduleDir)).filter((name) => name.startsWith("libav.js"))) {
    const dist = join(moduleDir, module, "dist");
    for (const name of await readdir(dist)) {
        if (name.endsWith(".d.ts")) continue;
        sources.push({ name, path: join(dist, name) });
    }
}
if (!sources.length) {
    console.error("[verify-libav] no LibAV packages found under node_modules/@imput");
    process.exit(2);
}

const problems = [];
for (const source of sources) {
    const expected = sha256(await readFile(source.path));
    let built;
    try {
        built = sha256(await readFile(join(buildDir, source.name)));
    } catch {
        problems.push(`${source.name}: missing from build output`);
        continue;
    }
    if (built !== expected) problems.push(`${source.name}: build output differs from node_modules`);

    if (origin) {
        const res = await fetch(`${origin}/_libav/${source.name}`, { cache: "no-store" });
        if (!res.ok) {
            problems.push(`${source.name}: ${origin} returned HTTP ${res.status}`);
            continue;
        }
        const served = sha256(Buffer.from(await res.arrayBuffer()));
        if (served !== expected) problems.push(`${source.name}: ${origin} serves different bytes`);
    }
}

if (problems.length) {
    console.error(`[verify-libav] ${problems.length} problem(s):\n  ${problems.join("\n  ")}`);
    console.error("[verify-libav] Rebuild (and redeploy) before releasing; corrupted LibAV files break browser processing.");
    process.exit(1);
}
console.log(`[verify-libav] ${sources.length} LibAV files match node_modules${origin ? ` (build and ${origin})` : " (build)"}`);
