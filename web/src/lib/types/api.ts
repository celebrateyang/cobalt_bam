import type { CobaltSettings } from "$lib/types/settings";

enum CobaltResponseType {
    Error = 'error',
    Picker = 'picker',
    Redirect = 'redirect',
    Tunnel = 'tunnel',
    LocalProcessing = 'local-processing',
}

export type CobaltErrorResponse = {
    status: CobaltResponseType.Error,
    error: {
        code: string,
        context?: {
            service?: string,
            domain?: string,
            limit?: number,
            sourceDuration?: number,
            current?: number,
            required?: number,
            reason?: "daily_limit" | "monthly_limit" | string,
            membership?: {
                active?: boolean,
                limits?: {
                    dailySuccessfulDownloads?: number,
                    monthlySuccessfulDownloads?: number,
                },
                usage?: {
                    dailySuccessfulDownloads?: number,
                    monthlySuccessfulDownloads?: number,
                },
                limitExceeded?: boolean,
            } | null,
        },
    },
    platformRequest?: {
        eligible: boolean,
        domain: string,
    },
};

type CobaltPartialURLResponse = {
    url: string,
    filename: string,
}

type CobaltPickerResponse = {
    status: CobaltResponseType.Picker
    service?: string,
    title?: string,
    picker: {
        type: 'photo' | 'video' | 'gif',
        url: string,
        urlCandidates?: string[],
        filename?: string,
        duration?: number,
        thumb?: string,
        kind?: 'video' | 'audio' | 'mute',
        label?: string,
        note?: string,
    }[];
    audio?: string,
    audioFilename?: string,
};

type CobaltRedirectResponse = {
    pendingDirect?: boolean,
    status: CobaltResponseType.Redirect,
    service?: string,
    directUrl?: string,
    directUrlCandidates?: string[],
    youtubeFull360?: { version: number; sourceDuration: number; height: number },
} & CobaltPartialURLResponse;

type CobaltTunnelResponse = {
    status: CobaltResponseType.Tunnel,
    type?: 'proxy' | 'merge' | 'remux' | 'mute' | 'audio' | 'gif' | 'youtube-clip',
    isHLS?: boolean,
    service?: string,
    directUrl?: string,
    directUrlCandidates?: string[],
    tunnelUrl?: string,
    youtubeClip?: { version: number; start: number; end: number; sourceDuration: number; height?: number; audioOnly?: boolean },
} & CobaltPartialURLResponse;

export type CobaltLocalProcessingResponse = {
    status: CobaltResponseType.LocalProcessing,
    type: 'proxy' | 'merge' | 'remux' | 'mute' | 'audio' | 'gif',
    service?: string,
    tunnel: string[],
    youtubeClip?: { version: number; start: number; end: number; sourceDuration: number; height: number },
    output: {
        type: string,
        filename: string,
        metadata?: CobaltFileMetadata,
        subtitles?: boolean,
    },
    audio?: {
        copy?: boolean,
        format?: string,
        bitrate?: string,
        cover?: boolean,
        cropCover?: boolean,
    },
    source?: {
        kind: 'hls' | 'direct',
        urls: string[],
        sunoEncryption?: { key: string, counter: string },
        subtitles?: string,
        cover?: string,
    },
    fallback?: {
        type: 'tunnel',
        url: string,
        filename: string,
    },
    isHLS?: boolean,
};

type CobaltDuration = {
    duration?: number,
};

export const CobaltFileMetadataKeys = [
    'album',
    'composer',
    'genre',
    'copyright',
    'title',
    'artist',
    'album_artist',
    'track',
    'date',
    'sublanguage',
];

export type CobaltFileMetadata = Record<
    typeof CobaltFileMetadataKeys[number], string | undefined
>;

export type CobaltFileUrlType = "redirect" | "tunnel";

export type CobaltSession = {
    token: string,
    exp: number,
}

export type CobaltServerInfo = {
    cobalt: {
        version: string,
        url: string,
        startTime: string,
        batchMaxItems?: number,
        durationLimit: number,
        turnstileSitekey?: string,
        services: string[]
    },
    git: {
        branch: string,
        commit: string,
        remote: string,
    }
}

// TODO: strict partial
// this allows for extra properties, which is not ideal,
// but i couldn't figure out how to make a strict partial :(
export type CobaltSaveRequestBody =
    { url: string } & Partial<Omit<CobaltSettings['save'], 'savingMethod'>> & {
        batch?: boolean;
        queueId?: string;
        filenameTitle?: string;
        bilibiliDirectBridge?: boolean;
        confirmDirectPoints?: boolean;
        youtubeClip?: { start: number; end: number; mode?: 'server' };
        youtubeFull360?: true;
        youtubeOfferSplit?: true;
        youtubeAutoQuality?: boolean;
        youtubeAutoQualityMaxBytes?: number;
    };

export type CobaltSessionResponse = CobaltSession | CobaltErrorResponse;
export type CobaltServerInfoResponse = CobaltServerInfo | CobaltErrorResponse;

export type CobaltPointsInfo = {
    outcome?: string;
    required?: number | null;
    before?: number | null;
    after?: number | null;
    holdId?: string | null;
    holdExpiresAt?: number | null;
    memberUsageId?: number;
    chargePolicy?: "standard" | "new_user_protection";
};

export type CobaltAPIResponse = (CobaltErrorResponse
                              | CobaltPickerResponse
                              | CobaltRedirectResponse
                              | CobaltTunnelResponse
                              | CobaltLocalProcessingResponse) & CobaltDuration & {
                                  points?: CobaltPointsInfo;
                                  downloadRequestId?: string;
                                  mediaImportToken?: string;
                                  mediaImportExpiresAt?: number;
                                  estimatedSizeBytes?: number;
                                  estimatedSizeSource?: "metadata" | "approximate" | "bitrate";
                                  youtubeAutoQuality?: CobaltYoutubeAutoQuality;
                                  // A smaller version phones can request instead.
                                  smallerQuality?: { quality: string; label: string; estimatedSizeBytes: number };
                              };

export type CobaltYoutubeAutoQuality = {
    fromHeight: number;
    toHeight: number;
    fromEstimatedSizeBytes: number;
    toEstimatedSizeBytes?: number;
    // Heights between toHeight and fromHeight that were skipped (phone tiers).
    alternatives?: { height: number; estimatedSizeBytes: number }[];
};
