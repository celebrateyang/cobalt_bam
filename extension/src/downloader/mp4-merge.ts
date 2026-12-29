// Joins fragmented MP4 tracks (such as Bilibili's separate video and audio
// files) into one regular MP4. Samples are copied as they are, never
// re-encoded, and media data stays in Blob slices so long videos do not have
// to fit in memory.

type Box = { type: string; start: number; body: number; end: number };
type Sample = { size: number; duration: number; cts: number; sync: boolean };
type Chunk = { source: Blob; offset: number; size: number; samples: number; time: number };
type Edit = { duration: number; mediaTime: number };
type Track = {
    timescale: number;
    movieTimescale: number;
    edits: Edit[];
    moov: Uint8Array;
    trak: Box;
    samples: Sample[];
    chunks: Chunk[];
    firstDecodeTime: number;
};

const MAX_HEADER = 64 * 1024 * 1024;
const MOVIE_TIMESCALE = 1000;

const invalid = (detail: string) => new Error(`The media file could not be processed (${detail}).`);
const viewOf = (data: Uint8Array) => new DataView(data.buffer, data.byteOffset, data.byteLength);
const readBytes = async (blob: Blob, start: number, end: number) =>
    new Uint8Array(await blob.slice(start, end).arrayBuffer());

const readBoxHeader = (view: DataView, offset: number, limit: number): Box => {
    if (offset + 8 > view.byteLength) throw invalid('truncated box');
    let size = view.getUint32(offset);
    let header = 8;
    const type = String.fromCharCode(...[4, 5, 6, 7].map((i) => view.getUint8(offset + i)));
    if (size === 1) {
        if (offset + 16 > view.byteLength) throw invalid('truncated box');
        size = Number(view.getBigUint64(offset + 8));
        header = 16;
    } else if (size === 0) {
        size = limit - offset;
    }
    if (size < header || offset + size > limit) throw invalid(`bad ${type} box`);
    return { type, start: offset, body: offset + header, end: offset + size };
};

const childBoxes = (data: Uint8Array, start: number, end: number) => {
    const view = viewOf(data);
    const boxes: Box[] = [];
    for (let offset = start; offset < end;) {
        const box = readBoxHeader(view, offset, end);
        boxes.push(box);
        offset = box.end;
    }
    return boxes;
};

const findBox = (data: Uint8Array, parent: { body: number; end: number }, ...path: string[]): Box | undefined => {
    let current: Box | undefined;
    let scope = parent;
    for (const type of path) {
        current = childBoxes(data, scope.body, scope.end).find((box) => box.type === type);
        if (!current) return undefined;
        scope = current;
    }
    return current;
};

const needBox = (data: Uint8Array, parent: { body: number; end: number }, ...path: string[]) => {
    const box = findBox(data, parent, ...path);
    if (!box) throw invalid(`missing ${path.join('/')}`);
    return box;
};

const readTimescale = (data: Uint8Array, box: Box) => {
    const view = viewOf(data);
    const timescale = view.getUint32(box.body + (view.getUint8(box.body) === 1 ? 20 : 12));
    if (!timescale) throw invalid('bad timescale');
    return timescale;
};

const readEdits = (data: Uint8Array, trak: Box): Edit[] => {
    const elst = findBox(data, trak, 'edts', 'elst');
    if (!elst) return [];
    const view = viewOf(data);
    const wide = view.getUint8(elst.body) === 1;
    const count = view.getUint32(elst.body + 4);
    const edits: Edit[] = [];
    for (let i = 0, at = elst.body + 8; i < count; i += 1, at += wide ? 20 : 12) {
        edits.push(wide
            ? { duration: Number(view.getBigUint64(at)), mediaTime: Number(view.getBigInt64(at + 8)) }
            : { duration: view.getUint32(at), mediaTime: view.getInt32(at + 4) });
    }
    return edits;
};

