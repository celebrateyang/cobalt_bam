/** Copy for one platform, written separately for each language. */
export type PlatformCopy = {
    /** Landing page. Omitted when that language already has its own dedicated landing page. */
    h?: string; // H1, and the title unless t is set
    t?: string; // title, when it should say more than the H1
    d?: string; // meta description
    l?: string; // lede
    s?: string[]; // steps
    u?: string; // which links work
    r?: string; // what file the visitor gets
    q?: Array<[question: string, answer: string]>;
    /** Guide page. Must not repeat the landing page. */
    g?: { t: string; d: string; p: Array<[heading: string, text: string]> };
};

export type PlatformCopyKey =
    | 'wx' | 'wb' | 'tt' | 'tk' | 'tkl' | 'tka' | 'dy' | 'dya' | 'dyl' | 'bl' | 'bll' | 'iq' | 'hk' | 'ks' | 'nv' | 'xhs'
    | 'ig' | 'igr' | 'yt' | 'yts' | 'ytl' | 'fb' | 'x' | 'pin' | 'rd' | 'sn' | 'vm' | 'sc' | 'mg' | 'sp' | 'bat' | 'pll' | 'ytm';

export type PlatformCopySet = Partial<Record<PlatformCopyKey, PlatformCopy>>;
