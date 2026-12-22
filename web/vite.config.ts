import { defineConfig, searchForWorkspaceRoot, type PluginOption, loadEnv } from "vite";
import { sveltekit } from "@sveltejs/kit/vite";
import basicSSL from "@vitejs/plugin-basic-ssl";
import { glob } from "glob";
import mime from "mime";

import { cp, readdir, mkdir } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { join, basename, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Serve only the selected language data on demand, outside the service
// worker's precache. Both the OCR worker and its embedded WASM are same-origin.
const exposeMusicOcr: PluginOption = (() => {
    const files = new Map([
        ['worker.min.js', 'tesseract.js/dist/worker.min.js'],
        ['tesseract-core-lstm.wasm.js', 'tesseract.js-core/tesseract-core-lstm.wasm.js'],
        ['tesseract-core-simd-lstm.wasm.js', 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js'],
    ]);
    for (const lang of ['eng', 'chi_sim', 'jpn', 'kor', 'rus', 'tha', 'vie', 'deu', 'fra', 'spa', 'ind']) {
        const name = lang + '.traineddata.gz';
        files.set(name, `@tesseract.js-data/${lang}/4.0.0_best_int/${name}`);
    }
    const source = (file: string) => join(__dirname, 'node_modules', file);
    return {
        name: 'music-ocr-assets',
        configureServer(server) {
            server.middlewares.use('/_music-ocr', (req, res, next) => {
                const name = req.url?.slice(1).split('?')[0] || '';
                const file = files.get(name);
                if (!file) return next();
                res.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : 'application/gzip');
                createReadStream(source(file)).on('error', next).pipe(res);
            });
        },
        async generateBundle(options) {
            if (!options.dir || this.meta.watchMode) return;
            const dir = join(options.dir, '_music-ocr');
            await mkdir(dir, { recursive: true });
            for (const [name, file] of files) await cp(source(file), join(dir, name));
        },
    };
})();

const exposeLibAV: PluginOption = (() => {
    const IMPUT_MODULE_DIR = join(__dirname, 'node_modules/@imput');

    const findLibavFile = async (filename: string) => {
        const pattern = `${IMPUT_MODULE_DIR}/**/dist/${filename}`.replace(/\\/g, '/');
        const [file] = await glob(pattern);
        return file;
    };

    return {
        name: "vite-libav.js",
        async resolveId(source) {
            if (!source.startsWith('/_libav/')) return null;
            const filename = basename(source);
            const file = await findLibavFile(filename);
            return file || null;
        },
        configureServer(server) {
            server.middlewares.use(async (req, res, next) => {
                if (!req.url?.startsWith('/_libav/')) return next();

                const filename = basename(req.url).split('?')[0];
                if (!filename) return next();

                const file = await findLibavFile(filename);
                if (!file) return next();

                const fileType = mime.getType(filename);
                if (!fileType) return next();

                res.setHeader('Content-Type', fileType);
                return createReadStream(file).pipe(res);
            });
        },
        generateBundle: async (options) => {
            if (!options.dir) {
                return;
            }

            const assets = join(options.dir, '_libav');
            await mkdir(assets, { recursive: true });

            const modules = await readdir(IMPUT_MODULE_DIR).then(
                modules => modules.filter(m => m.startsWith('libav.js'))
            );

            for (const module of modules) {
                const distFolder = join(IMPUT_MODULE_DIR, module, 'dist/');
                await cp(distFolder, assets, { recursive: true });
            }
        }
    }
})();

const enableCOEP: PluginOption = {
    name: "isolation",
    configureServer(server) {
        server.middlewares.use((req, res, next) => {
            // Determine if we should apply COOP/COEP headers
            // We want them generally for libav (SharedArrayBuffer)
            // BUT we must exclude the Bilibili downloader guide page because it contains
            // a Bilibili iframe which gets blocked by COOP/COEP.
            const requestPath = req.url || "";
            const isGuidePage = requestPath.includes("youtube-video-downloader");
            const isAccountPage = /^\/[a-z]{2}\/account(?:[/?#]|$)/.test(requestPath);

            if (!isGuidePage && !isAccountPage) {
                res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
                res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
            }
            next();
        })
    }
};

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const apiUrl = env.WEB_DEFAULT_API || 'http://192.168.1.12:9000';
    const wsUrl = apiUrl.replace(/^http/, 'ws');

    return {
        resolve: {
            // Excalidraw is distributed as several ESM chunks that all import
            // React. In a pnpm workspace those imports can otherwise resolve
            // through different package paths, producing multiple React
            // runtimes and an invalid hook dispatcher at runtime.
            dedupe: ["react", "react-dom"],
            alias: {
                'roughjs/bin/rough': 'roughjs/bin/rough.js',
            },
        },
        plugins: [
            basicSSL(), // 临时禁用 HTTPS 以避免混合内容错误
            sveltekit(),
            enableCOEP,
            exposeLibAV,
            exposeMusicOcr
        ],
        build: {
            rollupOptions: {
                output: {
                    manualChunks: (id) => {
                        if (id.includes('/web/i18n') && id.endsWith('.json')) {
                            const lang = id.split('/web/i18n/')?.[1].split('/')?.[0];
                            if (lang) {
                                return `i18n_${lang}`;
                            }
                        }
                    }
                }
            }
        }, server: {
            host: '0.0.0.0', // 允许外部访问
            port: 5173,
            fs: {
                allow: [
                    searchForWorkspaceRoot(process.cwd())
                ]
            },
            proxy: {
                '/api': {
                    target: apiUrl,
                    changeOrigin: true,
                    rewrite: (path) => path.replace(/^\/api/, '')
                },
                '/ws': {
                    target: wsUrl,
                    ws: true,
                    changeOrigin: true
                }
            }
        },
        optimizeDeps: {
            exclude: ["@imput/libav.js-remux-cli", "@imput/libav.js-encode-cli"]
        },
    };
});