const readTrack = async (source: Blob): Promise<Track> => {
    let track: Track | undefined;
    let trackId = 0;
    let defaults = { duration: 0, size: 0, flags: 0 };
    let decodeTime = 0;

    for (let offset = 0; offset < source.size;) {
        const header = await readBytes(source, offset, Math.min(offset + 16, source.size));
        const relative = readBoxHeader(viewOf(header), 0, source.size - offset);
        const size = relative.end;
        if (relative.type === 'moov' || relative.type === 'moof') {
            if (size > MAX_HEADER) throw invalid('oversized header');
            const data = await readBytes(source, offset, offset + size);
            const root = { body: relative.body, end: size };
            const view = viewOf(data);

            if (relative.type === 'moov') {
                const traks = childBoxes(data, root.body, root.end).filter((box) => box.type === 'trak');
                if (traks.length !== 1 || track) throw invalid('unexpected track layout');
                const trak = traks[0];
                const tkhd = needBox(data, trak, 'tkhd');
                trackId = view.getUint32(tkhd.body + (view.getUint8(tkhd.body) === 1 ? 20 : 12));
                const trex = needBox(data, root, 'mvex', 'trex');
                defaults = {
                    duration: view.getUint32(trex.body + 12),
                    size: view.getUint32(trex.body + 16),
                    flags: view.getUint32(trex.body + 20),
                };
                track = {
                    timescale: readTimescale(data, needBox(data, trak, 'mdia', 'mdhd')),
                    movieTimescale: readTimescale(data, needBox(data, root, 'mvhd')),
                    edits: readEdits(data, trak),
                    moov: data,
                    trak,
                    samples: [],
                    chunks: [],
                    firstDecodeTime: 0,
                };
            } else {
                if (!track) throw invalid('fragment before header');
                for (const traf of childBoxes(data, root.body, root.end).filter((box) => box.type === 'traf')) {
                    const tfhd = needBox(data, traf, 'tfhd');
                    const tfhdFlags = view.getUint32(tfhd.body) & 0xffffff;
                    if (view.getUint32(tfhd.body + 4) !== trackId) throw invalid('unexpected track');
                    let at = tfhd.body + 8;
                    let base = offset;
                    if (tfhdFlags & 0x1) { base = Number(view.getBigUint64(at)); at += 8; }
                    if (tfhdFlags & 0x2) at += 4;
                    const local = { ...defaults };
                    if (tfhdFlags & 0x8) { local.duration = view.getUint32(at); at += 4; }
                    if (tfhdFlags & 0x10) { local.size = view.getUint32(at); at += 4; }
                    if (tfhdFlags & 0x20) local.flags = view.getUint32(at);

                    const tfdt = findBox(data, traf, 'tfdt');
                    if (tfdt) {
                        const time = view.getUint8(tfdt.body) === 1
                            ? Number(view.getBigUint64(tfdt.body + 4))
                            : view.getUint32(tfdt.body + 4);
                        const last = track.samples.at(-1);
                        if (!last) {
                            track.firstDecodeTime = time;
                        } else {
                            // Keep both tracks aligned when a fragment does not start
                            // exactly where the previous one ended.
                            last.duration += time - decodeTime;
                            if (last.duration < 0) throw invalid('overlapping fragments');
                        }
                        decodeTime = time;
                    }

                    let dataAt = base;
                    for (const trun of childBoxes(data, traf.body, traf.end).filter((box) => box.type === 'trun')) {
                        const version = view.getUint8(trun.body);
                        const flags = view.getUint32(trun.body) & 0xffffff;
                        const count = view.getUint32(trun.body + 4);
                        let pos = trun.body + 8;
                        if (flags & 0x1) { dataAt = base + view.getInt32(pos); pos += 4; }
                        let firstFlags: number | undefined;
                        if (flags & 0x4) { firstFlags = view.getUint32(pos); pos += 4; }
                        const chunk: Chunk = { source, offset: dataAt, size: 0, samples: count, time: decodeTime / track.timescale };
                        for (let i = 0; i < count; i += 1) {
                            let { duration, size: sampleSize, flags: sampleFlags } = local;
                            let cts = 0;
                            if (flags & 0x100) { duration = view.getUint32(pos); pos += 4; }
                            if (flags & 0x200) { sampleSize = view.getUint32(pos); pos += 4; }
                            if (flags & 0x400) { sampleFlags = view.getUint32(pos); pos += 4; }
                            if (flags & 0x800) { cts = version ? view.getInt32(pos) : view.getUint32(pos); pos += 4; }
                            if (i === 0 && firstFlags !== undefined) sampleFlags = firstFlags;
                            track.samples.push({ size: sampleSize, duration, cts, sync: !(sampleFlags & 0x10000) });
                            chunk.size += sampleSize;
                            decodeTime += duration;
                        }
                        if (chunk.offset < 0 || chunk.offset + chunk.size > source.size) throw invalid('incomplete data');
                        if (count) track.chunks.push(chunk);
                        dataAt += chunk.size;
                    }
                }
            }
        }
        offset += size;
    }
    if (!track?.samples.length) throw invalid('no samples');
    return track;
};

