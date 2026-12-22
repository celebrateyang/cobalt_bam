import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTrackList, metadataTracks, trackTimeline } from '../src/lib/music-timestamps.js';
import { paginate } from '../src/lib/timestamps.js';

test('parse track lists, preserve untimed entries for marking, sort chronologically', () => {
    const rows = parseTrackList('1. [03:02] Artist - Song\nIntro 0:00\nUntimed\n1\uff1a02\uff1a03 Finale');
    assert.equal(rows.length, 4);
    assert.equal(trackTimeline(rows, '').error, 'incomplete');
    rows[2].stamp = '1:00';
    assert.equal(trackTimeline(rows, '').text, '0:00 Intro\n1:00 Untimed\n3:02 Artist - Song\n1:02:03 Finale');
});

test('prefer native chapters and fall back to timed description lines only', () => {
    const description = 'track list\n0:00 One\n04:00 - Two\nhttps://youtu.be/x\nfollow us';
    const chapters = [{ time: 0, title: 'A' }, { time: 120, title: 'B' }];
    assert.equal(trackTimeline(metadataTracks({ chapters, description }), '').text, '0:00 A\n2:00 B');
    assert.equal(trackTimeline(metadataTracks({ chapters: [], description }), '').text, '0:00 One\n4:00 Two');
    assert.deepEqual(metadataTracks({ chapters: [], description: 'No timestamps' }), []);
    assert.equal(trackTimeline(parseTrackList('0:00 One 0:30 Two 1:00 Three'), '').text, '0:00 One\n0:30 Two\n1:00 Three');
});

test('reject invalid, duplicate and out-of-range times without dropping a title', () => {
    for (const [text, error] of [['0:60 A', 'incomplete'], ['0:00 A\n00:00 B', 'duplicate'], ['5:00 A', 'outside']]) {
        assert.deepEqual(trackTimeline(parseTrackList(text), '5:00'), { error, text: '' });
    }
});

test('a time inside a song title cannot split it across comments', () => {
    const { parts } = paginate('0:00 First\n0:45 Last Train 11:11\n2:30 Final', '', true, 30, true);
    assert.ok(parts.some(p => p.includes('0:45 Last Train 11:11')));
    assert.ok(parts.every(p => p.length <= 30));
    assert.equal(parts.filter(p => p.includes('FreeSaveVideo')).length, 1);
});
