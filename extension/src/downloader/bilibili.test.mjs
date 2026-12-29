import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const src = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = await mkdtemp(join(tmpdir(), 'fsv-bilibili-'));
test.after(() => rm(out, { recursive: true, force: true }));
for (const name of ['downloader/mp4-merge', 'downloader/bilibili-job', 'downloader/bilibili-fetch', 'downloader/filename',
    'adapters/bilibili', 'adapters/utils', 'adapters/runtime']) {
    const code = ts.transpileModule(await readFile(join(src, `${name}.ts`), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText.replace(/(from\s+['"]\.[^'"]+)(['"])/g, '$1.mjs$2');
    await mkdir(dirname(join(out, name)), { recursive: true });
    await writeFile(join(out, `${name}.mjs`), code);
}
const load = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href);

const u32 = (...values) => { const b = Buffer.alloc(values.length * 4); values.forEach((v, i) => b.writeUInt32BE(v >>> 0, i * 4)); return b; };
const box = (type, ...parts) => { const body = Buffer.concat(parts); return Buffer.concat([u32(body.length + 8), Buffer.from(type), body]); };
// Two samples per fragment, laid out the way Bilibili packages its files.
const fragmented = ({ timescale, duration, fill, fragments = 2, mediaTime = 0, cts = 0, nonSync = 0 }) => {
    const mvhd = Buffer.alloc(100); mvhd.writeUInt32BE(1000, 12);
    const tkhd = Buffer.alloc(84); tkhd.writeUInt32BE(1, 12);
    const mdhd = Buffer.alloc(24); mdhd.writeUInt32BE(timescale, 12);
    const moov = box('moov', box('mvhd', mvhd),
        box('trak', box('tkhd', tkhd), box('edts', box('elst', u32(0, 1, 0, mediaTime, 0x10000))),
            box('mdia', box('mdhd', mdhd), box('hdlr', Buffer.alloc(25)),
                box('minf', box('dinf', Buffer.alloc(4)), box('stbl', box('stsd', u32(0, 0)))))),
        box('mvex', box('trex', u32(0, 1, 1, 0, 0, 0))));
    const parts = [box('ftyp', Buffer.from('iso5'), u32(0)), moov];
    for (let i = 0; i < fragments; i += 1) {
        const make = (offset) => box('moof', box('mfhd', u32(0, i + 1)), box('traf',
            box('tfhd', u32(0x20038, 1, duration, 3, nonSync)), box('tfdt', u32(0, i * 2 * duration)),
            box('trun', u32(0xa05, 2, offset, 0, 3, cts, 5, cts))));
        parts.push(make(make(0).length + 8), box('mdat', Buffer.alloc(3, fill + i * 2), Buffer.alloc(5, fill + i * 2 + 1)));
    }
    return Buffer.concat(parts);
};
const find = (data, ...path) => {
    let start = 0; let end = data.length;
    for (const [type, nth = 0] of path.map((p) => [].concat(p))) {
        let seen = 0; let hit;
        for (let at = start; at < end;) {
            let size = data.readUInt32BE(at); let header = 8;
            if (size === 1) { size = Number(data.readBigUInt64BE(at + 8)); header = 16; }
            if (data.toString('latin1', at + 4, at + 8) === type && seen++ === nth) { hit = [at + header, at + size]; break; }
            at += size;
        }
        assert.ok(hit, `missing ${type}`);
        [start, end] = hit;
    }
    return data.subarray(start, end);
};

test('merges video and audio fragments into one regular MP4 with exact samples', async () => {
    const { mergeFragmentedMp4 } = await load('downloader/mp4-merge');
    const video = fragmented({ timescale: 1000, duration: 500, fill: 10, mediaTime: 100, cts: 100, nonSync: 0x10000 });
    const audio = fragmented({ timescale: 2000, duration: 1000, fill: 50 });
    const merged = Buffer.from(await (await mergeFragmentedMp4([new Blob([video]), new Blob([audio])])).arrayBuffer());
    assert.equal(merged.includes('moof'), false);
    for (const [index, fill] of [[0, 10], [1, 50]]) {
        const trak = ['moov', ['trak', index]];
        const stbl = [...trak, 'mdia', 'minf', 'stbl'];
        assert.equal(find(merged, ...trak, 'tkhd').readUInt32BE(12), index + 1);
        assert.equal(find(merged, ...trak, 'edts', 'elst').readUInt32BE(8), 2000);
        const co64 = find(merged, ...stbl, 'co64');
        assert.equal(co64.readUInt32BE(4), 2);
        for (let i = 0; i < 2; i += 1) {
            const at = Number(co64.readBigUInt64BE(8 + i * 8));
            assert.deepEqual([...merged.subarray(at, at + 8)],
                [...Array(3).fill(fill + i * 2), ...Array(5).fill(fill + i * 2 + 1)]);
        }
    }
    const stss = find(merged, 'moov', 'trak', 'mdia', 'minf', 'stbl', 'stss');
    assert.deepEqual([stss.readUInt32BE(4), stss.readUInt32BE(8), stss.readUInt32BE(12)], [2, 1, 3]);
    assert.equal(find(merged, 'moov', 'mvhd').readUInt32BE(16), 2000);
});

test('rejects truncated files instead of saving a broken video', async () => {
    const { mergeFragmentedMp4 } = await load('downloader/mp4-merge');
    const video = fragmented({ timescale: 1000, duration: 500, fill: 1 });
    await assert.rejects(mergeFragmentedMp4([new Blob([video.subarray(0, video.length - 4)])]), /could not be processed/);
    await assert.rejects(mergeFragmentedMp4([new Blob(['<html>denied</html>'])]), /could not be processed/);
});

const cdn = (host, cid, id) => `https://${host}/upgcxcode/1/2/${cid}/${cid}-1-${id}.m4s?sig=1`;
const dash = (cid) => ({
    video: [[80, 'hvc1'], [80, 'avc1'], [32, 'avc1']].map(([id, codecs], i) => ({ id, codecs, bandwidth: 9 - i,
        baseUrl: cdn('upos-hz-mirrorakam.akamaized.net', cid, `${id}${i}`), backupUrl: [cdn('upos-sz-a.bilivideo.com', cid, `${id}${i}`)] })),
    audio: [{ id: 30216, bandwidth: 1, baseUrl: cdn('upos-sz-a.bilivideo.com', cid, 30216) },
        { id: 30280, bandwidth: 2, baseUrl: cdn('upos-sz-a.bilivideo.com', cid, 30280) }],
});
const context = (bvid, scripts = [], entries = []) => ({
    pageUrl: `https://www.bilibili.com/video/${bvid}/`, pageTitle: 'Page title', hostname: 'www.bilibili.com',
    document: { querySelectorAll: () => scripts.map((textContent) => ({ textContent })), querySelector: () => null, getElementById: () => null },
    performanceEntries: entries.map((name) => ({ name })), genericScan: () => [],
});
const embedded = (bvid, cid) => [`window.__playinfo__=${JSON.stringify({ data: { timelength: 5000, dash: dash(cid) } })}`,
    `window.__INITIAL_STATE__=${JSON.stringify({ bvid, cid, videoData: { title: 'Embedded', cid, pages: [{ cid }] } })};`];
const withFetch = async (handler, run) => {
    const original = globalThis.fetch;
    delete globalThis.__fsvBilibiliSource;
    globalThis.fetch = handler;
    try { return await run(); } finally { globalThis.fetch = original; }
};

test('offers one video per quality, prefers H.264 and the usable host, and pairs the best audio', async () => {
    const { bilibiliAdapter } = await load('adapters/bilibili');
    const result = await withFetch(() => assert.fail('no request expected'), () =>
        bilibiliAdapter.scan(context('BV1F61ZzcEMd', embedded('BV1F61ZzcEMd', 111))));
    const videos = result.media.filter((item) => item.kind === 'video');
    assert.deepEqual(videos.map((item) => item.qualityLabel), ['1080p', '480p']);
    assert.match(videos[0].url, /bilivideo\.com.*-801\.m4s/);
    assert.match(videos[0].backupUrls[0], /akamaized/);
    assert.match(videos[0].audioUrls[0], /30280/);
    assert.equal(videos[0].filename, 'Embedded-1080p.mp4');
});

test('ignores data left over from the previous video and asks for the current one once', async () => {
    const { bilibiliAdapter } = await load('adapters/bilibili');
    const calls = [];
    const fetcher = async (url) => {
        calls.push(url);
        return Response.json({ code: 0, data: url.includes('/view?') ? { title: 'Current', cid: 222, pages: [{ cid: 222 }] } : { dash: dash(222) } });
    };
    await withFetch(fetcher, async () => {
        const stale = context('BV1hPUfzsEFC', embedded('BV1F61ZzcEMd', 111));
        for (let i = 0; i < 2; i += 1) {
            const result = await bilibiliAdapter.scan(stale);
            assert.equal(result.pageTitle, 'Current');
            assert.ok(result.media.every((item) => item.url.includes('/222/')));
        }
    });
    assert.equal(calls.length, 2);
});

test('pairs the files the player loaded when the site gives no data, and never offers a lone file', async () => {
    const { bilibiliAdapter } = await load('adapters/bilibili');
    const host = 'upos-sz-a.bilivideo.com';
    await withFetch(async () => Response.json({ code: -404 }), async () => {
        const paired = await bilibiliAdapter.scan(context('BV1F61ZzcEMd', [], [cdn(host, 111, 100022), cdn(host, 111, 30216), cdn(host, 222, 100022), cdn(host, 222, 30216)]));
        assert.ok(paired.media[0].url.includes('/222/') && paired.media[0].audioUrls[0].includes('/222/'));
        const lone = await bilibiliAdapter.scan(context('BV1F61ZzcEMd', [], [cdn(host, 111, 100022)]));
        assert.equal(lone.media.length, 0);
        assert.equal(lone.status, 'needsPlayback');
    });
});

test('switches to the next host when one refuses, continues partial answers, and removes its header rules', async () => {
    const { fetchBilibiliBlob } = await load('downloader/bilibili-fetch');
    const video = fragmented({ timescale: 1000, duration: 500, fill: 1 });
    const audio = fragmented({ timescale: 1000, duration: 500, fill: 9 });
    const rules = new Set(); const requested = [];
    globalThis.chrome = { declarativeNetRequest: { updateSessionRules: async ({ addRules = [], removeRuleIds = [] }) => {
        addRules.forEach((rule) => { assert.equal(rule.action.requestHeaders[0].value, 'https://www.bilibili.com/'); rules.add(rule.id); });
        removeRuleIds.forEach((id) => rules.delete(id));
    } } };
    const job = { tracks: [['https://a/v1', 'https://a/v2'], ['https://a/a1']], filename: 'x.mp4', referer: 'https://www.bilibili.com/' };
    await withFetch(async (url, { headers }) => {
        requested.push(url);
        if (url.endsWith('v1')) return new Response('denied', { status: 403 });
        // Answer in short pieces, as a CDN is allowed to do.
        const file = url.endsWith('v2') ? video : audio;
        const from = Number(headers.Range.match(/^bytes=(\d+)-$/)[1]);
        const to = Math.min(from + 300, file.length);
        return new Response(file.subarray(from, to), { status: 206, headers: { 'content-range': `bytes ${from}-${to - 1}/${file.length}` } });
    }, async () => {
        const blob = await fetchBilibiliBlob(job, new AbortController().signal, () => {});
        assert.equal(blob.type, 'video/mp4');
    });
    assert.ok(requested.includes('https://a/v2'));
    assert.equal(rules.size, 0);
});
