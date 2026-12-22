import test from 'node:test';
import assert from 'node:assert/strict';
import { createAnalyzer, sampleRate, mergeCandidates } from '../src/lib/music-analysis.js';

const tone = (t, hz = 220) => Math.sin(2 * Math.PI * t * hz);

function analyze(signal) {
    const analyzer = createAnalyzer();
    const pcm = Int16Array.from({ length: 42 * sampleRate }, (_, i) => signal(i / sampleRate) * 16000);
    for (let i = 0; i < pcm.length; i += 4093) analyzer.push(pcm.subarray(i, i + 4093));
    assert.equal(analyzer.seconds, 42);
    return analyzer.finish();
}

test('silence, a steady tone and a volume step are not transitions', () => {
    assert.deepEqual(analyze(() => 0), []);
    assert.deepEqual(analyze(t => tone(t)), []);
    assert.deepEqual(analyze(t => tone(t) * (t < 20 ? .25 : 1)), []);
});

test('resume after silence wins over a nearby change in spectrum', () => {
    assert.deepEqual(analyze(t => t < 19 ? tone(t) : t < 20 ? 0 : tone(t, 1900)),
        [{ time: 20, reason: 'gap' }]);
});

test('abrupt and crossfaded switches between tones', () => {
    for (const width of [0, 4]) {
        const cuts = analyze(t => {
            const mix = width ? Math.min(1, Math.max(0, (t - 20) / width + .5)) : Number(t >= 20);
            return (1 - mix) * tone(t) + mix * tone(t, 1900);
        });
        assert.equal(cuts.length, 1);
        assert.equal(cuts[0].reason, 'spectrum');
        assert.ok(Math.abs(cuts[0].time - 20) <= 1);
    }
});

test('align nearby OCR to a cut, retain unmatched suggestions and avoid duplicates', () => {
    assert.deepEqual(mergeCandidates([], []), []);
    const rows = mergeCandidates([{ time: 19, reason: 'gap' }, { time: 35, reason: 'spectrum' }],
        [{time: 0, title: 'Intro'}, {time: 20, title: 'Two'}, {time: 50, title: 'Three'}]);
    assert.deepEqual(rows.map(({time,title}) => [time,title]), [[0,'Intro'],[19,'Two'],[35,''],[50,'Three']]);
});
