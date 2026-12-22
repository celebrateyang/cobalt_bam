import dotenv from "dotenv";
import adapter from "@sveltejs/adapter-cloudflare";

import { mdsvex } from "mdsvex";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { sveltePreprocess } from "svelte-preprocess";

const webRoot = dirname(fileURLToPath(import.meta.url));
const inferMode = () => {
    const nodeEnv = process.env.NODE_ENV;
    if (nodeEnv) return nodeEnv;

    if (process.argv.includes("build")) return "production";
    if (process.argv.includes("dev") || process.argv.includes("serve")) return "development";

    return "development";
};

const initialEnvKeys = new Set(Object.keys(process.env));
const loadEnvFile = (filename) => {
    const path = join(webRoot, filename);
    if (!fs.existsSync(path)) return;

    const parsed = dotenv.parse(fs.readFileSync(path, "utf8"));
    for (const [key, value] of Object.entries(parsed)) {
        if (initialEnvKeys.has(key)) continue;
        process.env[key] = value;
    }
};

const mode = inferMode();

loadEnvFile(".env");
loadEnvFile(".env.local");
loadEnvFile(`.env.${mode}`);
loadEnvFile(`.env.${mode}.local`);

/** @type {import('@sveltejs/kit').Config} */
const config = {
    // Consult https://kit.svelte.dev/docs/integrations#preprocessors
    // for more information about preprocessors
    extensions: [".svelte", ".md"],
    preprocess: [
        {
            name: "strip-announcer",
            markup: ({ content: code }) => {
                code = code.replace(
                    /<div id="svelte-announcer" [\s\S]*?<\/div>/,
                    '<svelte:component this={null} />'
                );

                return { code }
            }
        },
        sveltePreprocess(),
        mdsvex({
            extensions: ['.md'],
            layout: {
                about: join(
                    dirname(fileURLToPath(import.meta.url)),
                    '/src/components/misc/AboutPageWrapper.svelte'
                ),
                changelogs: join(
                    dirname(fileURLToPath(import.meta.url)),
                    '/src/components/changelog/ChangelogEntryWrapper.svelte'
                )
            }
        })
    ],
    kit: {
        adapter: adapter({
            // LibAV is copied by the Vite plugin and is absent from Kit's asset
            // manifest. Keep this rule first: Pages limits routes to 100 rules.
            routes: { exclude: ["/_libav/*", "/_music-ocr/*", "<all>"] },
        }),
        // CSP disabled to allow third-party ad scripts like Adsterra
        // Configure CSP via Firebase hosting headers or server instead
        /* csp: {
            mode: "auto",
            directives: {
                "connect-src": ["*"],
                "default-src": ["none"],

                "font-src": ["self", "fonts.googleapis.com", "fonts.gstatic.com"],
                "style-src": ["self", "unsafe-inline", "fonts.googleapis.com"],
                "img-src": ["*", "data:"],
                "manifest-src": ["self"],
                "worker-src": ["self"],

                "object-src": ["none"],
                "frame-src": [
                    "self",
                    "challenges.cloudflare.com",
                    "www.googletagmanager.com",
                    "www.google-analytics.com",
                    "pagead2.googlesyndication.com",
                    "googleads.g.doubleclick.net",
                    "tpc.googlesyndication.com",
                    "www.google.com",
                    "https://ep2.adtrafficquality.google"
                ],

                "script-src": [
                    "self",
                    "unsafe-inline",
                    "wasm-unsafe-eval",
                    "challenges.cloudflare.com",
                    "www.googletagmanager.com",
                    "www.google-analytics.com",
                    "pagead2.googlesyndication.com",
                    "googleads.g.doubleclick.net",
                    "tpc.googlesyndication.com",
                    "www.google.com",
                    "https://ep2.adtrafficquality.google",
                    "pl27990830.effectivegatecpm.com",
                    // eslint-disable-next-line no-undef
                    process.env.WEB_PLAUSIBLE_HOST ? process.env.WEB_PLAUSIBLE_HOST : ""
                ],

                "frame-ancestors": ["none"]
            }
        }, */
        env: {
            publicPrefix: 'WEB_'
        },
        version: {
            pollInterval: 60000
        },
        paths: {
            relative: false
        },
        alias: {
            $components: 'src/components',
            $i18n: 'i18n',
        }
    }
};

export default config;
