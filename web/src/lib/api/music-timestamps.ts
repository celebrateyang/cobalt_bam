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