const concat = (parts: Uint8Array[]) => {
    const output = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
    let offset = 0;
    for (const part of parts) { output.set(part, offset); offset += part.length; }
    return output;
};
const u32 = (...values: number[]) => {
    const output = new Uint8Array(values.length * 4);
    const view = viewOf(output);
    values.forEach((value, index) => view.setUint32(index * 4, value >>> 0));
    return output;
};
const box = (type: string, ...parts: Uint8Array[]) => {
    const body = concat(parts);
    return concat([u32(body.length + 8), Uint8Array.from(type, (char) => char.charCodeAt(0)), body]);
};

const runs = (values: number[]) => {
    const output: number[] = [];
    for (const value of values) {
        if (output.length && output[output.length - 1] === value) output[output.length - 2] += 1;
        else output.push(1, value);
    }
    return output;
};

// Version 0 headers hold 32-bit times, which is enough for days of video.
const withDuration = (data: Uint8Array, source: Box, duration: number, change?: (view: DataView, wide: boolean) => void) => {
    const copy = data.slice(source.start, source.end);
    const view = viewOf(copy);
    const wide = view.getUint8(8) === 1;
    const at = 8 + (source.type === 'tkhd' ? (wide ? 28 : 20) : (wide ? 24 : 16));
    if (wide) view.setBigUint64(at, BigInt(duration)); else view.setUint32(at, duration);
    change?.(view, wide);
    return copy;
};

const buildTrak = (track: Track, id: number, chunkOffsets: number[]) => {
    const { moov, trak, samples, chunks, timescale, movieTimescale } = track;
    const mdia = needBox(moov, trak, 'mdia');
    const minf = needBox(moov, mdia, 'minf');
    const raw = (item: Box) => moov.slice(item.start, item.end);

    let decode = 0;
    let presentationEnd = 0;
    for (const sample of samples) {
        presentationEnd = Math.max(presentationEnd, decode + sample.cts + sample.duration);
        decode += sample.duration;
    }
    // Fragmented files leave the edit length open (0). A regular MP4 needs it.
    const start = Math.max(0, track.edits.find((edit) => edit.mediaTime >= 0)?.mediaTime ?? 0);
    const lead = track.edits
        .filter((edit) => edit.mediaTime < 0)
        .reduce((total, edit) => total + edit.duration / movieTimescale, track.firstDecodeTime / timescale);
    const leadTicks = Math.round(lead * MOVIE_TIMESCALE);
    const playTicks = Math.max(1, Math.round(((presentationEnd - start) / timescale) * MOVIE_TIMESCALE));
    const duration = leadTicks + playTicks;
    const edits = [...(leadTicks ? [leadTicks, -1, 0x10000] : []), playTicks, start, 0x10000];

    const chunkRuns: number[] = [];
    chunks.forEach((chunk, index) => {
        if (chunkRuns.at(-2) !== chunk.samples) chunkRuns.push(index + 1, chunk.samples, 1);
    });
    const deltas = runs(samples.map((sample) => sample.duration));
    const offsets = runs(samples.map((sample) => sample.cts));
    const hasOffsets = samples.some((sample) => sample.cts);
    const syncSamples = samples.flatMap((sample, index) => (sample.sync ? [index + 1] : []));

    const stbl = box('stbl',
        raw(needBox(moov, minf, 'stbl', 'stsd')),
        box('stts', u32(0, deltas.length / 2), u32Large(deltas)),
        ...(hasOffsets
            ? [box('ctts', u32(samples.some((sample) => sample.cts < 0) ? 0x1000000 : 0, offsets.length / 2), u32Large(offsets))]
            : []),
        ...(syncSamples.length < samples.length ? [box('stss', u32(0, syncSamples.length), u32Large(syncSamples))] : []),
        box('stsc', u32(0, chunkRuns.length / 3), u32Large(chunkRuns)),
        box('stsz', u32(0, 0, samples.length), u32Large(samples.map((sample) => sample.size))),
        box('co64', u32(0, chunkOffsets.length), u32Large(chunkOffsets.flatMap((value) => [Math.floor(value / 2 ** 32), value % 2 ** 32]))),
    );
    const data = box('trak',
        withDuration(moov, needBox(moov, trak, 'tkhd'), duration, (view, wide) => view.setUint32(8 + (wide ? 20 : 12), id)),
        box('edts', box('elst', u32(0, edits.length / 3, ...edits))),
        box('mdia',
            withDuration(moov, needBox(moov, mdia, 'mdhd'), decode),
            raw(needBox(moov, mdia, 'hdlr')),
            box('minf',
                ...childBoxes(moov, minf.body, minf.end).filter((item) => item.type !== 'stbl').map(raw),
                stbl,
            ),
        ),
    );
    return { data, duration };
};

