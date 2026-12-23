import { currentApiURL } from './api-url';
import { getClerkToken } from '$lib/state/clerk';
import { showMembershipUpgradeDialog } from '$lib/membership/gate';

type ChapterMetadata = {
    duration: number | null;
    chapters: { time: number; title: string }[];
    description: string;
};

export async function readChapters(url: string): Promise<ChapterMetadata | null> {
    const token = await getClerkToken();
    if (!token) {
        await showMembershipUpgradeDialog('music_timestamp', 'SIGN_IN_REQUIRED');
        return null;
    }
    const response = await fetch(`${currentApiURL()}/user/music-timestamps`, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(55000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ url }),
    });
    if (response.status === 401 || response.status === 403) {
        await showMembershipUpgradeDialog('music_timestamp',
            response.status === 401 ? 'SIGN_IN_REQUIRED' : 'MEMBERSHIP_REQUIRED');
        return null;
    }
    if (!response.ok) throw new Error(response.status === 400 ? 'unsupported' : 'loadError');
    return (await response.json()).data;
}

export type RecognizedSong = { time: number; title: string };
export type RecognitionStage = 'audio' | 'listen' | 'names';
type Job = {
    id: string; status: 'running' | 'done' | 'failed'; stage: RecognitionStage; progress: number;
    duration?: number; songs?: RecognizedSong[]; code?: string;
};

async function callRecognition(path = '', body?: object) {
    const token = await getClerkToken();
    if (!token) throw new Error('SIGN_IN_REQUIRED');
    const response = await fetch(`${currentApiURL()}/user/song-recognition${path}`, {
        method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: body && JSON.stringify(body),
    });
    const answer = await response.json();
    if (!response.ok) throw new Error(answer?.error?.code ?? 'FAILED');
    return answer.data;
}

/** Song recognition is limited to accounts enabled on the server. */
export async function canRecognizeSongs(): Promise<boolean> {
    try { return (await callRecognition()).enabled === true; }
    catch { return false; }
}

export async function recognizeSongs(url: string, active: () => boolean, report: (job: Job) => void) {
    let job: Job = await callRecognition('', { url });
    let misses = 0;
    while (active() && job.status === 'running') {
        report(job);
        await new Promise(resolve => setTimeout(resolve, 1500));
        // A dropped poll must not lose work which is still running on the server.
        try { job = await callRecognition('/' + job.id); misses = 0; }
        catch (error) {
            if (++misses >= 5 || (error instanceof Error && error.message === 'NOT_FOUND')) throw error;
        }
    }
    if (job.status === 'failed') throw new Error(job.code ?? 'FAILED');
    return { duration: job.duration ?? null, songs: job.songs ?? [] };
}
