import type { CobaltFileUrlType, CobaltSaveRequestBody } from "$lib/types/api";
import type { DownloadModeOption } from "$lib/types/settings";
import type { MeowbaltEmotions } from "$lib/types/meowbalt";
import type { MembershipEligibilityReason, MembershipFeature } from "$lib/api/membership";
import type { SaveContext, SaveOutcome } from "$lib/analytics/saving";

type YoutubeClipDialog = { id: string; type: 'youtube-clip'; sourceUrl: string; sourceDuration: number; limit: number;
    // Present when the complete video may be downloaded in the usual way.
    onFull?: (audioOnly: boolean) => void;
    downloadMode?: DownloadModeOption; audioFormat?: CobaltSaveRequestBody['audioFormat']; audioBitrate?: CobaltSaveRequestBody['audioBitrate'] };

export type DialogButton = {
    text: string,
    description?: string,
    color?: "red",
    main: boolean,
    timeout?: number, // milliseconds
    action: () => unknown | Promise<unknown>
}

export type SmallDialogIcons = "warn-red";

export type DialogPickerItem = {
    type?: 'photo' | 'video' | 'gif',
    url: string,
    filename?: string,
    thumb?: string,
    kind?: 'video' | 'audio' | 'mute',
    label?: string,
    note?: string,
}

export type DialogBatchItem = {
    url: string,
    playlistPosition?: number,
    title?: string,
    duration?: number,
    itemKey?: string,
    availability?: "available" | "platform_restricted",
};

type Dialog = {
    id: string,
    dismissable?: boolean,
};

type SmallDialog = Dialog & {
    type: "small",
    meowbalt?: MeowbaltEmotions,
    icon?: SmallDialogIcons,
    title?: string,
    bodyText?: string,
    bodyHtml?: string,
    bodySubText?: string,
    buttons?: DialogButton[],
    leftAligned?: boolean,
};

type DownloadOfferDialog = Dialog & {
    type: "download-offer",
    currentPoints: number,
    requiredPoints: number,
    redirectPath?: string | null,
    source?: "single_download" | "batch_download",
    onLeave?: () => void,
};

type MobileLargeDownloadDialog = Dialog & {
    type: "mobile-large-download";
    sourceUrl: string;
    size: string;
    transferPath: string;
    smallerText?: string;
    onDecision: (decision: boolean | "smaller") => void;
};

export type YoutubeMobileQualityOption = {
    value: string;
    text: string;
    note?: string;
    recommended?: boolean;
};

type YoutubeMobileQualityDialog = Dialog & {
    type: "youtube-mobile-quality";
    sourceUrl: string;
    transferPath: string;
    bodyText: string;
    options: YoutubeMobileQualityOption[];
    onDecision: (choice: string | null) => void;
};

type PickerDialog = Dialog & {
    type: "picker",
    items?: DialogPickerItem[],
    buttons?: DialogButton[],
};

type SavingDialog = Dialog & {
    type: "saving",
    bodyText?: string,
    url?: string,
    file?: File,
    urlType?: CobaltFileUrlType,
    onSaveResult?: (outcome: SaveOutcome) => void,
    saveContext?: SaveContext,
};

type TikTokDownloadDialog = Dialog & {
    type: "tiktok-download",
    title?: string,
    filename: string,
    urls: string[],
    extensionUrls?: string[],
    sourceUrl?: string,
};

type PreviewDownloadDialog = Dialog & {
    type: "preview-download",
    service?: string,
    subtitleSourceUrl?: string,
    title?: string,
    filename: string,
    urls: string[],
    extensionUrls?: string[],
    mediaType?: "video" | "audio" | "image",
    autoSave?: boolean,
    amazonHls?: boolean,
    skipDirectFetch?: boolean,
    noticeText?: string,
    showExtensionInstallLink?: boolean,
    extensionPromptTitleKey?: string,
    extensionPromptBodyKey?: string,
    extensionPromptKey?: string,
};

type BatchDialog = Dialog & {
    type: "batch",
    title?: string,
    items: DialogBatchItem[],
    downloadedItems?: DialogBatchItem[],
    collectionTotalCount?: number,
    collectionKey?: string,
    collectionSourceUrl?: string,
    downloadMode?: DownloadModeOption,
    selectedUrls?: string[],
    autoStart?: boolean,
};

type FeedbackDialog = Dialog & {
    type: "feedback",
    title?: string,
    initialVideoUrl?: string,
    initialPhenomenon?: string,
};

type XinpianchangDownloadDialog = Dialog & {
    type: 'xinpianchang-download',
    sourceUrl: string,
    platform?: 'xinpianchang' | 'magnific',
};

type RedditPhotosDialog = Dialog & {
    type: 'reddit-photos',
    sourceUrl: string,
    confirmedPhotos: boolean,
    errorText?: string,
};

type MembershipUpgradeDialog = Dialog & {
    type: "membership-upgrade",
    feature: MembershipFeature,
    reason?: MembershipEligibilityReason,
    returnPath?: string | null,
};

export type DialogInfo = YoutubeClipDialog | MobileLargeDownloadDialog | YoutubeMobileQualityDialog | DownloadOfferDialog | SmallDialog | PickerDialog | SavingDialog | TikTokDownloadDialog | PreviewDownloadDialog | BatchDialog | FeedbackDialog | MembershipUpgradeDialog | XinpianchangDownloadDialog | RedditPhotosDialog;