// Spreading a long sample table into call arguments can overflow the stack.
function u32Large(values: number[]) {
    const output = new Uint8Array(values.length * 4);
    const view = viewOf(output);
    for (let i = 0; i < values.length; i += 1) view.setUint32(i * 4, values[i] >>> 0);
    return output;
}

export async function mergeFragmentedMp4(sources: Blob[], type = 'video/mp4'): Promise<Blob> {
    const tracks = await Promise.all(sources.map(readTrack));
    const ordered = tracks
        .flatMap((track, index) => track.chunks.map((chunk, position) => ({ chunk, index, position })))
        .sort((left, right) => left.chunk.time - right.chunk.time || left.index - right.index);
    const mediaSize = ordered.reduce((total, { chunk }) => total + chunk.size, 0);

    const ftyp = box('ftyp', Uint8Array.from('isom', (char) => char.charCodeAt(0)), u32(0x200),
        Uint8Array.from('isomiso2mp41', (char) => char.charCodeAt(0)));
    const buildMoov = (mediaStart: number) => {
        const offsets = tracks.map((track) => new Array<number>(track.chunks.length));
        let position = mediaStart;
        for (const item of ordered) {
            offsets[item.index][item.position] = position;
            position += item.chunk.size;
        }
        const traks = tracks.map((track, index) => buildTrak(track, index + 1, offsets[index]));
        const { moov } = tracks[0];
        const mvhd = withDuration(moov, needBox(moov, { body: 8, end: moov.length }, 'mvhd'),
            Math.max(...traks.map((trak) => trak.duration)), (view, wide) => {
                view.setUint32(8 + (wide ? 20 : 12), MOVIE_TIMESCALE);
                view.setUint32(view.byteLength - 4, tracks.length + 1);
            });
        return box('moov', mvhd, ...traks.map((trak) => trak.data));
    };
    // Offsets have a fixed width, so the header size does not depend on them.
    const mdatHeader = 16;
    const moov = buildMoov(ftyp.length + buildMoov(0).length + mdatHeader);
    const total = mediaSize + mdatHeader;
    const mdat = concat([u32(1), Uint8Array.from('mdat', (char) => char.charCodeAt(0)), u32(Math.floor(total / 2 ** 32), total % 2 ** 32)]);
    return new Blob([ftyp, moov, mdat, ...ordered.map(({ chunk }) => chunk.source.slice(chunk.offset, chunk.offset + chunk.size))], { type });
}
