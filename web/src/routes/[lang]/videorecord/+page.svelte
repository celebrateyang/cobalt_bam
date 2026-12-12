<script lang="ts">
    import { onMount, tick } from "svelte";
    import { get } from "svelte/store";
    import { page } from "$app/stores";
    import env from "$lib/env";
    import { t } from "$lib/i18n/translations";
    import { requireMembershipFeature } from "$lib/membership/gate";
    import "@excalidraw/excalidraw/index.css";

    let canvasEl: HTMLCanvasElement;
    let boardWrapEl: HTMLDivElement | null = null;
    let ctx: CanvasRenderingContext2D | null = null;

    const useExcalidrawBridge = true;
    let excalidrawHostEl: HTMLDivElement | null = null;
    let cleanupExcalidraw: (() => void) | null = null;
    let excalidrawMountToken = 0;
    let excalidrawMounted = false;
    let excalidrawApi: any = null;
    let bridgeConvertElements:
        | ((elementsSkeleton: any[] | null, opts?: any) => any[])
        | null = null;
    let bridgeAppStateGuard = false;
    let bridgeViewportVersion = 0;
    let unsubscribeBridgeScroll: (() => void) | null = null;
    let mountedExcalidrawLangCode = "";
    const excalidrawSessionName = `videorecord-bridge-${Date.now()}`;
    const fallbackHost = env.HOST || "freesavevideo.online";
    const normalizePathname = (pathname: string) => {
        if (pathname !== "/" && pathname.endsWith("/")) {
            return pathname.replace(/\/+$/, "");
        }
        return pathname;
    };
    const EXCALIDRAW_LANG_MAP: Record<string, string> = {
        de: "de-DE",
        en: "en",
        es: "es-ES",
        fr: "fr-FR",
        ja: "ja-JP",
        ko: "ko-KR",
        ru: "ru-RU",
        th: "th-TH",
        vi: "vi-VN",
        zh: "zh-CN",
    };
    const getRouteLangFromPathname = (pathname: string) => {
        const match = pathname.match(/^\/([a-z]{2})(?:\/|$)/i);
        return (match?.[1] ?? "en").toLowerCase();
    };
    const toExcalidrawLangCode = (lang: string) => {
        const normalized = lang.toLowerCase();
        return (
            EXCALIDRAW_LANG_MAP[normalized] ??
            EXCALIDRAW_LANG_MAP[normalized.slice(0, 2)] ??
            "en"
        );
    };
    let routeLang = "en";
    let excalidrawLangCode = "en";
    $: routeLang = getRouteLangFromPathname($page.url.pathname);
    $: excalidrawLangCode = toExcalidrawLangCode(routeLang);
    $: seoTitle = String($t("videorecord.seo.title"));
    $: seoDescription = String($t("videorecord.seo.description"));
    $: seoKeywords = String($t("videorecord.seo.keywords"));
    $: seoAppName = String($t("videorecord.seo.app_name"));
    $: canonicalPathname = normalizePathname($page.url.pathname);
    $: canonicalUrl = `https://${fallbackHost}${canonicalPathname}`;
    $: seoJsonLd = {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: seoAppName,
        url: canonicalUrl,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Web Browser",
        description: seoDescription,
    };

    type EnvironmentBlockReason = "wechat" | "mobile";

    let environmentChecked = false;
    let environmentBlockReason: EnvironmentBlockReason | null = null;
    $: canUseVideoRecord = environmentChecked && !environmentBlockReason;

    let drawing = false;
    let lastX = 0;
    let lastY = 0;

    let strokeColor = "#111111";
    let strokeWidth = 4;
    let tool: string = "pen";

    // text tool
    let textFontSize = 28;
    let textEditing = false;
    let textInputX = 0;
    let textInputY = 0;
    let textInputValue = "";
    let textAreaEl: HTMLTextAreaElement | undefined;
    let imageInputEl: HTMLInputElement | null = null;

    // shape tools
    let shapeStartX = 0;
    let shapeStartY = 0;
    let shapeSnapshot: ImageData | null = null;

    let showMoreTools = false;
    let laserPressed = false;
    let laserColor = "#ff3b30";
    let laserSize = 22;

    type WebEmbedItem = {
        id: string;
        url: string;
        x: number;
        y: number;
        w: number;
        h: number;
        locked?: boolean;
        hidden?: boolean;
        opacity?: number;
        flipX?: boolean;
        flipY?: boolean;
    };

    type FrameItem = {
        id: string;
        title: string;
        x: number;
        y: number;
        w: number;
        h: number;
        locked?: boolean;
        hidden?: boolean;
        opacity?: number;
        flipX?: boolean;
        flipY?: boolean;
    };

    type BridgeSlideScene = {
        elements: any[];
        appState: Record<string, unknown>;
        files: Record<string, unknown>;
    };

    type ProjectSnapshot = {
        version: 1 | 2;
        slides: string[];
        bridgeSlides?: BridgeSlideScene[];
        activeSlide: number;
        frames: FrameItem[];
        webEmbeds: WebEmbedItem[];
        settings: {
            aspectRatio: string;
            backgroundColor: string;
            canvasCornerRadius: number;
            canvasInnerPadding: number;
            cameraFillFrame?: boolean;
            cameraFillZoom?: number;
        };
    };
    let webEmbeds: WebEmbedItem[] = [];
    let draggingEmbedId: string | null = null;
    let resizingEmbedId: string | null = null;
    let selectedEmbedId: string | null = null;
    let selectedEmbedIds: string[] = [];
    let copiedFrames: FrameItem[] = [];
    let copiedEmbeds: WebEmbedItem[] = [];
    let embedDragOffsetX = 0;
    let embedDragOffsetY = 0;
    let embedResizeStartX = 0;
    let embedResizeStartY = 0;
    let embedResizeStartW = 0;
    let embedResizeStartH = 0;

    let frames: FrameItem[] = [];
    let draftingFrame = false;
    let draftFrameX = 0;
    let draftFrameY = 0;
    let draftFrameW = 0;
    let draftFrameH = 0;
    let draggingFrameId: string | null = null;
    let resizingFrameId: string | null = null;
    let selectedFrameId: string | null = null;
    let selectedFrameIds: string[] = [];
    let marqueeSelecting = false;
    let marqueeAdditive = false;
    let slideDragCandidate = false;
    let slideDragging = false;
    let slideDragStartX = 0;
    let slideDragStartY = 0;
    let slideDragCurrentX = 0;
    let marqueeX = 0;
    let marqueeY = 0;
    let marqueeW = 0;
    let marqueeH = 0;
    let marqueeStartX = 0;
    let marqueeStartY = 0;
    let frameDragOffsetX = 0;
    let frameDragOffsetY = 0;
    let frameResizeStartX = 0;
    let frameResizeStartY = 0;
    let frameResizeStartW = 0;
    let frameResizeStartH = 0;

    const clampToViewport = (x: number, y: number, w: number, h: number) => {
        if (typeof window === "undefined") return { x, y };
        const pad = 8;
        const maxX = Math.max(pad, window.innerWidth - w - pad);
        const maxY = Math.max(pad, window.innerHeight - h - pad);
        return {
            x: Math.min(maxX, Math.max(pad, x)),
            y: Math.min(maxY, Math.max(pad, y)),
        };
    };

    const snapValue = (value: number, target: number, threshold = 12) =>
        Math.abs(value - target) <= threshold ? target : value;

    let showGuideV = false;
    let showGuideH = false;
    let guideVX = 0;
    let guideHY = 0;

    let recorder: MediaRecorder | null = null;
    let chunks: Blob[] = [];
    let isRecording = false;
    let isRecordingEligibilityChecking = false;
    let isRecordingStarting = false;
    let isRecordingStopping = false;
    let recordDuration = 0;
    let recorderStopTimer: number | null = null;
    let stopHandled = false;
    let lastChunkAt = 0;
    let recordingStopCause:
        | "user"
        | "pagehide"
        | "video-ended"
        | "recorder-error"
        | "timeout"
        | "unknown" = "unknown";
    let isRecordPaused = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    // slides (basic multi-page)
    let slides: string[] = [""];
    let bridgeSlides: BridgeSlideScene[] = [
        { elements: [], appState: {}, files: {} },
    ];
    let activeSlide = 0;
    let draggingSlideIndex: number | null = null;

    let undoStack: string[] = [];
    let redoStack: string[] = [];

    // recording settings
    let showSettings = false;
    let exportFormat: "webm" | "mp4" = "mp4";
    let selectedMimeType = "video/mp4;codecs=avc1.42E01E,mp4a.40.2";
    let lastProjectSaveAt = 0;
    let autosaveTimer: number | null = null;
    let autosaveSignature = "";
    let exportNotice = "";
    let exportNoticeLevel: "info" | "warn" | "error" = "info";
    type VrNoticeParams = Record<string, string | number>;
    const tr = (key: string, params?: VrNoticeParams) =>
        String(get(t)(key, params as any));
    const setExportNotice = (
        level: "info" | "warn" | "error",
        key: string,
        params?: VrNoticeParams,
    ) => {
        exportNotice = tr(key, params);
        exportNoticeLevel = level;
    };
    let lastPreflightAt = 0;
    let showShortcutsHelp = false;
    let mobileImmersiveMode = false;
    const aspectOptions = [
        { key: "16:9", labelKey: "videorecord.settings.aspect.youtube" },
        { key: "4:3", labelKey: "videorecord.settings.aspect.classic" },
        { key: "3:4", labelKey: "videorecord.settings.aspect.portrait" },
        { key: "9:16", labelKey: "videorecord.settings.aspect.short_video" },
        { key: "1:1", labelKey: "videorecord.settings.aspect.square" },
    ];
    let aspectRatio = "16:9";
    const portraitFillAspectRatios = new Set(["9:16", "3:4"]);
    const landscapeFillAspectRatios = new Set(["16:9", "4:3", "1:1"]);
    const isPortraitFillAspectRatio = (ratio: string) => {
        if (portraitFillAspectRatios.has(ratio)) return true;
        if (landscapeFillAspectRatios.has(ratio)) return false;
        const [w, h] = ratio.split(":").map(Number);
        return Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0
            ? w < h
            : false;
    };

    const bgColors = [
        "#fefcf9",
        "#ffffff",
        "#f5f5f4",
        "#f8fafc",
        "#fff7ed",
        "#fefce8",
        "#ecfeff",
        "#f0f9ff",
        "#f5f3ff",
    ];
    let backgroundColor = bgColors[0];
    let canvasCornerRadius = 14;
    let canvasInnerPadding = 0;

    // camera overlay in recording
    let showCameraInRecord = true;
    let cameraSize = 180;
    let cameraRadius = 80;
    let cameraMargin = 24;
    let cameraCorner: "br" | "bl" | "tr" | "tl" = "br";
    let cameraMirror = true;
    let cameraFillFrame = false;
    let cameraFillFrameHydrated = false;
    let cameraFillZoom = 1;
    // < 1 shows more of the camera (blurred fill around it), > 1 crops in
    const cameraFillZoomMin = 0.5;
    const cameraFillZoomMax = 2;
    const cameraFillZoomStep = 0.1;
    type CameraCaptureProfile = "desktop" | "phone";
    let cameraCaptureProfile: CameraCaptureProfile | null = null;
    let cameraZoomMode: "none" | "hardware" | "digital" = "none";
    let cameraOffsetX = 0;
    let cameraOffsetY = 0;
    let cameraStream: MediaStream | null = null;
    let cameraVideoEl: HTMLVideoElement | null = null;
    let cameraRenderRaf = 0;
    let cameraPreviewCanvasEl: HTMLCanvasElement | null = null;
    let cameraPreviewRaf = 0;
    let showCameraAdjust = false;
    let cameraAdjustEl: HTMLDivElement;
    let cameraBackdropCanvas: HTMLCanvasElement | null = null;
    let cameraOverlayStyle = "display:none;";
    let showCameraPreview = false;
    let bridgeCompositeCanvas: HTMLCanvasElement | null = null;
    let bridgeCompositeCtx: CanvasRenderingContext2D | null = null;
    let bridgeCompositeRaf = 0;
    let draggingCameraOverlay = false;
    let cameraDragStartX = 0;
    let cameraDragStartY = 0;
    let cameraDragBaseX = 0;
    let cameraDragBaseY = 0;
    let cameraDragOriginBaseX = 0;
    let cameraDragOriginBaseY = 0;
    let cameraDragMinX = 0;
    let cameraDragMaxX = 0;
    let cameraDragMinY = 0;
    let cameraDragMaxY = 0;

    let includeMicAudio = true;
    let enableRecordCountdown = true;
    let recordCountdownSeconds = 3;
    let recordCountdownLeft = 0;
    let micDevices: MediaDeviceInfo[] = [];
    let selectedMicDeviceId = "";
    let micStream: MediaStream | null = null;
    let micAudioCtx: AudioContext | null = null;
    let micDest: MediaStreamAudioDestinationNode | null = null;
    let micProcessingNodes: AudioNode[] = [];
    let enableMicHumReduction = true;
    let micMainsFrequency: 50 | 60 = 50;
    let micLevel = 0;
    let micTestRunning = false;
    let micLevelRaf = 0;

    // cursor highlight
    let showCursorHighlight = true;
    let cursorHighlightColor = "#ff4d4f";
    let cursorHighlightSize = 20;
    let cursorInside = false;
    let cursorX = 0;
    let cursorY = 0;
    let activeSlideFocusStyle = "";

    // teleprompter (DOM overlay only; not part of canvas stream)
    let teleprompterText = "";
    let teleprompterInputPlaceholder = "";
    $: teleprompterInputPlaceholder = tr("videorecord.teleprompter.placeholder");
    let showTeleprompter = false;
    let isTeleprompterRunning = false;
    const teleprompterSpeedMin = 5;
    const teleprompterSpeedMax = 180;
    const teleprompterSpeedStep = 5;
    let teleprompterSpeed = 40; // px/s
    let teleprompterFontSize = 14;
    let teleprompterOpacity = 92;
    let teleprompterScrollTop = 0;
    let teleprompterLastTs = 0;
    let teleprompterRaf = 0;
    let teleprompterControlsExpanded = false;

    let teleprompterTextEl: HTMLTextAreaElement;
    let teleprompterPanelEl: HTMLDivElement;

    let teleprompterHydrated = false;

    // draggable teleprompter panel
    const teleprompterBaseTop = 64;
    const teleprompterBaseRight = 12;

    let teleprompterOffsetX = 0;
    let teleprompterOffsetY = 0;
    let draggingTeleprompter = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragBaseX = 0;
    let dragBaseY = 0;

    // draggable floating controls
    let floatingControlsX = 0;
    let floatingControlsY = 0;
    let draggingFloatingControls = false;
    let fcDragStartX = 0;
    let fcDragStartY = 0;
    let fcDragBaseX = 0;
    let fcDragBaseY = 0;

    // draggable slides panel (desktop only)
    let slidesPanelEl: HTMLDivElement | null = null;
    let slidesPanelOffsetX = 0;
    let slidesPanelOffsetY = 0;
    let slidesPanelHydrated = false;
    let draggingSlidesPanel = false;
    let spDragStartX = 0;
    let spDragStartY = 0;
    let spDragBaseX = 0;
    let spDragBaseY = 0;

    const startDragFloatingControls = (e: PointerEvent) => {
        draggingFloatingControls = true;
        fcDragStartX = e.clientX;
        fcDragStartY = e.clientY;
        fcDragBaseX = floatingControlsX;
        fcDragBaseY = floatingControlsY;
    };

    const getTargetCameraCaptureProfile = (): CameraCaptureProfile =>
        cameraFillFrame && isPortraitFillAspectRatio(aspectRatio)
            ? "phone"
            : "desktop";

    const shouldEnablePortraitFillZoom = () => cameraFillFrame;

    const isTouchDevice = () =>
        typeof window !== "undefined" &&
        window.matchMedia("(pointer: coarse)").matches &&
        (navigator.maxTouchPoints ?? 0) > 0;

    const sanitizeCameraFillZoom = (value: number) => {
        const rounded = Math.round(value / cameraFillZoomStep) * cameraFillZoomStep;
        return Number(
            Math.min(
                cameraFillZoomMax,
                Math.max(cameraFillZoomMin, rounded),
            ).toFixed(1),
        );
    };

    const buildCameraVideoConstraints = (
        profile: CameraCaptureProfile,
    ): MediaTrackConstraints => {
        if (profile === "phone" && !isTouchDevice()) {
            // Desktop webcams ignore a 9:16 request and return 16:9, so a
            // portrait cover crop keeps only ~32% of the width. Prefer a
            // native (uncropped) 4:3 mode, which is taller where the sensor
            // offers it; resizeMode "none" stops the browser from cropping
            // a 16:9 sensor down to 4:3 and losing width.
            return {
                facingMode: "user",
                aspectRatio: { ideal: 4 / 3 },
                width: { ideal: 1280 },
                height: { ideal: 960 },
                resizeMode: "none",
            } as MediaTrackConstraints;
        }
        if (profile === "phone") {
            return {
                facingMode: "user",
                aspectRatio: { ideal: 9 / 16 },
                width: { ideal: 720, max: 1080 },
                height: { ideal: 1280, max: 1920 },
            };
        }
        return {
            facingMode: "user",
            aspectRatio: { ideal: 16 / 9 },
            width: { ideal: 1280, max: 1920 },
            height: { ideal: 720, max: 1080 },
        };
    };

    const applyCameraTrackZoomPreference = async () => {
        const track = cameraStream?.getVideoTracks?.()[0];
        if (!track) {
            cameraZoomMode = "none";
            return;
        }

        const wantsPortraitFillZoom = shouldEnablePortraitFillZoom();
        const requestedZoom = wantsPortraitFillZoom
            ? sanitizeCameraFillZoom(cameraFillZoom)
            : 1;

        const rawCapabilities =
            typeof (track as any).getCapabilities === "function"
                ? ((track as any).getCapabilities() as Record<string, any>)
                : null;
        const zoomCapability = rawCapabilities?.zoom;
        const canApplyZoom =
            !!zoomCapability && typeof track.applyConstraints === "function";

        if (canApplyZoom) {
            const capMin = Number(zoomCapability.min);
            const capMax = Number(zoomCapability.max);
            const min = Number.isFinite(capMin) ? capMin : 1;
            const max = Number.isFinite(capMax) ? capMax : 1;
            const hardwareCovers =
                requestedZoom !== 1 &&
                requestedZoom >= min - 0.001 &&
                requestedZoom <= max + 0.001;
            // Either the camera zooms to exactly what was asked, or it goes
            // back to its neutral zoom and the crop/blur is done digitally.
            const target = hardwareCovers
                ? requestedZoom
                : Math.min(max, Math.max(min, 1));

            try {
                await track.applyConstraints({
                    advanced: [{ zoom: target } as any],
                });
                if (hardwareCovers) {
                    cameraZoomMode = "hardware";
                    return;
                }
            } catch {}
        }

        cameraZoomMode =
            wantsPortraitFillZoom && requestedZoom !== 1 ? "digital" : "none";
    };

    const ensureCameraStream = async () => {
        const targetProfile = getTargetCameraCaptureProfile();
        if (
            cameraStream &&
            cameraVideoEl &&
            cameraCaptureProfile === targetProfile
        ) {
            await applyCameraTrackZoomPreference();
            return;
        }

        if (cameraStream) {
            for (const track of cameraStream.getTracks()) track.stop();
        }
        if (cameraVideoEl) {
            cameraVideoEl.pause();
            cameraVideoEl.srcObject = null;
        }
        cameraStream = null;
        cameraVideoEl = null;

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: buildCameraVideoConstraints(targetProfile),
            audio: false,
        });
        const v = document.createElement("video");
        v.srcObject = cameraStream;
        v.muted = true;
        v.playsInline = true;
        await v.play();
        cameraVideoEl = v;
        cameraCaptureProfile = targetProfile;
        await applyCameraTrackZoomPreference();
    };

    const stopCameraStream = () => {
        if (cameraRenderRaf) cancelAnimationFrame(cameraRenderRaf);
        cameraRenderRaf = 0;
        stopBridgeComposite();
        if (cameraStream) {
            for (const track of cameraStream.getTracks()) track.stop();
        }
        if (cameraVideoEl) {
            cameraVideoEl.pause();
            cameraVideoEl.srcObject = null;
        }
        cameraStream = null;
        cameraVideoEl = null;
        cameraCaptureProfile = null;
        cameraZoomMode = "none";
    };

    const stopMicStream = () => {
        if (micStream) {
            for (const track of micStream.getTracks()) track.stop();
        }
        micStream = null;
        for (const node of micProcessingNodes) {
            try {
                node.disconnect();
            } catch {}
        }
        micProcessingNodes = [];
        if (micDest) {
            for (const track of micDest.stream.getTracks()) track.stop();
        }
        micDest = null;
        if (micAudioCtx) {
            void micAudioCtx.close();
        }
        micAudioCtx = null;
    };

    const buildMicAudioConstraints = (): MediaTrackConstraints => {
        const constraints: MediaTrackConstraints = {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
        };
        if (selectedMicDeviceId) {
            constraints.deviceId = { ideal: selectedMicDeviceId };
        }
        return constraints;
    };

    const getMainsHumFrequencies = (base: 50 | 60): number[] => {
        const freqs: number[] = [];
        for (let i = 1; i <= 4; i++) {
            freqs.push(base * i);
        }
        return freqs;
    };

    const connectMicProcessingGraph = (
        audioCtx: AudioContext,
        source: MediaStreamAudioSourceNode,
        destination: MediaStreamAudioDestinationNode,
    ): AudioNode[] => {
        let currentNode: AudioNode = source;
        const createdNodes: AudioNode[] = [];

        if (enableMicHumReduction) {
            const highpass = audioCtx.createBiquadFilter();
            highpass.type = "highpass";
            highpass.frequency.value = 85;
            highpass.Q.value = 0.707;
            currentNode.connect(highpass);
            currentNode = highpass;
            createdNodes.push(highpass);

            for (const freq of getMainsHumFrequencies(micMainsFrequency)) {
                const notch = audioCtx.createBiquadFilter();
                notch.type = "notch";
                notch.frequency.value = freq;
                notch.Q.value = 30;
                currentNode.connect(notch);
                currentNode = notch;
                createdNodes.push(notch);
            }
        }

        currentNode.connect(destination);
        return createdNodes;
    };

    type CameraSurfaceRect = {
        width: number;
        height: number;
    };

    type CameraConstraintRect = {
        left: number;
        top: number;
        width: number;
        height: number;
    };

    type CameraPlacement = {
        size: number;
        baseX: number;
        baseY: number;
        x: number;
        y: number;
        minX: number;
        maxX: number;
        minY: number;
        maxY: number;
        bounds: CameraConstraintRect;
    };

    const getCameraSurfaceSize = (): CameraSurfaceRect | null => {
        const source = getRecordingCanvas();
        if (source) {
            const rect = source.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                return { width: rect.width, height: rect.height };
            }
        }
        if (boardWrapEl) {
            const rect = boardWrapEl.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                return { width: rect.width, height: rect.height };
            }
        }
        return null;
    };

    const findFrameElement = (elements: any[] | undefined) => {
        if (!Array.isArray(elements)) return null;
        return (
            elements.find(
                (element) =>
                    !element?.isDeleted &&
                    (element?.type === "frame" ||
                        element?.type === "magicframe"),
            ) ?? null
        );
    };

    const getActiveSlideFrameBoundsInCss = (): CameraConstraintRect | null => {
        const sceneElements = excalidrawApi?.getSceneElements?.() as
            | any[]
            | undefined;
        const frame =
            findFrameElement(sceneElements) ??
            findFrameElement(bridgeSlides[activeSlide]?.elements);
        if (!frame) return null;

        const appState = (excalidrawApi?.getAppState?.() ?? {}) as Record<
            string,
            unknown
        >;
        const zoomRaw = appState.zoom as { value?: unknown } | number | null;
        const zoom =
            typeof zoomRaw === "number"
                ? zoomRaw
                : typeof zoomRaw?.value === "number"
                  ? zoomRaw.value
                  : 1;
        const scrollX =
            typeof appState.scrollX === "number" ? appState.scrollX : 0;
        const scrollY =
            typeof appState.scrollY === "number" ? appState.scrollY : 0;

        const x = Number(frame.x) || 0;
        const y = Number(frame.y) || 0;
        const width = Math.max(1, Number(frame.width) || 0);
        const height = Math.max(1, Number(frame.height) || 0);

        const left = (x + scrollX) * zoom;
        const top = (y + scrollY) * zoom;
        const w = width * zoom;
        const h = height * zoom;
        if (
            !Number.isFinite(left) ||
            !Number.isFinite(top) ||
            !Number.isFinite(w) ||
            !Number.isFinite(h) ||
            w <= 0 ||
            h <= 0
        ) {
            return null;
        }
        return { left, top, width: w, height: h };
    };

    const getCameraConstraintRect = (
        surfaceW: number,
        surfaceH: number,
    ): CameraConstraintRect => {
        const safeW = Math.max(1, surfaceW);
        const safeH = Math.max(1, surfaceH);
        const full: CameraConstraintRect = {
            left: 0,
            top: 0,
            width: safeW,
            height: safeH,
        };
        const frameCss = getActiveSlideFrameBoundsInCss();
        if (!frameCss) return full;

        const cssSurface = getCameraSurfaceSize();
        const scaleX =
            cssSurface && cssSurface.width > 0 ? safeW / cssSurface.width : 1;
        const scaleY =
            cssSurface && cssSurface.height > 0 ? safeH / cssSurface.height : 1;

        const left = frameCss.left * scaleX;
        const top = frameCss.top * scaleY;
        const right = (frameCss.left + frameCss.width) * scaleX;
        const bottom = (frameCss.top + frameCss.height) * scaleY;

        const clampedLeft = Math.max(0, Math.min(safeW - 1, left));
        const clampedTop = Math.max(0, Math.min(safeH - 1, top));
        const clampedRight = Math.max(clampedLeft + 1, Math.min(safeW, right));
        const clampedBottom = Math.max(clampedTop + 1, Math.min(safeH, bottom));

        return {
            left: clampedLeft,
            top: clampedTop,
            width: clampedRight - clampedLeft,
            height: clampedBottom - clampedTop,
        };
    };

    const resolveCameraPlacement = (
        surfaceW: number,
        surfaceH: number,
    ): CameraPlacement => {
        const safeW = Math.max(1, surfaceW);
        const safeH = Math.max(1, surfaceH);
        const bounds = getCameraConstraintRect(safeW, safeH);

        const maxAllowed = Math.max(8, Math.min(bounds.width, bounds.height));
        const preferred = Math.min(
            cameraSize,
            bounds.width * 0.5,
            bounds.height * 0.5,
        );
        const size = Math.min(maxAllowed, Math.max(24, preferred));

        const marginX = Math.min(
            cameraMargin,
            Math.max(0, (bounds.width - size) / 2),
        );
        const marginY = Math.min(
            cameraMargin,
            Math.max(0, (bounds.height - size) / 2),
        );

        const baseX =
            cameraCorner === "br" || cameraCorner === "tr"
                ? bounds.left + bounds.width - marginX - size
                : bounds.left + marginX;
        const baseY =
            cameraCorner === "br" || cameraCorner === "bl"
                ? bounds.top + bounds.height - marginY - size
                : bounds.top + marginY;

        const minX = bounds.left;
        const maxX = Math.max(bounds.left, bounds.left + bounds.width - size);
        const minY = bounds.top;
        const maxY = Math.max(bounds.top, bounds.top + bounds.height - size);

        const x = Math.max(minX, Math.min(maxX, baseX + cameraOffsetX));
        const y = Math.max(minY, Math.min(maxY, baseY + cameraOffsetY));
        return { size, baseX, baseY, x, y, minX, maxX, minY, maxY, bounds };
    };

    const clampCameraOverlayIntoSlide = () => {
        const surface = getCameraSurfaceSize();
        if (!surface) return;
        const placement = resolveCameraPlacement(surface.width, surface.height);
        const nextOffsetX = Math.round(placement.x - placement.baseX);
        const nextOffsetY = Math.round(placement.y - placement.baseY);
        if (nextOffsetX !== cameraOffsetX) cameraOffsetX = nextOffsetX;
        if (nextOffsetY !== cameraOffsetY) cameraOffsetY = nextOffsetY;
    };

    const getCameraOverlayStyle = () => {
        const surface = getCameraSurfaceSize();
        if (!surface) return "display:none;";
        if (cameraFillFrame) {
            const bounds = getCameraConstraintRect(surface.width, surface.height);
            return `left:${Math.round(bounds.left)}px; top:${Math.round(bounds.top)}px; width:${Math.round(bounds.width)}px; height:${Math.round(bounds.height)}px; border-radius:0;`;
        }
        const placement = resolveCameraPlacement(surface.width, surface.height);
        return `left:${placement.x}px; top:${placement.y}px; width:${placement.size}px; height:${placement.size}px; border-radius:${cameraRadius}px;`;
    };

    const startDragCameraOverlay = (e: PointerEvent) => {
        if (
            !isRecording ||
            !showCameraInRecord ||
            !cameraStream ||
            cameraFillFrame
        )
            return;
        const surface = getCameraSurfaceSize();
        if (!surface) return;
        const placement = resolveCameraPlacement(surface.width, surface.height);
        draggingCameraOverlay = true;
        cameraDragStartX = e.clientX;
        cameraDragStartY = e.clientY;
        cameraDragBaseX = placement.x;
        cameraDragBaseY = placement.y;
        cameraDragOriginBaseX = placement.baseX;
        cameraDragOriginBaseY = placement.baseY;
        cameraDragMinX = placement.minX;
        cameraDragMaxX = placement.maxX;
        cameraDragMinY = placement.minY;
        cameraDragMaxY = placement.maxY;
        e.preventDefault();
        e.stopPropagation();
    };

    const refreshMicDevices = async () => {
        try {
            const all = await navigator.mediaDevices.enumerateDevices();
            micDevices = all.filter((d) => d.kind === "audioinput");
            if (!selectedMicDeviceId && micDevices[0]) {
                selectedMicDeviceId = micDevices[0].deviceId;
            }
        } catch (e) {
            console.warn("enumerate mic devices failed", e);
        }
    };

    const stopMicLevelTest = () => {
        micTestRunning = false;
        micLevel = 0;
        if (micLevelRaf) cancelAnimationFrame(micLevelRaf);
        micLevelRaf = 0;
    };

    const runMicLevelTest = async () => {
        if (micTestRunning) {
            stopMicLevelTest();
            return;
        }
        try {
            const testStream = await navigator.mediaDevices.getUserMedia({
                audio: buildMicAudioConstraints(),
                video: false,
            });
            const AC =
                window.AudioContext ||
                (
                    window as unknown as {
                        webkitAudioContext?: typeof AudioContext;
                    }
                ).webkitAudioContext;
            if (!AC) {
                setExportNotice("warn", "videorecord.notice.mic_test_unsupported");
                for (const t of testStream.getTracks()) t.stop();
                return;
            }

            const testCtx = new AC();
            const src = testCtx.createMediaStreamSource(testStream);
            const analyser = testCtx.createAnalyser();
            analyser.fftSize = 1024;
            src.connect(analyser);
            const data = new Uint8Array(analyser.frequencyBinCount);
            let peak = 0;
            micTestRunning = true;

            const tick = () => {
                if (!micTestRunning) return;
                analyser.getByteTimeDomainData(data);
                let sum = 0;
                for (let i = 0; i < data.length; i++) {
                    const v = (data[i] - 128) / 128;
                    sum += Math.abs(v);
                }
                micLevel = Math.min(1, (sum / data.length) * 3.2);
                if (micLevel > peak) peak = micLevel;
                micLevelRaf = requestAnimationFrame(tick);
            };
            tick();

            window.setTimeout(() => {
                const finalPeak = peak;
                stopMicLevelTest();
                for (const t of testStream.getTracks()) t.stop();
                void testCtx.close();
                if (finalPeak < 0.02) {
                    setExportNotice("warn", "videorecord.notice.mic_test_low_input");
                } else {
                    setExportNotice("info", "videorecord.notice.mic_test_passed");
                }
            }, 3500);
        } catch (e) {
            setExportNotice("error", "videorecord.notice.mic_test_failed");
        }
    };

    const drawRoundRectPath = (
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
    ) => {
        if (!ctx) return;
        const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2));
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    };

    type CameraCoverCrop = {
        sx: number;
        sy: number;
        sw: number;
        sh: number;
        // where the crop lands inside the target box (fractions 0..1);
        // smaller than the box when zoomed out past the camera's edges
        ox: number;
        oy: number;
        ow: number;
        oh: number;
        backdrop: boolean;
    };

    const resolveCameraCoverCrop = (
        sourceW: number,
        sourceH: number,
        targetW: number,
        targetH: number,
        profile: CameraCaptureProfile,
        zoom = 1,
    ): CameraCoverCrop => {
        const srcW = Math.max(1, sourceW);
        const srcH = Math.max(1, sourceH);
        const dstW = Math.max(1, targetW);
        const dstH = Math.max(1, targetH);

        const srcRatio = srcW / srcH;
        const dstRatio = dstW / dstH;
        let sw = srcW;
        let sh = srcH;

        if (srcRatio > dstRatio) {
            sw = srcH * dstRatio;
        } else if (srcRatio < dstRatio) {
            sh = srcW / dstRatio;
        }

        const safeZoom =
            Number.isFinite(zoom) && zoom > 0 ? Math.max(0.25, zoom) : 1;
        // Window of the source that maps onto the whole target box.
        const winW = sw / safeZoom;
        const winH = sh / safeZoom;
        // Zooming out can ask for more than the camera has: show what
        // exists and leave the rest of the box for the blurred backdrop.
        sw = Math.max(1, Math.min(srcW, winW));
        sh = Math.max(1, Math.min(srcH, winH));
        const ow = Math.min(1, sw / winW);
        const oh = Math.min(1, sh / winH);

        const maxSx = Math.max(0, srcW - sw);
        const maxSy = Math.max(0, srcH - sh);
        const anchorX = 0.5;
        // In phone profile, keep a touch more headroom when vertical crop is needed.
        const anchorY = profile === "phone" ? 0.44 : 0.5;
        const sx = Math.round(maxSx * anchorX);
        const sy = Math.round(maxSy * anchorY);

        return {
            sx: Math.max(0, Math.min(maxSx, sx)),
            sy: Math.max(0, Math.min(maxSy, sy)),
            sw: Math.max(1, Math.round(sw)),
            sh: Math.max(1, Math.round(sh)),
            ox: (1 - ow) / 2,
            oy: (1 - oh) * anchorY,
            ow,
            oh,
            backdrop: ow < 0.999 || oh < 0.999,
        };
    };

    const drawCameraVideoCover = (
        c: CanvasRenderingContext2D,
        videoEl: HTMLVideoElement,
        dx: number,
        dy: number,
        dw: number,
        dh: number,
        mirrored: boolean,
        profile: CameraCaptureProfile,
        zoom = 1,
    ) => {
        const targetW = Math.max(1, Math.round(dw));
        const targetH = Math.max(1, Math.round(dh));
        const sourceW = Math.max(1, videoEl.videoWidth || targetW);
        const sourceH = Math.max(1, videoEl.videoHeight || targetH);
        const crop = resolveCameraCoverCrop(
            sourceW,
            sourceH,
            targetW,
            targetH,
            profile,
            zoom,
        );

        c.save();
        if (mirrored) {
            c.translate(dx + targetW, dy);
            c.scale(-1, 1);
        } else {
            c.translate(dx, dy);
        }

        if (crop.backdrop) {
            drawCameraBackdrop(c, videoEl, sourceW, sourceH, targetW, targetH);
        }

        c.drawImage(
            videoEl,
            crop.sx,
            crop.sy,
            crop.sw,
            crop.sh,
            crop.ox * targetW,
            crop.oy * targetH,
            crop.ow * targetW,
            crop.oh * targetH,
        );
        c.restore();
    };

    // Blurred, slightly darkened cover fill behind a zoomed-out camera.
    // Drawn by shrinking the frame onto a tiny canvas and scaling it back
    // up, which blurs it on every browser (ctx.filter is not universal).
    const drawCameraBackdrop = (
        c: CanvasRenderingContext2D,
        videoEl: HTMLVideoElement,
        sourceW: number,
        sourceH: number,
        targetW: number,
        targetH: number,
    ) => {
        const smallW = Math.max(4, Math.round(targetW / 24));
        const smallH = Math.max(4, Math.round(targetH / 24));
        if (!cameraBackdropCanvas) {
            cameraBackdropCanvas = document.createElement("canvas");
        }
        const small = cameraBackdropCanvas;
        if (small.width !== smallW) small.width = smallW;
        if (small.height !== smallH) small.height = smallH;
        const sctx = small.getContext("2d");
        if (!sctx) return;
        const cover = resolveCameraCoverCrop(
            sourceW,
            sourceH,
            targetW,
            targetH,
            "desktop",
            1,
        );
        sctx.imageSmoothingEnabled = true;
        sctx.drawImage(
            videoEl,
            cover.sx,
            cover.sy,
            cover.sw,
            cover.sh,
            0,
            0,
            smallW,
            smallH,
        );
        c.imageSmoothingEnabled = true;
        c.drawImage(small, 0, 0, smallW, smallH, 0, 0, targetW, targetH);
        c.fillStyle = "rgba(0,0,0,0.22)";
        c.fillRect(0, 0, targetW, targetH);
    };

    // DOM preview of the camera, drawn with the same crop as the recording.
    const drawCameraPreviewFrame = () => {
        cameraPreviewRaf = 0;
        const canvas = cameraPreviewCanvasEl;
        if (!canvas || !cameraVideoEl) return;
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const w = Math.max(1, Math.round(rect.width * dpr));
            const h = Math.max(1, Math.round(rect.height * dpr));
            if (canvas.width !== w) canvas.width = w;
            if (canvas.height !== h) canvas.height = h;
            const pctx = canvas.getContext("2d");
            if (pctx) {
                pctx.fillStyle = "#000";
                pctx.fillRect(0, 0, w, h);
                drawCameraVideoCover(
                    pctx,
                    cameraVideoEl,
                    0,
                    0,
                    w,
                    h,
                    cameraMirror,
                    cameraFillFrame
                        ? (cameraCaptureProfile ??
                              getTargetCameraCaptureProfile())
                        : "desktop",
                    cameraFillFrame ? getCameraDigitalZoomFactor() : 1,
                );
            }
        }
        cameraPreviewRaf = requestAnimationFrame(drawCameraPreviewFrame);
    };

    const isCameraPreviewBusy = () =>
        isRecording ||
        isRecordingStarting ||
        isRecordingStopping ||
        recordCountdownLeft > 0;

    const openCameraAdjust = async () => {
        if (showCameraAdjust) {
            closeCameraAdjust();
            return;
        }
        showCameraAdjust = true;
        if (!isCameraPreviewBusy()) {
            try {
                await ensureCameraStream();
                clampCameraOverlayIntoSlide();
            } catch {
                setExportNotice(
                    "error",
                    "videorecord.notice.camera_unavailable",
                );
                showCameraAdjust = false;
            }
        }
    };

    const closeCameraAdjust = () => {
        if (!showCameraAdjust) return;
        showCameraAdjust = false;
        // turn the camera light off again if no recording needs it
        if (!isCameraPreviewBusy()) stopCameraStream();
    };

    const onCameraAdjustOutsidePointer = (e: PointerEvent) => {
        if (!showCameraAdjust) return;
        if (cameraAdjustEl?.contains(e.target as Node)) return;
        closeCameraAdjust();
    };

    const getCameraDigitalZoomFactor = () => {
        if (!shouldEnablePortraitFillZoom()) return 1;
        if (cameraZoomMode === "hardware") return 1;
        return sanitizeCameraFillZoom(cameraFillZoom);
    };

    const drawCameraFrame = () => {
        if (
            !ctx ||
            !canvasEl ||
            !cameraVideoEl ||
            !isRecording ||
            !showCameraInRecord
        )
            return;
        const rect = canvasEl.getBoundingClientRect();
        if (cameraFillFrame) {
            const { bounds } = resolveCameraPlacement(rect.width, rect.height);
            const drawX = Math.round(bounds.left);
            const drawY = Math.round(bounds.top);
            const drawW = Math.max(1, Math.round(bounds.width));
            const drawH = Math.max(1, Math.round(bounds.height));
            ctx.save();
            ctx.fillStyle = "#000";
            ctx.fillRect(drawX, drawY, drawW, drawH);
            drawCameraVideoCover(
                ctx,
                cameraVideoEl,
                drawX,
                drawY,
                drawW,
                drawH,
                cameraMirror,
                cameraCaptureProfile ?? getTargetCameraCaptureProfile(),
                getCameraDigitalZoomFactor(),
            );
            ctx.restore();
        } else {
            const { size, x, y } = resolveCameraPlacement(
                rect.width,
                rect.height,
            );

            ctx.save();
            drawRoundRectPath(x, y, size, size, cameraRadius);
            ctx.clip();
            ctx.fillStyle = "#000";
            ctx.fillRect(x, y, size, size);
            drawCameraVideoCover(
                ctx,
                cameraVideoEl,
                x,
                y,
                size,
                size,
                cameraMirror,
                "desktop",
                1,
            );
            ctx.restore();

            ctx.save();
            drawRoundRectPath(x, y, size, size, cameraRadius);
            ctx.strokeStyle = "rgba(255,255,255,0.8)";
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
        }

        cameraRenderRaf = requestAnimationFrame(drawCameraFrame);
    };

    const startCameraRenderLoop = async () => {
        if (!showCameraInRecord || !isRecording) return;
        await ensureCameraStream();
        if (cameraRenderRaf) cancelAnimationFrame(cameraRenderRaf);
        cameraRenderRaf = requestAnimationFrame(drawCameraFrame);
    };

    const stopBridgeComposite = () => {
        if (bridgeCompositeRaf) cancelAnimationFrame(bridgeCompositeRaf);
        bridgeCompositeRaf = 0;
        bridgeCompositeCtx = null;
        bridgeCompositeCanvas = null;
    };

    const drawRoundRectPathOn = (
        c: CanvasRenderingContext2D,
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
    ) => {
        const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2));
        c.beginPath();
        c.moveTo(x + rr, y);
        c.arcTo(x + w, y, x + w, y + h, rr);
        c.arcTo(x + w, y + h, x, y + h, rr);
        c.arcTo(x, y + h, x, y, rr);
        c.arcTo(x, y, x + w, y, rr);
        c.closePath();
    };

    type RecordingCropInfo = {
        sx: number;
        sy: number;
        sw: number;
        sh: number;
        scaleX: number;
        scaleY: number;
        cropLeftCss: number;
        cropTopCss: number;
    };

    const normalizeEncodeSize = (value: number) => {
        const n = Math.max(2, Math.floor(value));
        // Keep dimensions even for better encoder compatibility on mobile.
        return n % 2 === 0 ? n : n - 1;
    };

    const getRecordingCropInfo = (
        liveSource: HTMLCanvasElement,
    ): RecordingCropInfo => {
        const srcW = Math.max(1, liveSource.width || liveSource.clientWidth || 1);
        const srcH = Math.max(
            1,
            liveSource.height || liveSource.clientHeight || 1,
        );
        const sourceRect = liveSource.getBoundingClientRect();
        const fallback: RecordingCropInfo = {
            sx: 0,
            sy: 0,
            sw: srcW,
            sh: srcH,
            scaleX: sourceRect.width > 0 ? srcW / sourceRect.width : 1,
            scaleY: sourceRect.height > 0 ? srcH / sourceRect.height : 1,
            cropLeftCss: 0,
            cropTopCss: 0,
        };

        if (sourceRect.width <= 0 || sourceRect.height <= 0) return fallback;
        const frameCss = getActiveSlideFrameBoundsInCss();
        if (!frameCss) return fallback;

        const scaleX = srcW / sourceRect.width;
        const scaleY = srcH / sourceRect.height;

        const rawSx = Math.floor(frameCss.left * scaleX);
        const rawSy = Math.floor(frameCss.top * scaleY);
        const rawEx = Math.ceil((frameCss.left + frameCss.width) * scaleX);
        const rawEy = Math.ceil((frameCss.top + frameCss.height) * scaleY);

        const sx = Math.max(0, Math.min(srcW - 1, rawSx));
        const sy = Math.max(0, Math.min(srcH - 1, rawSy));
        const ex = Math.max(sx + 1, Math.min(srcW, rawEx));
        const ey = Math.max(sy + 1, Math.min(srcH, rawEy));

        return {
            sx,
            sy,
            sw: ex - sx,
            sh: ey - sy,
            scaleX,
            scaleY,
            cropLeftCss: sx / scaleX,
            cropTopCss: sy / scaleY,
        };
    };

    const startBridgeCompositeLoop = async (
        sourceCanvas: HTMLCanvasElement,
    ) => {
        if (showCameraInRecord) {
            await ensureCameraStream();
        }

        const initialSource = getRecordingCanvas() || sourceCanvas;
        const initialCrop = getRecordingCropInfo(initialSource);
        const outputW = normalizeEncodeSize(initialCrop.sw);
        const outputH = normalizeEncodeSize(initialCrop.sh);

        const out = document.createElement("canvas");
        out.width = outputW;
        out.height = outputH;
        const outCtx = out.getContext("2d");
        if (!outCtx) throw new Error("composite ctx unavailable");
        outCtx.imageSmoothingEnabled = true;
        outCtx.imageSmoothingQuality = "high";

        bridgeCompositeCanvas = out;
        bridgeCompositeCtx = outCtx;

        const tick = () => {
            if (!bridgeCompositeCanvas || !bridgeCompositeCtx) return;

            const liveSource = getRecordingCanvas() || sourceCanvas;
            const crop = getRecordingCropInfo(liveSource);

            const w = bridgeCompositeCanvas.width;
            const h = bridgeCompositeCanvas.height;
            const outScaleX = w / Math.max(1, crop.sw);
            const outScaleY = h / Math.max(1, crop.sh);

            bridgeCompositeCtx.clearRect(0, 0, w, h);
            try {
                bridgeCompositeCtx.drawImage(
                    liveSource,
                    crop.sx,
                    crop.sy,
                    crop.sw,
                    crop.sh,
                    0,
                    0,
                    w,
                    h,
                );
            } catch {
                if (isRecording && !isRecordingStopping) {
                    setExportNotice(
                        "warn",
                        "videorecord.notice.whiteboard_temporarily_unavailable",
                    );
                }
                bridgeCompositeRaf = requestAnimationFrame(tick);
                return;
            }

            if (cameraVideoEl && showCameraInRecord) {
                if (cameraFillFrame) {
                    const surface = getCameraSurfaceSize();
                    if (!surface) {
                        bridgeCompositeRaf = requestAnimationFrame(tick);
                        return;
                    }
                    const boundsCss = getCameraConstraintRect(
                        surface.width,
                        surface.height,
                    );
                    const rawX = Math.round(
                        (boundsCss.left - crop.cropLeftCss) *
                            crop.scaleX *
                            outScaleX,
                    );
                    const rawY = Math.round(
                        (boundsCss.top - crop.cropTopCss) *
                            crop.scaleY *
                            outScaleY,
                    );
                    const rawW = Math.max(
                        1,
                        Math.round(boundsCss.width * crop.scaleX * outScaleX),
                    );
                    const rawH = Math.max(
                        1,
                        Math.round(boundsCss.height * crop.scaleY * outScaleY),
                    );
                    const drawLeft = Math.max(0, Math.min(Math.max(0, w - 1), rawX));
                    const drawTop = Math.max(0, Math.min(Math.max(0, h - 1), rawY));
                    const drawRight = Math.max(
                        drawLeft + 1,
                        Math.min(w, rawX + rawW),
                    );
                    const drawBottom = Math.max(
                        drawTop + 1,
                        Math.min(h, rawY + rawH),
                    );
                    const drawW = Math.max(1, drawRight - drawLeft);
                    const drawH = Math.max(1, drawBottom - drawTop);

                    bridgeCompositeCtx.save();
                    bridgeCompositeCtx.fillStyle = "#000";
                    bridgeCompositeCtx.fillRect(drawLeft, drawTop, drawW, drawH);
                    drawCameraVideoCover(
                        bridgeCompositeCtx,
                        cameraVideoEl,
                        drawLeft,
                        drawTop,
                        drawW,
                        drawH,
                        cameraMirror,
                        cameraCaptureProfile ?? getTargetCameraCaptureProfile(),
                        getCameraDigitalZoomFactor(),
                    );
                    bridgeCompositeCtx.restore();
                } else {
                    const surface = getCameraSurfaceSize();
                    if (!surface) {
                        bridgeCompositeRaf = requestAnimationFrame(tick);
                        return;
                    }

                    const placementCss = resolveCameraPlacement(
                        surface.width,
                        surface.height,
                    );
                    const scale =
                        Math.min(crop.scaleX, crop.scaleY) *
                        Math.min(outScaleX, outScaleY);
                    const size = Math.max(
                        16,
                        Math.round(placementCss.size * scale),
                    );
                    const x = Math.round(
                        (placementCss.x - crop.cropLeftCss) *
                            crop.scaleX *
                            outScaleX,
                    );
                    const y = Math.round(
                        (placementCss.y - crop.cropTopCss) *
                            crop.scaleY *
                            outScaleY,
                    );
                    const clampedX = Math.max(
                        0,
                        Math.min(Math.max(0, w - size), x),
                    );
                    const clampedY = Math.max(
                        0,
                        Math.min(Math.max(0, h - size), y),
                    );

                    bridgeCompositeCtx.save();
                    drawRoundRectPathOn(
                        bridgeCompositeCtx,
                        clampedX,
                        clampedY,
                        size,
                        size,
                        cameraRadius,
                    );
                    bridgeCompositeCtx.clip();
                    bridgeCompositeCtx.fillStyle = "#000";
                    bridgeCompositeCtx.fillRect(clampedX, clampedY, size, size);
                    drawCameraVideoCover(
                        bridgeCompositeCtx,
                        cameraVideoEl,
                        clampedX,
                        clampedY,
                        size,
                        size,
                        cameraMirror,
                        "desktop",
                        1,
                    );
                    bridgeCompositeCtx.restore();

                    bridgeCompositeCtx.save();
                    drawRoundRectPathOn(
                        bridgeCompositeCtx,
                        clampedX,
                        clampedY,
                        size,
                        size,
                        cameraRadius,
                    );
                    bridgeCompositeCtx.strokeStyle = "rgba(255,255,255,0.8)";
                    bridgeCompositeCtx.lineWidth = 2;
                    bridgeCompositeCtx.stroke();
                    bridgeCompositeCtx.restore();
                }
            }

            bridgeCompositeRaf = requestAnimationFrame(tick);
        };

        if (bridgeCompositeRaf) cancelAnimationFrame(bridgeCompositeRaf);
        bridgeCompositeRaf = requestAnimationFrame(tick);
        return out;
    };

    const scheduleProjectAutosave = (delay = 600) => {
        if (typeof window === "undefined") return;
        if (autosaveTimer) clearTimeout(autosaveTimer);
        autosaveTimer = window.setTimeout(() => {
            autosaveTimer = null;
            saveProjectSnapshot();
        }, delay);
    };

    const saveProjectSnapshot = () => {
        if (typeof window === "undefined") return;
        const payload: ProjectSnapshot = {
            version: 2,
            slides,
            bridgeSlides,
            activeSlide,
            frames,
            webEmbeds,
            settings: {
                aspectRatio,
                backgroundColor,
                canvasCornerRadius,
                canvasInnerPadding,
                cameraFillFrame,
                cameraFillZoom,
            },
        };
        window.localStorage.setItem(
            "videorecord.project",
            JSON.stringify(payload),
        );
        lastProjectSaveAt = Date.now();
    };

    const loadProjectSnapshot = () => {
        if (typeof window === "undefined") return;
        const raw = window.localStorage.getItem("videorecord.project");
        if (!raw) return;
        try {
            const data = JSON.parse(raw) as Partial<ProjectSnapshot> & {
                version?: number;
            };
            if (!data || (data.version !== 1 && data.version !== 2)) return;
            slides =
                Array.isArray(data.slides) && data.slides.length
                    ? data.slides
                    : [""];

            if (Array.isArray(data.bridgeSlides) && data.bridgeSlides.length) {
                bridgeSlides = data.bridgeSlides.map((scene) => ({
                    elements: Array.isArray(scene?.elements)
                        ? scene.elements
                        : [],
                    appState:
                        scene?.appState && typeof scene.appState === "object"
                            ? scene.appState
                            : {},
                    files:
                        scene?.files && typeof scene.files === "object"
                            ? scene.files
                            : {},
                }));
            } else {
                bridgeSlides = slides.map(() => ({
                    elements: [],
                    appState: {},
                    files: {},
                }));
            }
            if (bridgeSlides.length < slides.length) {
                bridgeSlides = [
                    ...bridgeSlides,
                    ...Array.from(
                        { length: slides.length - bridgeSlides.length },
                        () => ({ elements: [], appState: {}, files: {} }),
                    ),
                ];
            }

            activeSlide = Math.max(
                0,
                Math.min(data.activeSlide || 0, slides.length - 1),
            );
            frames = Array.isArray(data.frames) ? data.frames : [];
            webEmbeds = Array.isArray(data.webEmbeds) ? data.webEmbeds : [];
            const snapshotSettings = data.settings;
            aspectRatio = snapshotSettings?.aspectRatio || aspectRatio;
            backgroundColor = snapshotSettings?.backgroundColor || backgroundColor;
            canvasCornerRadius = Number.isFinite(
                snapshotSettings?.canvasCornerRadius,
            )
                ? (snapshotSettings?.canvasCornerRadius ?? canvasCornerRadius)
                : canvasCornerRadius;
            canvasInnerPadding = Number.isFinite(
                snapshotSettings?.canvasInnerPadding,
            )
                ? (snapshotSettings?.canvasInnerPadding ?? canvasInnerPadding)
                : canvasInnerPadding;
            if (typeof snapshotSettings?.cameraFillFrame === "boolean") {
                cameraFillFrame = snapshotSettings.cameraFillFrame;
                cameraFillFrameHydrated = true;
            }
            if (Number.isFinite(snapshotSettings?.cameraFillZoom)) {
                cameraFillZoom = sanitizeCameraFillZoom(
                    snapshotSettings?.cameraFillZoom ?? cameraFillZoom,
                );
            }
            requestAnimationFrame(() => loadSlide(activeSlide));
        } catch {
            // ignore broken snapshot
        }
    };

    const ratioToNumber = (ratio: string) => {
        const [w, h] = ratio.split(":").map(Number);
        if (!w || !h) return 16 / 9;
        return w / h;
    };

    const hasSceneFrameElement = (elements: any[] | undefined) =>
        Array.isArray(elements) &&
        elements.some(
            (element) =>
                element?.type === "frame" || element?.type === "magicframe",
        );

    const isFrameLikeElement = (element: any) =>
        !!element &&
        !element?.isDeleted &&
        (element?.type === "frame" || element?.type === "magicframe");

    const reshapeFrameToAspect = (frame: any, ratio: number) => {
        const x = Number(frame?.x) || 0;
        const y = Number(frame?.y) || 0;
        const width = Math.max(1, Number(frame?.width) || 0);
        const height = Math.max(1, Number(frame?.height) || 0);
        const centerX = x + width / 2;
        const centerY = y + height / 2;
        const area = Math.max(1, width * height);

        let nextWidth = Math.sqrt(area * ratio);
        let nextHeight = nextWidth / ratio;
        const minSide = 120;
        if (nextWidth < minSide) {
            nextWidth = minSide;
            nextHeight = nextWidth / ratio;
        }
        if (nextHeight < minSide) {
            nextHeight = minSide;
            nextWidth = nextHeight * ratio;
        }

        return {
            ...frame,
            x: Math.round(centerX - nextWidth / 2),
            y: Math.round(centerY - nextHeight / 2),
            width: Math.round(nextWidth),
            height: Math.round(nextHeight),
        };
    };

    const getDefaultBridgeFrameRect = () => {
        const boardRect = boardWrapEl?.getBoundingClientRect();
        const viewportW =
            boardRect?.width ??
            (typeof window !== "undefined"
                ? Math.max(840, window.innerWidth - 280)
                : 1280);
        const viewportH =
            boardRect?.height ??
            (typeof window !== "undefined"
                ? Math.max(520, window.innerHeight - 220)
                : 720);
        const ratio = ratioToNumber(aspectRatio);

        const horizontalPadding = Math.max(48, viewportW * 0.08);
        const topInset = Math.max(132, viewportH * 0.14);
        const bottomInset = 36;

        let width = Math.max(420, viewportW - horizontalPadding * 2);
        width = Math.min(width, Math.max(420, viewportW - 24));
        let height = width / ratio;

        const maxHeight = Math.max(220, viewportH - topInset - bottomInset);
        if (height > maxHeight) {
            height = maxHeight;
            width = height * ratio;
        }

        return {
            x: Math.round((viewportW - width) / 2),
            y: Math.round(topInset),
            width: Math.round(width),
            height: Math.round(height),
        };
    };

    const createDefaultBridgeFrameElement = (slideIndex: number) => {
        if (!bridgeConvertElements) return null;

        const rect = getDefaultBridgeFrameRect();
        const appState = (excalidrawApi?.getAppState?.() ?? {}) as Record<
            string,
            unknown
        >;
        const scrollX =
            typeof appState.scrollX === "number" ? appState.scrollX : 0;
        const scrollY =
            typeof appState.scrollY === "number" ? appState.scrollY : 0;

        const [frame] = bridgeConvertElements(
            [
                {
                    type: "frame",
                    x: rect.x - scrollX,
                    y: rect.y - scrollY,
                    width: rect.width,
                    height: rect.height,
                    children: [],
                    name: `Slide ${slideIndex + 1}`,
                },
            ],
            { regenerateIds: true },
        );
        return frame ?? null;
    };

    const ensureSceneHasDefaultFrame = (
        scene: BridgeSlideScene,
        slideIndex: number,
    ): BridgeSlideScene => {
        const nextElements = Array.isArray(scene.elements) ? scene.elements : [];
        if (hasSceneFrameElement(nextElements)) {
            return {
                elements: nextElements,
                appState: scene.appState ?? {},
                files: scene.files ?? {},
            };
        }
        const defaultFrame = createDefaultBridgeFrameElement(slideIndex);
        if (!defaultFrame) {
            return {
                elements: nextElements,
                appState: scene.appState ?? {},
                files: scene.files ?? {},
            };
        }
        return {
            elements: [defaultFrame, ...nextElements],
            appState: scene.appState ?? {},
            files: scene.files ?? {},
        };
    };

    const normalizeSceneFrameAspectRatio = (
        scene: BridgeSlideScene,
        slideIndex: number,
        ratio: number,
    ): { scene: BridgeSlideScene; changed: boolean } => {
        const elements = Array.isArray(scene.elements) ? [...scene.elements] : [];
        const frameIndex = elements.findIndex((element) =>
            isFrameLikeElement(element),
        );
        if (frameIndex < 0) {
            const defaultFrame = createDefaultBridgeFrameElement(slideIndex);
            if (!defaultFrame) {
                return {
                    scene: {
                        elements,
                        appState: scene.appState ?? {},
                        files: scene.files ?? {},
                    },
                    changed: false,
                };
            }
            return {
                scene: {
                    elements: [defaultFrame, ...elements],
                    appState: scene.appState ?? {},
                    files: scene.files ?? {},
                },
                changed: true,
            };
        }

        const currentFrame = elements[frameIndex];
        const nextFrame = reshapeFrameToAspect(currentFrame, ratio);
        const changed =
            nextFrame.x !== currentFrame?.x ||
            nextFrame.y !== currentFrame?.y ||
            nextFrame.width !== currentFrame?.width ||
            nextFrame.height !== currentFrame?.height;
        if (changed) elements[frameIndex] = nextFrame;

        return {
            scene: {
                elements,
                appState: scene.appState ?? {},
                files: scene.files ?? {},
            },
            changed,
        };
    };

    const applyAspectRatioToSlides = (options?: { focusActive?: boolean }) => {
        const ratio = ratioToNumber(aspectRatio);
        if (!Number.isFinite(ratio) || ratio <= 0) return;

        const totalSlides = Math.max(1, slides.length, bridgeSlides.length);
        const nextScenes: BridgeSlideScene[] = [];
        let changed = false;

        for (let i = 0; i < totalSlides; i += 1) {
            const baseScene = bridgeSlides[i] ?? {
                elements: [],
                appState: {},
                files: {},
            };
            const normalized = normalizeSceneFrameAspectRatio(
                baseScene,
                i,
                ratio,
            );
            nextScenes[i] = normalized.scene;
            if (normalized.changed) changed = true;
        }

        if (!changed && nextScenes.length === bridgeSlides.length) return;
        bridgeSlides = nextScenes;

        const activeIndex = Math.max(
            0,
            Math.min(activeSlide, nextScenes.length - 1),
        );
        const activeScene = nextScenes[activeIndex];
        if (excalidrawApi && activeScene) {
            applyBridgeScene(activeScene, {
                selectFrame: true,
                focusFrame: options?.focusActive ?? true,
            });
        }
    };

    const fillCanvasBg = () => {
        if (!ctx || !canvasEl) return;
        const rect = canvasEl.getBoundingClientRect();
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, rect.width, rect.height);
    };

    const cloneBridgeScene = (scene: BridgeSlideScene) => {
        if (typeof structuredClone === "function")
            return structuredClone(scene);
        return JSON.parse(JSON.stringify(scene));
    };

    const getBridgeSceneForIndex = (index: number) => {
        const baseScene = bridgeSlides[index] ?? {
            elements: [],
            appState: {},
            files: {},
        };
        const ensuredScene = ensureSceneHasDefaultFrame(baseScene, index);
        if (!hasSceneFrameElement(baseScene.elements)) {
            const bridgeNext = [...bridgeSlides];
            bridgeNext[index] = cloneBridgeScene(ensuredScene);
            bridgeSlides = bridgeNext;
        }
        return ensuredScene;
    };

    const toPersistedBridgeAppState = (
        appState: Record<string, unknown> | undefined,
    ) => ({
        viewBackgroundColor:
            (appState?.viewBackgroundColor as string) || backgroundColor,
        theme: "light",
        zenModeEnabled: false,
        viewModeEnabled: false,
    });

    const normalizeBridgeAppState = (
        appState: Record<string, unknown> | undefined,
    ) => {
        const next = { ...(appState ?? {}) } as Record<string, unknown>;
        next.theme = "light";
        next.viewBackgroundColor = backgroundColor;
        next.zenModeEnabled = false;
        next.viewModeEnabled = false;
        next.openSidebar = null;
        next.openDialog = null;
        next.showHelpDialog = false;
        const collaborators = (next as { collaborators?: unknown })
            .collaborators;
        if (
            !collaborators ||
            typeof (collaborators as { forEach?: unknown }).forEach !==
                "function"
        ) {
            (next as { collaborators: Map<string, unknown> }).collaborators =
                new Map();
        }
        return next;
    };

    const captureBridgeScene = () => {
        if (!excalidrawApi) return { elements: [], appState: {}, files: {} };
        return {
            elements: excalidrawApi.getSceneElements?.() ?? [],
            appState: toPersistedBridgeAppState(
                excalidrawApi.getAppState?.() ?? {},
            ),
            files: excalidrawApi.getFiles?.() ?? {},
        };
    };

    const selectSceneFrame = (
        scene: BridgeSlideScene,
        options?: {
            focusViewport?: boolean;
            animateViewport?: boolean;
            viewportZoomFactor?: number;
        },
    ) => {
        if (!excalidrawApi) return;
        const frame = findFrameElement(scene.elements);
        const frameId = frame?.id ?? null;
        if (!frame || !frameId) return;

        excalidrawApi.setActiveTool?.({ type: "selection" });

        const currentAppState = normalizeBridgeAppState(
            excalidrawApi.getAppState?.() ?? {},
        ) as Record<string, unknown>;
        excalidrawApi.updateScene?.({
            appState: {
                ...currentAppState,
                selectedElementIds: { [frameId]: true },
                selectedGroupIds: {},
                editingFrame: null,
            },
        });

        if (options?.focusViewport) {
            excalidrawApi.scrollToContent?.([frame], {
                fitToViewport: true,
                viewportZoomFactor: options.viewportZoomFactor ?? 0.92,
                animate: options.animateViewport ?? false,
                duration: 260,
            });
        }
    };

    const selectCurrentSlideFrame = (options?: {
        focusViewport?: boolean;
        animateViewport?: boolean;
        viewportZoomFactor?: number;
    }) => {
        const activeScene = getBridgeSceneForIndex(activeSlide);
        requestAnimationFrame(() => selectSceneFrame(activeScene, options));
    };

    const applyBridgeScene = (
        scene: BridgeSlideScene,
        options?: { selectFrame?: boolean; focusFrame?: boolean },
    ) => {
        if (!excalidrawApi) return;
        const nextAppState = normalizeBridgeAppState(scene.appState);
        excalidrawApi.updateScene?.({
            elements: scene.elements,
            appState: nextAppState,
            files: scene.files,
        });
        bridgeViewportVersion += 1;
        if (options?.selectFrame) {
            requestAnimationFrame(() =>
                selectSceneFrame(scene, {
                    focusViewport: options.focusFrame,
                    animateViewport: false,
                    viewportZoomFactor: 0.92,
                }),
            );
        }
    };

    const saveCurrentSlide = () => {
        if (activeSlide < 0 || activeSlide >= slides.length) return;

        const next = [...slides];
        const source = getRecordingCanvas() || canvasEl;
        if (source) {
            next[activeSlide] = source.toDataURL("image/png");
            slides = next;
        }

        const bridgeNext = [...bridgeSlides];
        bridgeNext[activeSlide] = cloneBridgeScene(captureBridgeScene());
        bridgeSlides = bridgeNext;
    };

    const loadSlide = (index: number) => {
        if (index < 0 || index >= slides.length) return;
        activeSlide = index;
        bridgeViewportVersion += 1;

        const scene = getBridgeSceneForIndex(index);
        requestAnimationFrame(() =>
            applyBridgeScene(scene, {
                selectFrame: isRecording,
                focusFrame: isRecording,
            }),
        );
    };

    const pushHistorySnapshot = () => {
        if (!canvasEl) return;
        const snap = canvasEl.toDataURL("image/png");
        if (
            undoStack.length === 0 ||
            undoStack[undoStack.length - 1] !== snap
        ) {
            undoStack = [...undoStack, snap].slice(-80);
            redoStack = [];
        }
    };

    const applySnapshotToCanvas = (data: string) => {
        if (!ctx || !canvasEl) return;
        if (!data) {
            fillCanvasBg();
            saveCurrentSlide();
            return;
        }

        const img = new Image();
        img.onload = () => {
            const rect = canvasEl.getBoundingClientRect();
            fillCanvasBg();
            ctx?.drawImage(img, 0, 0, rect.width, rect.height);
            saveCurrentSlide();
        };
        img.src = data;
    };

    const undo = () => {
        if (!canvasEl || undoStack.length === 0) return;
        const current = canvasEl.toDataURL("image/png");
        const prev = undoStack[undoStack.length - 1];
        undoStack = undoStack.slice(0, -1);
        redoStack = [...redoStack, current].slice(-80);
        applySnapshotToCanvas(prev);
    };

    const redo = () => {
        if (!canvasEl || redoStack.length === 0) return;
        const current = canvasEl.toDataURL("image/png");
        const next = redoStack[redoStack.length - 1];
        redoStack = redoStack.slice(0, -1);
        undoStack = [...undoStack, current].slice(-80);
        applySnapshotToCanvas(next);
    };

    const addSlide = () => {
        saveCurrentSlide();
        slides = [...slides, ""];
        bridgeSlides = [
            ...bridgeSlides,
            { elements: [], appState: {}, files: {} },
        ];
        activeSlide = slides.length - 1;
        undoStack = [];
        redoStack = [];
        requestAnimationFrame(() => loadSlide(activeSlide));
    };

    const duplicateSlide = () => {
        saveCurrentSlide();
        const clone = slides[activeSlide] || "";
        const next = [...slides];
        next.splice(activeSlide + 1, 0, clone);
        slides = next;

        const bridgeNext = [...bridgeSlides];
        const sceneClone = cloneBridgeScene(
            bridgeSlides[activeSlide] ?? {
                elements: [],
                appState: {},
                files: {},
            },
        );
        bridgeNext.splice(activeSlide + 1, 0, sceneClone);
        bridgeSlides = bridgeNext;

        activeSlide = activeSlide + 1;
        requestAnimationFrame(() => loadSlide(activeSlide));
    };

    const deleteSlide = () => {
        if (slides.length <= 1) {
            slides = [""];
            bridgeSlides = [{ elements: [], appState: {}, files: {} }];
            activeSlide = 0;
            requestAnimationFrame(() => loadSlide(0));
            return;
        }

        const next = [...slides];
        next.splice(activeSlide, 1);

        const bridgeNext = [...bridgeSlides];
        bridgeNext.splice(activeSlide, 1);

        const target = Math.min(activeSlide, next.length - 1);
        slides = next;
        bridgeSlides = bridgeNext.length
            ? bridgeNext
            : [{ elements: [], appState: {}, files: {} }];
        activeSlide = target;
        requestAnimationFrame(() => loadSlide(target));
    };

    const moveSlide = (dir: -1 | 1) => {
        saveCurrentSlide();
        const to = activeSlide + dir;
        if (to < 0 || to >= slides.length) return;
        loadSlide(to);
    };

    const onSlideDragStart = (index: number) => {
        saveCurrentSlide();
        draggingSlideIndex = index;
    };

    const onSlideDrop = (targetIndex: number) => {
        if (draggingSlideIndex === null || draggingSlideIndex === targetIndex) {
            draggingSlideIndex = null;
            return;
        }

        const next = [...slides];
        const [item] = next.splice(draggingSlideIndex, 1);
        next.splice(targetIndex, 0, item);

        const bridgeNext = [...bridgeSlides];
        const [sceneItem] = bridgeNext.splice(draggingSlideIndex, 1);
        bridgeNext.splice(
            targetIndex,
            0,
            sceneItem ?? { elements: [], appState: {}, files: {} },
        );

        const oldActive = activeSlide;
        let newActive = oldActive;

        if (oldActive === draggingSlideIndex) {
            newActive = targetIndex;
        } else if (draggingSlideIndex < oldActive && targetIndex >= oldActive) {
            newActive = oldActive - 1;
        } else if (draggingSlideIndex > oldActive && targetIndex <= oldActive) {
            newActive = oldActive + 1;
        }

        slides = next;
        bridgeSlides = bridgeNext;
        activeSlide = newActive;
        draggingSlideIndex = null;
    };

    const resizeCanvas = () => {
        if (!canvasEl || !ctx) return;

        const dpr = window.devicePixelRatio || 1;
        const rect = canvasEl.getBoundingClientRect();

        const snapshot = document.createElement("canvas");
        snapshot.width = canvasEl.width;
        snapshot.height = canvasEl.height;
        const snapCtx = snapshot.getContext("2d");
        if (snapCtx && canvasEl.width > 0 && canvasEl.height > 0) {
            snapCtx.drawImage(canvasEl, 0, 0);
        }

        canvasEl.width = Math.max(1, Math.floor(rect.width * dpr));
        canvasEl.height = Math.max(1, Math.floor(rect.height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        fillCanvasBg();

        if (snapshot.width > 0 && snapshot.height > 0) {
            ctx.drawImage(snapshot, 0, 0, rect.width, rect.height);
        }

        saveCurrentSlide();
    };

    const triggerResizeNextFrame = () => {
        requestAnimationFrame(() => {
            resizeCanvas();
        });
    };

    const setAspectRatio = (nextRatio: string) => {
        if (!nextRatio || nextRatio === aspectRatio) return;
        saveCurrentSlide();
        aspectRatio = nextRatio;
        triggerResizeNextFrame();
        requestAnimationFrame(() => {
            applyAspectRatioToSlides({ focusActive: true });
        });
    };

    type RecordScreenMode = "phone" | "desktop";
    const recordModePresets: {
        screen: RecordScreenMode;
        ratio: string;
        labelKey: string;
    }[] = [
        { screen: "phone", ratio: "9:16", labelKey: "videorecord.controls.mode_phone" },
        { screen: "desktop", ratio: "16:9", labelKey: "videorecord.controls.mode_desktop" },
    ];
    let showRecordModeMenu = false;
    let recordModeMenuEl: HTMLDivElement;

    const isRecordModeActive = (
        ratio: string,
        fill: boolean,
        currentRatio: string,
        currentFill: boolean,
        cameraOn: boolean,
    ) => cameraOn && currentRatio === ratio && currentFill === fill;

    const waitFrames = (n: number) =>
        new Promise<void>((resolve) => {
            const step = (left: number) => {
                if (left <= 0) return resolve();
                requestAnimationFrame(() => step(left - 1));
            };
            step(n);
        });

    const startRecordWithMode = async (ratio: string, fill: boolean) => {
        showRecordModeMenu = false;
        if (isRecording || isRecordingStarting || isRecordingStopping) return;
        const ratioChanged = ratio !== aspectRatio;
        showCameraInRecord = true;
        cameraFillFrame = fill;
        cameraFillFrameHydrated = true;
        if (ratioChanged) {
            setAspectRatio(ratio);
            // let resize + slide re-layout settle before recording starts
            await waitFrames(3);
        }
        await triggerRecordStart();
    };

    const onRecordModeOutsidePointer = (e: PointerEvent) => {
        if (!showRecordModeMenu) return;
        if (recordModeMenuEl?.contains(e.target as Node)) return;
        showRecordModeMenu = false;
    };

    const clamp = (v: number, min: number, max: number) =>
        Math.min(max, Math.max(min, v));

    const isMobileViewport = () =>
        typeof window !== "undefined" &&
        window.matchMedia("(max-width: 768px)").matches;

    const detectVideoRecordEnvironment = (): EnvironmentBlockReason | null => {
        if (typeof window === "undefined") return null;

        const nav = window.navigator as Navigator & {
            userAgentData?: { mobile?: boolean };
        };
        const ua = nav.userAgent || "";

        if (/MicroMessenger/i.test(ua)) {
            return "wechat";
        }

        const isMobileUa =
            nav.userAgentData?.mobile === true ||
            /Android|iPhone|iPod|IEMobile|Mobile|Windows Phone/i.test(ua);
        const isCompactViewport = window.matchMedia("(max-width: 768px)").matches;
        const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;

        if (isMobileUa || (isCompactViewport && isCoarsePointer)) {
            return "mobile";
        }

        return null;
    };

    const clampSlidesPanelIntoViewport = () => {
        if (!slidesPanelEl || typeof window === "undefined") return;
        if (isMobileViewport()) return;

        const panelRect = slidesPanelEl.getBoundingClientRect();
        const baseLeft = panelRect.left - slidesPanelOffsetX;
        const baseTop = panelRect.top - slidesPanelOffsetY;
        const margin = 8;

        const minX = margin - baseLeft;
        const maxX = window.innerWidth - margin - panelRect.width - baseLeft;
        const minY = margin - baseTop;
        const maxY = window.innerHeight - margin - panelRect.height - baseTop;

        slidesPanelOffsetX = clamp(slidesPanelOffsetX, minX, maxX);
        slidesPanelOffsetY = clamp(slidesPanelOffsetY, minY, maxY);
    };

    const persistSlidesPanelPrefs = () => {
        if (!slidesPanelHydrated || typeof window === "undefined") return;
        if (isMobileViewport()) return;
        window.localStorage.setItem(
            "videorecord.slides-panel",
            JSON.stringify({
                x: slidesPanelOffsetX,
                y: slidesPanelOffsetY,
            }),
        );
    };

    const clampAndSnapTeleprompter = () => {
        if (!teleprompterPanelEl || typeof window === "undefined") return;

        const panelRect = teleprompterPanelEl.getBoundingClientRect();

        const minX = -(
            window.innerWidth -
            panelRect.width -
            teleprompterBaseRight
        );
        const maxX = teleprompterBaseRight;

        const minY = -teleprompterBaseTop + 8;
        const maxY =
            window.innerHeight - panelRect.height - teleprompterBaseTop - 8;

        teleprompterOffsetX = clamp(teleprompterOffsetX, minX, maxX);
        teleprompterOffsetY = clamp(teleprompterOffsetY, minY, maxY);
    };

    const sanitizeTeleprompterSpeed = (value: number) => {
        const rounded =
            Math.round(value / teleprompterSpeedStep) * teleprompterSpeedStep;
        return Math.min(
            teleprompterSpeedMax,
            Math.max(teleprompterSpeedMin, rounded),
        );
    };

    const persistTeleprompterPrefs = () => {
        if (!teleprompterHydrated || typeof window === "undefined") return;
        const payload = {
            x: teleprompterOffsetX,
            y: teleprompterOffsetY,
            speed: teleprompterSpeed,
            opacity: teleprompterOpacity,
            fontSize: teleprompterFontSize,
            text: teleprompterText,
        };
        window.localStorage.setItem(
            "videorecord.teleprompter",
            JSON.stringify(payload),
        );
    };

    const unmountExcalidrawBridge = () => {
        if (unsubscribeBridgeScroll) unsubscribeBridgeScroll();
        unsubscribeBridgeScroll = null;
        if (cleanupExcalidraw) cleanupExcalidraw();
        cleanupExcalidraw = null;
        excalidrawMounted = false;
        mountedExcalidrawLangCode = "";
        excalidrawApi = null;
        bridgeConvertElements = null;
    };

    const clearExcalidrawPersistedUiState = () => {
        if (typeof window === "undefined") return;
        try {
            const keys: string[] = [];
            for (let i = 0; i < window.localStorage.length; i += 1) {
                const k = window.localStorage.key(i);
                if (!k) continue;
                const name = k.toLowerCase();
                if (
                    name.includes("excalidraw") ||
                    name.includes("excalidraw-state")
                )
                    keys.push(k);
            }
            for (const k of keys) window.localStorage.removeItem(k);
        } catch {
            // ignore storage cleanup errors
        }
    };

    const mountExcalidrawBridge = async () => {
        if (!excalidrawHostEl || excalidrawMounted) return;
        const token = ++excalidrawMountToken;
        const langCode = excalidrawLangCode;

        try {
            clearExcalidrawPersistedUiState();
            const React = await import("react");
            const ReactDOMClient = await import("react-dom/client");
            const pkg = await import("@excalidraw/excalidraw");
            const convertFromPkg = (
                pkg as {
                    convertToExcalidrawElements?: (
                        elementsSkeleton: any[] | null,
                        opts?: any,
                    ) => any[];
                }
            ).convertToExcalidrawElements;
            bridgeConvertElements =
                typeof convertFromPkg === "function" ? convertFromPkg : null;

            if (token !== excalidrawMountToken || !excalidrawHostEl)
                return;

            const root = ReactDOMClient.createRoot(excalidrawHostEl);
            const ExcalidrawComp = (pkg as { Excalidraw: unknown })
                .Excalidraw as unknown as any;
            const MainMenuComp = (pkg as { MainMenu?: unknown })
                .MainMenu as unknown as any;

            const mainMenu =
                MainMenuComp && MainMenuComp.DefaultItems
                    ? React.createElement(
                          MainMenuComp,
                          null,
                          React.createElement(
                              MainMenuComp.DefaultItems.LoadScene,
                          ),
                          React.createElement(
                              MainMenuComp.DefaultItems.SaveAsImage,
                          ),
                          React.createElement(
                              MainMenuComp.DefaultItems.SearchMenu,
                          ),
                          React.createElement(MainMenuComp.DefaultItems.Help),
                          React.createElement(
                              MainMenuComp.DefaultItems.ClearCanvas,
                          ),
                      )
                    : null;

            root.render(
                React.createElement(ExcalidrawComp, {
                    name: excalidrawSessionName,
                    langCode,
                    UIOptions: {
                        canvasActions: {
                            export: false,
                            saveToActiveFile: false,
                        },
                    },
                    initialData: {
                        appState: {
                            viewBackgroundColor: backgroundColor,
                            theme: "light",
                            zenModeEnabled: false,
                            viewModeEnabled: false,
                        },
                    },
                    excalidrawAPI: (api: any) => {
                        excalidrawApi = api;
                        if (unsubscribeBridgeScroll) unsubscribeBridgeScroll();
                        unsubscribeBridgeScroll =
                            excalidrawApi.onScrollChange?.(() => {
                                bridgeViewportVersion += 1;
                                if (isRecording && showCameraInRecord) {
                                    requestAnimationFrame(() =>
                                        clampCameraOverlayIntoSlide(),
                                    );
                                }
                            }) ?? null;
                        const scene = getBridgeSceneForIndex(activeSlide);
                        requestAnimationFrame(() => applyBridgeScene(scene));
                        window.setTimeout(() => {
                            if (!excalidrawApi) return;
                            bridgeAppStateGuard = true;
                            excalidrawApi.updateScene?.({
                                appState: normalizeBridgeAppState(
                                    excalidrawApi.getAppState?.() ?? {},
                                ),
                            });
                            bridgeAppStateGuard = false;
                        }, 240);
                    },
                    onChange: (
                        elements: any[],
                        appState: Record<string, unknown>,
                        files: Record<string, unknown>,
                    ) => {
                        if (activeSlide < 0 || activeSlide >= slides.length)
                            return;

                        const normalized = normalizeBridgeAppState(appState);
                        if (
                            !bridgeAppStateGuard &&
                            (appState.zenModeEnabled !== false ||
                                appState.viewModeEnabled !== false)
                        ) {
                            bridgeAppStateGuard = true;
                            excalidrawApi?.updateScene?.({
                                appState: normalized,
                            });
                            bridgeAppStateGuard = false;
                        }

                        const bridgeNext = [...bridgeSlides];
                        bridgeNext[activeSlide] = cloneBridgeScene({
                            elements,
                            appState: toPersistedBridgeAppState(normalized),
                            files,
                        });
                        bridgeSlides = bridgeNext;
                        bridgeViewportVersion += 1;
                        const source = getRecordingCanvas();
                        if (!source) return;
                        requestAnimationFrame(() => {
                            const thumbs = [...slides];
                            thumbs[activeSlide] = source.toDataURL("image/png");
                            slides = thumbs;
                        });
                    },
                    theme: "light",
                }, mainMenu),
            );

            cleanupExcalidraw = () => {
                root.unmount();
            };
            excalidrawMounted = true;
            mountedExcalidrawLangCode = langCode;
        } catch (e) {
            console.error("excalidraw bridge mount failed", e);
            setExportNotice("error", "videorecord.notice.whiteboard_load_failed");
            excalidrawMounted = false;
        }
    };

    onMount(() => {
        let cleanup = () => {};

        const initializePage = async () => {
            environmentBlockReason = detectVideoRecordEnvironment();
            environmentChecked = true;

            if (environmentBlockReason) return;

            await tick();

            ctx = canvasEl.getContext("2d");
            if (!ctx) return;

            resizeCanvas();
            loadProjectSnapshot();
            if (
                !cameraFillFrameHydrated &&
                typeof window !== "undefined" &&
                window.matchMedia("(max-width: 768px)").matches
            ) {
                cameraFillFrame = true;
            }
            pushHistorySnapshot();

            try {
                const raw = window.localStorage.getItem("videorecord.teleprompter");
                if (raw) {
                    const saved = JSON.parse(raw);
                    if (typeof saved.x === "number") teleprompterOffsetX = saved.x;
                    if (typeof saved.y === "number") teleprompterOffsetY = saved.y;
                    if (typeof saved.speed === "number") {
                        teleprompterSpeed = sanitizeTeleprompterSpeed(saved.speed);
                    }
                    if (typeof saved.opacity === "number")
                        teleprompterOpacity = saved.opacity;
                    if (typeof saved.fontSize === "number")
                        teleprompterFontSize = saved.fontSize;
                    if (typeof saved.text === "string")
                        teleprompterText = saved.text;
                }
            } catch {
                // ignore storage parse errors
            }

            try {
                const raw = window.localStorage.getItem("videorecord.slides-panel");
                if (raw) {
                    const saved = JSON.parse(raw);
                    if (typeof saved.x === "number") slidesPanelOffsetX = saved.x;
                    if (typeof saved.y === "number") slidesPanelOffsetY = saved.y;
                }
            } catch {
                // ignore storage parse errors
            }

            requestAnimationFrame(() => {
                clampAndSnapTeleprompter();
                teleprompterHydrated = true;
                persistTeleprompterPrefs();
                if (isMobileViewport()) {
                    slidesPanelOffsetX = 0;
                    slidesPanelOffsetY = 0;
                } else {
                    clampSlidesPanelIntoViewport();
                }
                slidesPanelHydrated = true;
                persistSlidesPanelPrefs();
            });

            const onWindowResize = () => {
                resizeCanvas();
                clampAndSnapTeleprompter();
                if (isMobileViewport()) {
                    draggingSlidesPanel = false;
                    slidesPanelOffsetX = 0;
                    slidesPanelOffsetY = 0;
                    return;
                }
                clampSlidesPanelIntoViewport();
                persistSlidesPanelPrefs();
            };

            window.addEventListener("resize", onWindowResize);
            window.addEventListener("resize", clampCameraOverlayIntoSlide);
            window.addEventListener("devicechange", refreshMicDevices);
            void refreshMicDevices();

            cleanup = () => {
            window.removeEventListener("resize", onWindowResize);
            window.removeEventListener("resize", clampCameraOverlayIntoSlide);
            window.removeEventListener("devicechange", refreshMicDevices);
            if (timer) clearInterval(timer);
            clearStopTimer();
            if (autosaveTimer) {
                clearTimeout(autosaveTimer);
                autosaveTimer = null;
            }
            if (teleprompterRaf) cancelAnimationFrame(teleprompterRaf);
            if (cameraRenderRaf) cancelAnimationFrame(cameraRenderRaf);
            stopCameraStream();
            stopBridgeComposite();
            stopMicStream();
            delete document.body.dataset.vrImmersive;
            unmountExcalidrawBridge();
            recorder?.stop();
            };
        };

        void initializePage();

        return () => cleanup();
    });

    const getPoint = (e: PointerEvent) => {
        const rect = canvasEl.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        };
    };

    const updateCursorPosition = (e: PointerEvent) => {
        const p = getPoint(e);
        cursorX = p.x;
        cursorY = p.y;
    };

    const drawShapePreview = (
        x1: number,
        y1: number,
        x2: number,
        y2: number,
    ) => {
        if (!ctx || !shapeSnapshot) return;

        ctx.putImageData(shapeSnapshot, 0, 0);
        ctx.save();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        if (tool === "line") {
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
        } else if (tool === "rect") {
            const x = Math.min(x1, x2);
            const y = Math.min(y1, y2);
            const w = Math.abs(x2 - x1);
            const h = Math.abs(y2 - y1);
            ctx.strokeRect(x, y, w, h);
        } else if (tool === "circle") {
            const cx = (x1 + x2) / 2;
            const cy = (y1 + y2) / 2;
            const rx = Math.abs(x2 - x1) / 2;
            const ry = Math.abs(y2 - y1) / 2;
            ctx.beginPath();
            if (typeof ctx.ellipse === "function") {
                ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            } else {
                const r = Math.min(rx, ry);
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
            }
            ctx.stroke();
        }

        ctx.restore();
    };

    const beginDraw = (e: PointerEvent) => {
        if (useExcalidrawBridge) return;
        if (!ctx) return;

        const p = getPoint(e);

        if (tool === "text") {
            textInputX = p.x;
            textInputY = p.y;
            textInputValue = "";
            textEditing = true;
            requestAnimationFrame(() => textAreaEl?.focus());
            return;
        }

        if (tool === "select") {
            marqueeAdditive = e.shiftKey;
            slideDragCandidate = true;
            slideDragging = false;
            slideDragStartX = e.clientX;
            slideDragStartY = e.clientY;
            slideDragCurrentX = e.clientX;
            marqueeSelecting = false;
            marqueeStartX = e.clientX;
            marqueeStartY = e.clientY;
            marqueeX = e.clientX;
            marqueeY = e.clientY;
            marqueeW = 0;
            marqueeH = 0;
            if (!marqueeAdditive) {
                clearAllSelections();
            }
            return;
        }

        if (tool === "laser") {
            laserPressed = true;
            return;
        }

        if (tool === "webembed") {
            beginCreateWebEmbed(e.clientX, e.clientY);
            return;
        }

        pushHistorySnapshot();
        drawing = true;
        lastX = p.x;
        lastY = p.y;

        if (tool === "line" || tool === "rect" || tool === "circle") {
            shapeStartX = p.x;
            shapeStartY = p.y;
            shapeSnapshot = ctx.getImageData(
                0,
                0,
                canvasEl.width,
                canvasEl.height,
            );
        } else {
            shapeSnapshot = null;
        }

        canvasEl.setPointerCapture(e.pointerId);
    };

    const draw = (e: PointerEvent) => {
        if (useExcalidrawBridge) return;
        updateCursorPosition(e);
        if (tool === "laser") return;
        if (tool === "select") {
            const dx = e.clientX - slideDragStartX;
            const dy = e.clientY - slideDragStartY;
            if (slideDragCandidate && !marqueeSelecting && !slideDragging) {
                if (Math.abs(dx) > 22 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                    slideDragging = true;
                    slideDragCurrentX = e.clientX;
                } else if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
                    marqueeSelecting = true;
                }
            }

            if (slideDragging) {
                slideDragCurrentX = e.clientX;
                return;
            }

            if (marqueeSelecting) {
                const x1 = Math.min(marqueeStartX, e.clientX);
                const y1 = Math.min(marqueeStartY, e.clientY);
                const x2 = Math.max(marqueeStartX, e.clientX);
                const y2 = Math.max(marqueeStartY, e.clientY);
                marqueeX = x1;
                marqueeY = y1;
                marqueeW = x2 - x1;
                marqueeH = y2 - y1;
                return;
            }
        }
        if (tool === "frame" && draftingFrame) {
            const x1 = Math.min(draftFrameX, e.clientX);
            const y1 = Math.min(draftFrameY, e.clientY);
            const x2 = Math.max(draftFrameX, e.clientX);
            const y2 = Math.max(draftFrameY, e.clientY);
            draftFrameX = x1;
            draftFrameY = y1;
            draftFrameW = x2 - x1;
            draftFrameH = y2 - y1;
            return;
        }
        if (!drawing || !ctx || tool === "text") return;

        const p = getPoint(e);

        if (tool === "line" || tool === "rect" || tool === "circle") {
            drawShapePreview(shapeStartX, shapeStartY, p.x, p.y);
            lastX = p.x;
            lastY = p.y;
            return;
        }

        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(p.x, p.y);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = strokeWidth;
        ctx.strokeStyle = tool === "eraser" ? backgroundColor : strokeColor;
        ctx.stroke();

        lastX = p.x;
        lastY = p.y;
    };

    const enterBoard = () => {
        cursorInside = true;
    };

    const leaveBoard = () => {
        cursorInside = false;
    };

    const endDraw = (e: PointerEvent) => {
        if (useExcalidrawBridge) return;
        if (tool === "laser") {
            laserPressed = false;
            try {
                canvasEl.releasePointerCapture(e.pointerId);
            } catch {}
            return;
        }

        if (tool === "select") {
            if (slideDragging) {
                const dx = slideDragCurrentX - slideDragStartX;
                if (Math.abs(dx) > 80) {
                    moveSlide(dx < 0 ? 1 : -1);
                }
            }
            slideDragCandidate = false;
            slideDragging = false;
            marqueeSelecting = false;
            marqueeW = 0;
            marqueeH = 0;
            return;
        }

        drawing = false;
        saveCurrentSlide();
        shapeSnapshot = null;
        try {
            canvasEl.releasePointerCapture(e.pointerId);
        } catch {
            // ignore
        }
    };

    const clearCanvas = () => {
        pushHistorySnapshot();
        fillCanvasBg();
        saveCurrentSlide();
    };

    const commitTextToCanvas = () => {
        if (!ctx || !canvasEl || !textEditing) return;

        const lines = textInputValue
            .split("\n")
            .filter((line) => line.trim().length > 0);
        textEditing = false;
        if (!lines.length) {
            textInputValue = "";
            return;
        }

        pushHistorySnapshot();
        ctx.save();
        ctx.fillStyle = strokeColor;
        ctx.font = `700 ${textFontSize}px sans-serif`;
        ctx.textBaseline = "top";
        const lineHeight = Math.round(textFontSize * 1.35);
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], textInputX, textInputY + i * lineHeight);
        }
        ctx.restore();

        saveCurrentSlide();
        textInputValue = "";
    };

    const cancelTextInput = () => {
        textEditing = false;
        textInputValue = "";
    };

    const onTextInputKeydown = (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            commitTextToCanvas();
        }
        if (e.key === "Escape") {
            e.preventDefault();
            cancelTextInput();
        }
    };

    const insertImageFromFile = (file: File) => {
        if (!ctx || !canvasEl || !file) return;

        const reader = new FileReader();
        reader.onload = () => {
            const src = reader.result;
            if (typeof src !== "string") return;

            const img = new Image();
            img.onload = () => {
                if (!ctx || !canvasEl) return;
                pushHistorySnapshot();

                const rect = canvasEl.getBoundingClientRect();
                const maxW = rect.width * 0.78;
                const maxH = rect.height * 0.78;
                const scale = Math.min(maxW / img.width, maxH / img.height, 1);

                const drawW = img.width * scale;
                const drawH = img.height * scale;
                const x = (rect.width - drawW) / 2;
                const y = (rect.height - drawH) / 2;

                ctx.drawImage(img, x, y, drawW, drawH);
                saveCurrentSlide();
            };
            img.src = src;
        };
        reader.readAsDataURL(file);
    };

    const onPickImage = () => {
        imageInputEl?.click();
    };

    const onImageSelected = (e: Event) => {
        const target = e.currentTarget as HTMLInputElement;
        const file = target.files?.[0];
        if (file) insertImageFromFile(file);
        target.value = "";
    };

    const beginCreateWebEmbed = (x: number, y: number) => {
        const raw = window.prompt(tr("videorecord.embed.create_prompt"));
        if (!raw) return;
        const url = raw.trim();
        if (!/^https?:\/\//i.test(url)) {
            window.alert(tr("videorecord.embed.invalid_url_alert"));
            return;
        }

        const id = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
        webEmbeds = [
            ...webEmbeds,
            {
                id,
                url,
                x,
                y,
                w: 360,
                h: 220,
                locked: false,
                hidden: false,
                opacity: 1,
                flipX: false,
                flipY: false,
            },
        ];
        selectedEmbedId = id;
        selectedEmbedIds = [id];
        selectedFrameId = null;
        selectedFrameIds = [];
    };

    const removeWebEmbed = (id: string) => {
        webEmbeds = webEmbeds.filter((e) => e.id !== id);
        if (selectedEmbedId === id) selectedEmbedId = null;
    };

    const moveWebEmbedLayer = (id: string, dir: -1 | 1) => {
        const idx = webEmbeds.findIndex((e) => e.id === id);
        if (idx < 0) return;
        const to = idx + dir;
        if (to < 0 || to >= webEmbeds.length) return;
        const next = [...webEmbeds];
        const [item] = next.splice(idx, 1);
        next.splice(to, 0, item);
        webEmbeds = next;
    };

    const alignSelectedEmbed = (
        mode: "left" | "center" | "right" | "top" | "middle" | "bottom",
    ) => {
        if (!selectedEmbedId) return;
        webEmbeds = webEmbeds.map((em) => {
            if (em.id !== selectedEmbedId) return em;
            let x = em.x;
            let y = em.y;
            if (mode === "left") x = 8;
            if (mode === "center")
                x = Math.round((window.innerWidth - em.w) / 2);
            if (mode === "right") x = Math.round(window.innerWidth - em.w - 8);
            if (mode === "top") y = 8;
            if (mode === "middle")
                y = Math.round((window.innerHeight - em.h) / 2);
            if (mode === "bottom")
                y = Math.round(window.innerHeight - em.h - 8);
            const c = clampToViewport(x, y, em.w, em.h);
            return { ...em, x: c.x, y: c.y };
        });
    };

    const resizeSelectedEmbedPreset = (
        preset: "small" | "medium" | "large",
    ) => {
        if (!selectedEmbedId) return;
        webEmbeds = webEmbeds.map((em) => {
            if (em.id !== selectedEmbedId) return em;
            const size =
                preset === "small"
                    ? { w: 300, h: 180 }
                    : preset === "medium"
                      ? { w: 420, h: 252 }
                      : { w: 560, h: 336 };
            const c = clampToViewport(em.x, em.y, size.w, size.h);
            return { ...em, ...size, x: c.x, y: c.y };
        });
    };

    const updateGuidesForRect = (
        x: number,
        y: number,
        w: number,
        h: number,
    ) => {
        const centerX = Math.round((window.innerWidth - w) / 2);
        const centerY = Math.round((window.innerHeight - h) / 2);

        const leftEdge = 8;
        const topEdge = 8;
        const rightEdge = Math.round(window.innerWidth - w - 8);
        const bottomEdge = Math.round(window.innerHeight - h - 8);

        showGuideV = false;
        showGuideH = false;

        if (Math.abs(x - centerX) <= 10) {
            showGuideV = true;
            guideVX = Math.round(window.innerWidth / 2);
        } else if (Math.abs(x - leftEdge) <= 10) {
            showGuideV = true;
            guideVX = leftEdge;
        } else if (Math.abs(x - rightEdge) <= 10) {
            showGuideV = true;
            guideVX = Math.round(window.innerWidth - 8);
        }

        if (Math.abs(y - centerY) <= 10) {
            showGuideH = true;
            guideHY = Math.round(window.innerHeight / 2);
        } else if (Math.abs(y - topEdge) <= 10) {
            showGuideH = true;
            guideHY = topEdge;
        } else if (Math.abs(y - bottomEdge) <= 10) {
            showGuideH = true;
            guideHY = Math.round(window.innerHeight - 8);
        }
    };

    const startDragWebEmbed = (id: string, e: PointerEvent) => {
        const item = webEmbeds.find((x) => x.id === id);
        if (!item || item.locked || item.hidden) return;
        draggingEmbedId = id;
        selectedEmbedId = id;
        selectedEmbedIds = [id];
        selectedFrameId = null;
        selectedFrameIds = [];
        embedDragOffsetX = e.clientX - item.x;
        embedDragOffsetY = e.clientY - item.y;
    };

    const startResizeWebEmbed = (id: string, e: PointerEvent) => {
        const item = webEmbeds.find((x) => x.id === id);
        if (!item || item.locked || item.hidden) return;
        resizingEmbedId = id;
        embedResizeStartX = e.clientX;
        embedResizeStartY = e.clientY;
        embedResizeStartW = item.w;
        embedResizeStartH = item.h;
    };

    const editWebEmbedUrl = (id: string) => {
        const item = webEmbeds.find((x) => x.id === id);
        if (!item) return;
        const next = window.prompt(tr("videorecord.embed.edit_prompt"), item.url);
        if (!next) return;
        const url = next.trim();
        if (!/^https?:\/\//i.test(url)) return;
        webEmbeds = webEmbeds.map((e) => (e.id === id ? { ...e, url } : e));
    };

    const onWindowPointerMoveEmbed = (e: PointerEvent) => {
        if (draggingEmbedId) {
            webEmbeds = webEmbeds.map((item) => {
                if (item.id !== draggingEmbedId) return item;
                const nx = e.clientX - embedDragOffsetX;
                const ny = e.clientY - embedDragOffsetY;
                const clamped = clampToViewport(nx, ny, item.w, item.h);
                updateGuidesForRect(clamped.x, clamped.y, item.w, item.h);
                return { ...item, x: clamped.x, y: clamped.y };
            });
        }

        if (resizingEmbedId) {
            const dx = e.clientX - embedResizeStartX;
            const dy = e.clientY - embedResizeStartY;
            webEmbeds = webEmbeds.map((item) => {
                if (item.id !== resizingEmbedId) return item;
                const nextW = Math.max(220, embedResizeStartW + dx);
                const nextH = Math.max(140, embedResizeStartH + dy);
                const maxW = Math.max(220, window.innerWidth - item.x - 8);
                const maxH = Math.max(140, window.innerHeight - item.y - 8);
                return {
                    ...item,
                    w: Math.min(maxW, nextW),
                    h: Math.min(maxH, nextH),
                };
            });
        }
    };

    const onWindowPointerUpEmbed = () => {
        showGuideV = false;
        showGuideH = false;
        webEmbeds = webEmbeds.map((item) => {
            const maxX = Math.max(8, window.innerWidth - item.w - 8);
            const maxY = Math.max(8, window.innerHeight - item.h - 8);
            let x = item.x;
            let y = item.y;
            x = snapValue(x, 8);
            y = snapValue(y, 8);
            x = snapValue(x, maxX);
            y = snapValue(y, maxY);
            const c = clampToViewport(x, y, item.w, item.h);
            return { ...item, x: c.x, y: c.y };
        });
        draggingEmbedId = null;
        resizingEmbedId = null;
    };

    const startDragFrame = (id: string, e: PointerEvent) => {
        const f = frames.find((x) => x.id === id);
        if (!f || f.locked || f.hidden) return;
        draggingFrameId = id;
        selectedFrameId = id;
        selectedEmbedId = null;
        frameDragOffsetX = e.clientX - f.x;
        frameDragOffsetY = e.clientY - f.y;
    };

    const startResizeFrame = (id: string, e: PointerEvent) => {
        const f = frames.find((x) => x.id === id);
        if (!f || f.locked || f.hidden) return;
        resizingFrameId = id;
        frameResizeStartX = e.clientX;
        frameResizeStartY = e.clientY;
        frameResizeStartW = f.w;
        frameResizeStartH = f.h;
    };

    const removeFrame = (id: string) => {
        frames = frames.filter((f) => f.id !== id);
        if (selectedFrameId === id) selectedFrameId = null;
    };

    const moveFrameLayer = (id: string, dir: -1 | 1) => {
        const idx = frames.findIndex((f) => f.id === id);
        if (idx < 0) return;
        const to = idx + dir;
        if (to < 0 || to >= frames.length) return;
        const next = [...frames];
        const [item] = next.splice(idx, 1);
        next.splice(to, 0, item);
        frames = next;
    };

    const alignSelectedFrame = (
        mode: "left" | "center" | "right" | "top" | "middle" | "bottom",
    ) => {
        if (!selectedFrameId) return;
        frames = frames.map((f) => {
            if (f.id !== selectedFrameId) return f;
            let x = f.x;
            let y = f.y;
            if (mode === "left") x = 8;
            if (mode === "center")
                x = Math.round((window.innerWidth - f.w) / 2);
            if (mode === "right") x = Math.round(window.innerWidth - f.w - 8);
            if (mode === "top") y = 8;
            if (mode === "middle")
                y = Math.round((window.innerHeight - f.h) / 2);
            if (mode === "bottom") y = Math.round(window.innerHeight - f.h - 8);
            const c = clampToViewport(x, y, f.w, f.h);
            return { ...f, x: c.x, y: c.y };
        });
    };

    const onWindowPointerMoveFrame = (e: PointerEvent) => {
        if (draggingFrameId) {
            frames = frames.map((f) => {
                if (f.id !== draggingFrameId) return f;
                const nx = e.clientX - frameDragOffsetX;
                const ny = e.clientY - frameDragOffsetY;
                const c = clampToViewport(nx, ny, f.w, f.h);
                updateGuidesForRect(c.x, c.y, f.w, f.h);
                return { ...f, x: c.x, y: c.y };
            });
        }
        if (resizingFrameId) {
            const dx = e.clientX - frameResizeStartX;
            const dy = e.clientY - frameResizeStartY;
            frames = frames.map((f) => {
                if (f.id !== resizingFrameId) return f;
                const nextW = Math.max(120, frameResizeStartW + dx);
                const nextH = Math.max(80, frameResizeStartH + dy);
                const maxW = Math.max(120, window.innerWidth - f.x - 8);
                const maxH = Math.max(80, window.innerHeight - f.y - 8);
                return {
                    ...f,
                    w: Math.min(maxW, nextW),
                    h: Math.min(maxH, nextH),
                };
            });
        }
    };

    const onWindowPointerUpFrame = () => {
        showGuideV = false;
        showGuideH = false;
        frames = frames.map((f) => {
            const maxX = Math.max(8, window.innerWidth - f.w - 8);
            const maxY = Math.max(8, window.innerHeight - f.h - 8);
            let x = f.x;
            let y = f.y;
            x = snapValue(x, 8);
            y = snapValue(y, 8);
            x = snapValue(x, maxX);
            y = snapValue(y, maxY);
            const c = clampToViewport(x, y, f.w, f.h);
            return { ...f, x: c.x, y: c.y };
        });

        draggingFrameId = null;
        resizingFrameId = null;

        if (draftingFrame) {
            draftingFrame = false;
            if (draftFrameW > 20 && draftFrameH > 20) {
                const id = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
                frames = [
                    ...frames,
                    {
                        id,
                        title: `Frame ${frames.length + 1}`,
                        x: draftFrameX,
                        y: draftFrameY,
                        w: draftFrameW,
                        h: draftFrameH,
                        locked: false,
                        hidden: false,
                        opacity: 1,
                        flipX: false,
                        flipY: false,
                    },
                ];
                selectedFrameId = id;
                selectedFrameIds = [id];
                selectedEmbedId = null;
                selectedEmbedIds = [];
            }
        }
    };

    const randomBackground = () => {
        const next = bgColors[Math.floor(Math.random() * bgColors.length)];
        backgroundColor = next;
    };

    const applyLightCanvasPreset = () => {
        backgroundColor = "#ffffff";
        strokeColor = "#111111";
    };

    const getRecordingCanvas = () => {
        if (excalidrawHostEl) {
            const canvases = Array.from(
                excalidrawHostEl.querySelectorAll("canvas"),
            ) as HTMLCanvasElement[];
            if (canvases.length) {
                canvases.sort(
                    (a, b) => b.width * b.height - a.width * a.height,
                );
                return canvases[0];
            }
        }
        return canvasEl;
    };

    const runRecordPreflight = () => {
        lastPreflightAt = Date.now();
        const recordingCanvas = getRecordingCanvas();
        if (!recordingCanvas) {
            setExportNotice("error", "videorecord.notice.preflight_canvas_not_ready");
            return false;
        }

        if (typeof MediaRecorder === "undefined") {
            setExportNotice(
                "error",
                "videorecord.notice.preflight_mediarecorder_unsupported",
            );
            return false;
        }

        if (typeof recordingCanvas.captureStream !== "function") {
            setExportNotice(
                "error",
                "videorecord.notice.preflight_capturestream_unsupported",
            );
            return false;
        }

        const mime = pickRecorderMime();
        if (!mime) return false;

        if (includeMicAudio && micDevices.length === 0) {
            setExportNotice("error", "videorecord.notice.preflight_no_mic_device");
            return false;
        }

        setExportNotice("info", "videorecord.notice.preflight_passed", {
            mime,
            camera: showCameraInRecord
                ? ` + ${tr("videorecord.notice.media.camera")}`
                : "",
            mic: includeMicAudio ? ` + ${tr("videorecord.notice.media.mic")}` : "",
        });
        return true;
    };

    const pickRecorderMime = () => {
        const webmCandidates = [
            "video/webm;codecs=vp9",
            "video/webm;codecs=vp8",
            "video/webm",
        ];
        const mp4Candidates = [
            "video/mp4;codecs=avc3.42E01E,mp4a.40.2",
            "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
            "video/mp4",
        ];

        const preferred =
            exportFormat === "mp4" ? mp4Candidates : webmCandidates;
        const fallback =
            exportFormat === "mp4" ? webmCandidates : mp4Candidates;

        exportNotice = "";
        exportNoticeLevel = "info";

        for (const m of preferred) {
            if (MediaRecorder.isTypeSupported(m)) {
                selectedMimeType = m;
                return m;
            }
        }
        for (const m of fallback) {
            if (MediaRecorder.isTypeSupported(m)) {
                selectedMimeType = m;
                if (exportFormat === "mp4" && m.includes("webm")) {
                    setExportNotice("warn", "videorecord.notice.mp4_fallback_webm");
                } else if (exportFormat === "webm" && m.includes("mp4")) {
                    setExportNotice("warn", "videorecord.notice.webm_fallback_mp4");
                }
                return m;
            }
        }
        selectedMimeType = "";
        setExportNotice("error", "videorecord.notice.no_supported_mime");
        return "";
    };

    const triggerRecordStart = async () => {
        if (
            isRecording ||
            isRecordingEligibilityChecking ||
            isRecordingStarting ||
            isRecordingStopping
        )
            return;
        isRecordingEligibilityChecking = true;
        const allowed = await requireMembershipFeature("video_recording").finally(
            () => {
                isRecordingEligibilityChecking = false;
            },
        );
        if (!allowed) return;
        if (isRecording || isRecordingStarting || isRecordingStopping) return;
        if (!runRecordPreflight()) return;
        selectCurrentSlideFrame({
            focusViewport: true,
            animateViewport: true,
            viewportZoomFactor: 0.92,
        });
        // 倒计时期间预先请求摄像头权限，避免录制开始时权限弹窗导致画面缺失
        if (showCameraInRecord) {
            try {
                await ensureCameraStream();
                clampCameraOverlayIntoSlide();
            } catch {}
        }
        if (includeMicAudio) {
            setExportNotice("info", "videorecord.notice.record_will_include_mic");
        }
        if (!enableRecordCountdown || recordCountdownSeconds <= 0) {
            await startRecord();
            return;
        }
        recordCountdownLeft = recordCountdownSeconds;
        const t = window.setInterval(async () => {
            recordCountdownLeft -= 1;
            if (recordCountdownLeft <= 0) {
                clearInterval(t);
                recordCountdownLeft = 0;
                await startRecord();
            }
        }, 1000);
    };

    const clearStopTimer = () => {
        if (recorderStopTimer) {
            clearTimeout(recorderStopTimer);
            recorderStopTimer = null;
        }
    };

    const startRecord = async () => {
        if (isRecording || isRecordingStarting || isRecordingStopping) return;
        isRecordingStarting = true;
        clearStopTimer();
        stopHandled = false;
        clampCameraOverlayIntoSlide();

        // only canvas stream is recorded; DOM overlays won't be captured
        const recordingCanvas = getRecordingCanvas();
        if (
            !recordingCanvas ||
            typeof recordingCanvas.captureStream !== "function"
        ) {
            setExportNotice("error", "videorecord.notice.record_start_canvas_unavailable");
            isRecordingStarting = false;
            return;
        }
        let recordingSurface: HTMLCanvasElement = recordingCanvas;
        try {
            recordingSurface = await startBridgeCompositeLoop(recordingCanvas);
        } catch (e) {
            console.warn("bridge recording crop/composite failed", e);
            setExportNotice("warn", "videorecord.notice.record_crop_fallback");
        }
        const canvasStream = recordingSurface.captureStream(60);
        const stream = new MediaStream();
        for (const t of canvasStream.getVideoTracks()) {
            t.onended = () => {
                if (!isRecording || isRecordingStopping) return;
                setExportNotice("warn", "videorecord.notice.video_track_ended");
                stopRecord("video-ended");
            };
            stream.addTrack(t);
        }

        if (includeMicAudio) {
            try {
                micStream = await navigator.mediaDevices.getUserMedia({
                    audio: buildMicAudioConstraints(),
                    video: false,
                });

                const AC =
                    window.AudioContext ||
                    (
                        window as unknown as {
                            webkitAudioContext?: typeof AudioContext;
                        }
                    ).webkitAudioContext;
                if (AC) {
                    micAudioCtx = new AC();
                    const source =
                        micAudioCtx.createMediaStreamSource(micStream);
                    micDest = micAudioCtx.createMediaStreamDestination();
                    micProcessingNodes = connectMicProcessingGraph(
                        micAudioCtx,
                        source,
                        micDest,
                    );
                    if (micAudioCtx.state === "suspended") {
                        try {
                            await micAudioCtx.resume();
                        } catch {}
                    }
                    for (const t of micDest.stream.getAudioTracks()) {
                        t.onended = () => {
                            if (!isRecording) return;
                            setExportNotice("warn", "videorecord.notice.mic_track_ended");
                        };
                        stream.addTrack(t);
                    }
                } else {
                    for (const t of micStream.getAudioTracks()) {
                        t.onended = () => {
                            if (!isRecording) return;
                            setExportNotice("warn", "videorecord.notice.mic_track_ended");
                        };
                        stream.addTrack(t);
                    }
                }
            } catch (e) {
                console.warn("mic capture failed", e);
                setExportNotice("warn", "videorecord.notice.mic_unavailable_video_only");
            }
        }
        const mime = pickRecorderMime();

        chunks = [];
        try {
            recorder = mime
                ? new MediaRecorder(stream, { mimeType: mime })
                : new MediaRecorder(stream);
        } catch (err) {
            setExportNotice("error", "videorecord.notice.recorder_init_failed");
            stopMicStream();
            isRecordingStarting = false;
            return;
        }

        recorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
                chunks.push(event.data);
                lastChunkAt = Date.now();
            }
        };

        recorder.onerror = () => {
            recordingStopCause = "recorder-error";
            setExportNotice("error", "videorecord.notice.recorder_error_stopping");
            try {
                recorder?.requestData();
            } catch {}
            window.setTimeout(() => {
                try {
                    recorder?.stop();
                } catch {}
            }, 80);
        };

        recorder.onstop = () => {
            if (stopHandled) return;
            stopHandled = true;
            clearStopTimer();

            if (timer) {
                clearInterval(timer);
                timer = null;
            }

            isRecording = false;
            isRecordPaused = false;
            isRecordingStopping = false;
            if (cameraRenderRaf) cancelAnimationFrame(cameraRenderRaf);
            cameraRenderRaf = 0;
            stopCameraStream();
            stopBridgeComposite();
            stopMicStream();

            if (!chunks.length) {
                setExportNotice("error", "videorecord.notice.no_output_chunks");
                return;
            }
            const actualType =
                recorder?.mimeType || selectedMimeType || "video/webm";
            const ext = actualType.includes("mp4") ? "mp4" : "webm";
            const blob = new Blob(chunks, { type: actualType });
            if (blob.size < 32 * 1024) {
                setExportNotice("warn", "videorecord.notice.output_too_small");
            }
            downloadRecordingBlob(blob, ext);
            const staleChunkMs = lastChunkAt ? Date.now() - lastChunkAt : 0;
            const staleChunk = staleChunkMs > 3000;
            const causeLabel =
                recordingStopCause === "user"
                    ? tr("videorecord.notice.stop_cause.user")
                    : recordingStopCause === "pagehide"
                      ? tr("videorecord.notice.stop_cause.pagehide")
                      : recordingStopCause === "video-ended"
                        ? tr("videorecord.notice.stop_cause.video_ended")
                        : recordingStopCause === "recorder-error"
                          ? tr("videorecord.notice.stop_cause.recorder_error")
                          : recordingStopCause === "timeout"
                            ? tr("videorecord.notice.stop_cause.timeout")
                            : tr("videorecord.notice.stop_cause.unknown");
            setExportNotice(
                staleChunk || recordingStopCause !== "user" ? "warn" : "info",
                "videorecord.notice.export_complete",
                {
                    ext: ext.toUpperCase(),
                    size_kb: Math.round(blob.size / 1024),
                    cause: causeLabel,
                    tail: staleChunk
                        ? tr("videorecord.notice.export_tail", {
                              seconds: Math.round(staleChunkMs / 1000),
                          })
                        : "",
                },
            );
        };

        try {
            recordingStopCause = "unknown";
            recorder.start(300);
            isRecording = true;
            isRecordPaused = false;
            selectCurrentSlideFrame({
                focusViewport: true,
                animateViewport: false,
                viewportZoomFactor: 0.92,
            });
            const hasAudioTrack = stream.getAudioTracks().length > 0;
            if (hasAudioTrack) {
                setExportNotice("info", "videorecord.notice.record_started_with_audio");
            } else {
                setExportNotice("warn", "videorecord.notice.record_started_without_audio");
            }
        } catch {
            setExportNotice("error", "videorecord.notice.record_start_failed");
            stopMicStream();
            isRecordingStarting = false;
            return;
        }
        recordDuration = 0;
        timer = setInterval(() => {
            if (!isRecordPaused) recordDuration += 1;
        }, 1000);
        isRecordingStarting = false;
    };

    const stopRecord = (
        cause:
            | "user"
            | "pagehide"
            | "video-ended"
            | "recorder-error"
            | "unknown" = "user",
    ) => {
        if (!recorder || recorder.state === "inactive" || isRecordingStopping)
            return;
        if (recorder.state !== "recording" && recorder.state !== "paused")
            return;
        recordingStopCause = cause;
        isRecordingStopping = true;

        try {
            recorder.requestData();
        } catch {}
        window.setTimeout(() => {
            try {
                recorder?.requestData();
            } catch {}
        }, 120);

        try {
            recorder.stop();
        } catch {
            isRecordingStopping = false;
            setExportNotice("error", "videorecord.notice.stop_failed");
            return;
        }

        if (cameraRenderRaf) cancelAnimationFrame(cameraRenderRaf);
        cameraRenderRaf = 0;

        clearStopTimer();
        recorderStopTimer = window.setTimeout(() => {
            if (isRecordingStopping && !stopHandled) {
                isRecordingStopping = false;
                isRecording = false;
                recordingStopCause = "timeout";
                stopBridgeComposite();
                stopCameraStream();
                stopMicStream();
                setExportNotice("warn", "videorecord.notice.stop_timeout_forced");
            }
        }, 3200);
    };

    const togglePauseRecord = () => {
        if (!recorder || recorder.state === "inactive") return;
        if (recorder.state === "recording") {
            try {
                recorder.pause();
                isRecordPaused = true;
            } catch {
                setExportNotice("warn", "videorecord.notice.pause_unsupported");
            }
            return;
        }
        if (recorder.state === "paused") {
            try {
                recorder.resume();
                isRecordPaused = false;
            } catch {
                setExportNotice("warn", "videorecord.notice.resume_unsupported");
            }
        }
    };

    const downloadRecordingBlob = (blob: Blob, ext: "webm" | "mp4") => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `videorecord-${Date.now()}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    };

    const formatDuration = (sec: number) => {
        const m = String(Math.floor(sec / 60)).padStart(2, "0");
        const s = String(sec % 60).padStart(2, "0");
        return `${m}:${s}`;
    };

    const syncTeleprompterScrollFromElement = () => {
        if (!teleprompterTextEl) return;
        teleprompterScrollTop = teleprompterTextEl.scrollTop;
    };

    const applyTeleprompterScroll = (nextScrollTop: number) => {
        if (!teleprompterTextEl) return;
        const maxScroll = Math.max(
            0,
            teleprompterTextEl.scrollHeight - teleprompterTextEl.clientHeight,
        );
        teleprompterScrollTop = clamp(nextScrollTop, 0, maxScroll);
        teleprompterTextEl.scrollTop = teleprompterScrollTop;
    };

    const stopTeleprompter = () => {
        syncTeleprompterScrollFromElement();
        isTeleprompterRunning = false;
        teleprompterLastTs = 0;
        if (teleprompterRaf) cancelAnimationFrame(teleprompterRaf);
        teleprompterRaf = 0;
    };

    const runTeleprompter = (ts: number) => {
        if (!isTeleprompterRunning || !teleprompterTextEl) return;

        if (!teleprompterLastTs) teleprompterLastTs = ts;
        const dt = (ts - teleprompterLastTs) / 1000;
        teleprompterLastTs = ts;

        const maxScroll = Math.max(
            0,
            teleprompterTextEl.scrollHeight - teleprompterTextEl.clientHeight,
        );
        teleprompterScrollTop = clamp(
            teleprompterScrollTop + teleprompterSpeed * dt,
            0,
            maxScroll,
        );
        if (teleprompterScrollTop >= maxScroll) {
            applyTeleprompterScroll(maxScroll);
            stopTeleprompter();
            return;
        }

        applyTeleprompterScroll(teleprompterScrollTop);
        teleprompterRaf = requestAnimationFrame(runTeleprompter);
    };

    const startTeleprompter = () => {
        if (!showTeleprompter || isTeleprompterRunning) return;
        syncTeleprompterScrollFromElement();
        isTeleprompterRunning = true;
        teleprompterLastTs = 0;
        teleprompterRaf = requestAnimationFrame(runTeleprompter);
    };

    const onTeleprompterWheel = (e: WheelEvent) => {
        if (!isTeleprompterRunning || !teleprompterTextEl) return;
        e.preventDefault();
        applyTeleprompterScroll(teleprompterScrollTop + e.deltaY);
        teleprompterLastTs = performance.now();
    };

    const toggleTeleprompterPlayback = () => {
        if (isTeleprompterRunning) {
            stopTeleprompter();
            return;
        }

        startTeleprompter();
    };

    const toggleTeleprompterControlsDrawer = () => {
        teleprompterControlsExpanded = !teleprompterControlsExpanded;
    };

    const toggleTeleprompterPanel = () => {
        const next = !showTeleprompter;
        showTeleprompter = next;
        if (!next) {
            stopTeleprompter();
            return;
        }

        // On mobile, persisted desktop offsets can place the panel off-screen.
        if (typeof window !== "undefined" && window.innerWidth <= 768) {
            teleprompterOffsetX = 0;
            teleprompterOffsetY = 0;
        }

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                clampAndSnapTeleprompter();
                persistTeleprompterPrefs();
            });
        });
    };

    const startDragTeleprompter = (e: PointerEvent) => {
        e.preventDefault();
        draggingTeleprompter = true;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        dragBaseX = teleprompterOffsetX;
        dragBaseY = teleprompterOffsetY;
    };

    const startDragSlidesPanel = (e: PointerEvent) => {
        if (isMobileViewport()) return;
        e.preventDefault();
        draggingSlidesPanel = true;
        spDragStartX = e.clientX;
        spDragStartY = e.clientY;
        spDragBaseX = slidesPanelOffsetX;
        spDragBaseY = slidesPanelOffsetY;
    };

    const onWindowPointerMove = (e: PointerEvent) => {
        if (draggingTeleprompter) {
            teleprompterOffsetX = dragBaseX + (e.clientX - dragStartX);
            teleprompterOffsetY = dragBaseY + (e.clientY - dragStartY);
        }
        if (draggingSlidesPanel) {
            slidesPanelOffsetX = spDragBaseX + (e.clientX - spDragStartX);
            slidesPanelOffsetY = spDragBaseY + (e.clientY - spDragStartY);
        }
        if (draggingFloatingControls) {
            floatingControlsX = fcDragBaseX + (e.clientX - fcDragStartX);
            floatingControlsY = fcDragBaseY + (e.clientY - fcDragStartY);
        }
        if (draggingCameraOverlay) {
            const dx = e.clientX - cameraDragStartX;
            const dy = e.clientY - cameraDragStartY;
            const nextX = Math.max(
                cameraDragMinX,
                Math.min(cameraDragMaxX, cameraDragBaseX + dx),
            );
            const nextY = Math.max(
                cameraDragMinY,
                Math.min(cameraDragMaxY, cameraDragBaseY + dy),
            );
            cameraOffsetX = Math.round(nextX - cameraDragOriginBaseX);
            cameraOffsetY = Math.round(nextY - cameraDragOriginBaseY);
        }
    };

    const onWindowPointerUp = () => {
        if (draggingTeleprompter) {
            draggingTeleprompter = false;
            clampAndSnapTeleprompter();
            persistTeleprompterPrefs();
        }
        if (draggingSlidesPanel) {
            draggingSlidesPanel = false;
            clampSlidesPanelIntoViewport();
            persistSlidesPanelPrefs();
        }
        if (draggingFloatingControls) {
            draggingFloatingControls = false;
        }
        if (draggingCameraOverlay) {
            draggingCameraOverlay = false;
            clampCameraOverlayIntoSlide();
        }
    };

    $: if (teleprompterHydrated) {
        teleprompterOffsetX;
        teleprompterOffsetY;
        teleprompterSpeed;
        teleprompterOpacity;
        teleprompterFontSize;
        teleprompterText;
        teleprompterControlsExpanded;
        persistTeleprompterPrefs();
    }

    $: teleprompterSpeed = sanitizeTeleprompterSpeed(teleprompterSpeed);

    $: cameraFillZoom = sanitizeCameraFillZoom(cameraFillZoom);

    $: autosaveSignature = `${activeSlide}|${slides.length}|${(slides[activeSlide] || "").length}|${bridgeSlides.length}|${bridgeSlides[activeSlide]?.elements?.length ?? 0}|${frames.length}|${webEmbeds.length}|${aspectRatio}|${backgroundColor}|${canvasCornerRadius}|${canvasInnerPadding}|${cameraFillFrame}|${cameraFillZoom}`;

    $: if (typeof window !== "undefined" && autosaveSignature) {
        // throttled autosave for both whiteboard runtimes
        scheduleProjectAutosave();
    }

    $: if (cameraPreviewCanvasEl && cameraVideoEl && !cameraPreviewRaf) {
        cameraPreviewRaf = requestAnimationFrame(drawCameraPreviewFrame);
    }

    let cameraZoomApplyTimer: ReturnType<typeof setTimeout> | null = null;
    $: if (cameraStream) {
        cameraFillZoom;
        cameraFillFrame;
        if (cameraZoomApplyTimer) clearTimeout(cameraZoomApplyTimer);
        cameraZoomApplyTimer = setTimeout(() => {
            cameraZoomApplyTimer = null;
            void applyCameraTrackZoomPreference();
        }, 150);
    }

    $: if (showCameraAdjust && (!showCameraInRecord || !cameraFillFrame)) {
        closeCameraAdjust();
    }

    $: {
        const focusMode =
            isRecording || isRecordingStarting || recordCountdownLeft > 0;
        bridgeViewportVersion;
        activeSlide;
        if (!focusMode) {
            activeSlideFocusStyle = "";
        } else {
            const surface = getCameraSurfaceSize();
            if (!surface) {
                activeSlideFocusStyle = "";
            } else {
                const bounds = getCameraConstraintRect(
                    surface.width,
                    surface.height,
                );
                activeSlideFocusStyle = `left:${Math.round(bounds.left)}px; top:${Math.round(bounds.top)}px; width:${Math.round(bounds.width)}px; height:${Math.round(bounds.height)}px;`;
            }
        }
    }

    $: if (isRecording && showCameraInRecord && !cameraFillFrame) {
        activeSlide;
        cameraCorner;
        cameraMargin;
        cameraSize;
        requestAnimationFrame(() => clampCameraOverlayIntoSlide());
    }

    $: {
        isRecording;
        showCameraInRecord;
        cameraStream;
        activeSlide;
        bridgeViewportVersion;
        cameraCorner;
        cameraMargin;
        cameraSize;
        cameraRadius;
        cameraFillFrame;
        cameraOffsetX;
        cameraOffsetY;
        showCameraAdjust;
        cameraOverlayStyle =
            (isRecording || showCameraAdjust) &&
            showCameraInRecord &&
            !!cameraStream
                ? getCameraOverlayStyle()
                : "display:none;";
    }

    const toggleFrameSelection = (id: string, additive: boolean) => {
        if (!additive) {
            selectedFrameIds = [id];
            selectedFrameId = id;
            selectedEmbedIds = [];
            selectedEmbedId = null;
            return;
        }

        if (selectedFrameIds.includes(id)) {
            selectedFrameIds = selectedFrameIds.filter((x) => x !== id);
        } else {
            selectedFrameIds = [...selectedFrameIds, id];
        }
        selectedFrameId = selectedFrameIds[0] || null;
    };

    const toggleEmbedSelection = (id: string, additive: boolean) => {
        if (!additive) {
            selectedEmbedIds = [id];
            selectedEmbedId = id;
            selectedFrameIds = [];
            selectedFrameId = null;
            return;
        }

        if (selectedEmbedIds.includes(id)) {
            selectedEmbedIds = selectedEmbedIds.filter((x) => x !== id);
        } else {
            selectedEmbedIds = [...selectedEmbedIds, id];
        }
        selectedEmbedId = selectedEmbedIds[0] || null;
    };

    const clearAllSelections = () => {
        selectedFrameId = null;
        selectedEmbedId = null;
        selectedFrameIds = [];
        selectedEmbedIds = [];
    };

    const selectAllVisibleObjects = () => {
        selectedFrameIds = frames.filter((f) => !f.hidden).map((f) => f.id);
        selectedEmbedIds = webEmbeds.filter((e) => !e.hidden).map((e) => e.id);
        selectedFrameId = selectedFrameIds[0] || null;
        selectedEmbedId = selectedEmbedIds[0] || null;
    };

    const nudgeSelected = (dx: number, dy: number) => {
        if (selectedFrameIds.length) {
            frames = frames.map((f) => {
                if (!selectedFrameIds.includes(f.id) || f.locked) return f;
                const c = clampToViewport(f.x + dx, f.y + dy, f.w, f.h);
                return { ...f, x: c.x, y: c.y };
            });
        }

        if (selectedEmbedIds.length) {
            webEmbeds = webEmbeds.map((em) => {
                if (!selectedEmbedIds.includes(em.id) || em.locked) return em;
                const c = clampToViewport(em.x + dx, em.y + dy, em.w, em.h);
                return { ...em, x: c.x, y: c.y };
            });
        }
    };

    const alignSelectedGroup = (
        mode: "left" | "center" | "right" | "top" | "middle" | "bottom",
    ) => {
        if (selectedFrameIds.length) {
            frames = frames.map((f) => {
                if (!selectedFrameIds.includes(f.id) || f.locked) return f;
                let x = f.x;
                let y = f.y;
                if (mode === "left") x = 8;
                if (mode === "center")
                    x = Math.round((window.innerWidth - f.w) / 2);
                if (mode === "right")
                    x = Math.round(window.innerWidth - f.w - 8);
                if (mode === "top") y = 8;
                if (mode === "middle")
                    y = Math.round((window.innerHeight - f.h) / 2);
                if (mode === "bottom")
                    y = Math.round(window.innerHeight - f.h - 8);
                const c = clampToViewport(x, y, f.w, f.h);
                return { ...f, x: c.x, y: c.y };
            });
        }

        if (selectedEmbedIds.length) {
            webEmbeds = webEmbeds.map((em) => {
                if (!selectedEmbedIds.includes(em.id) || em.locked) return em;
                let x = em.x;
                let y = em.y;
                if (mode === "left") x = 8;
                if (mode === "center")
                    x = Math.round((window.innerWidth - em.w) / 2);
                if (mode === "right")
                    x = Math.round(window.innerWidth - em.w - 8);
                if (mode === "top") y = 8;
                if (mode === "middle")
                    y = Math.round((window.innerHeight - em.h) / 2);
                if (mode === "bottom")
                    y = Math.round(window.innerHeight - em.h - 8);
                const c = clampToViewport(x, y, em.w, em.h);
                return { ...em, x: c.x, y: c.y };
            });
        }
    };

    const copySelection = () => {
        copiedFrames = frames
            .filter((f) => selectedFrameIds.includes(f.id))
            .map((f) => ({ ...f }));
        copiedEmbeds = webEmbeds
            .filter((e) => selectedEmbedIds.includes(e.id))
            .map((e) => ({ ...e }));
    };

    const pasteSelection = () => {
        const now = Date.now();
        const newFrameIds: string[] = [];
        const newEmbedIds: string[] = [];

        if (copiedFrames.length) {
            const created = copiedFrames.map((f, i) => {
                const id = `${now}-f-${i}-${Math.random().toString(16).slice(2, 6)}`;
                newFrameIds.push(id);
                return {
                    ...f,
                    id,
                    x: f.x + 24,
                    y: f.y + 24,
                    title: `${f.title} copy`,
                };
            });
            frames = [...frames, ...created];
        }

        if (copiedEmbeds.length) {
            const created = copiedEmbeds.map((e, i) => {
                const id = `${now}-e-${i}-${Math.random().toString(16).slice(2, 6)}`;
                newEmbedIds.push(id);
                return { ...e, id, x: e.x + 24, y: e.y + 24 };
            });
            webEmbeds = [...webEmbeds, ...created];
        }

        if (newFrameIds.length || newEmbedIds.length) {
            selectedFrameIds = newFrameIds;
            selectedEmbedIds = newEmbedIds;
            selectedFrameId = newFrameIds[0] || null;
            selectedEmbedId = newEmbedIds[0] || null;
        }
    };

    const moveSelectionLayer = (dir: "front" | "back") => {
        if (selectedFrameIds.length) {
            const selected = frames.filter((f) =>
                selectedFrameIds.includes(f.id),
            );
            const others = frames.filter(
                (f) => !selectedFrameIds.includes(f.id),
            );
            frames =
                dir === "front"
                    ? [...others, ...selected]
                    : [...selected, ...others];
        }

        if (selectedEmbedIds.length) {
            const selected = webEmbeds.filter((e) =>
                selectedEmbedIds.includes(e.id),
            );
            const others = webEmbeds.filter(
                (e) => !selectedEmbedIds.includes(e.id),
            );
            webEmbeds =
                dir === "front"
                    ? [...others, ...selected]
                    : [...selected, ...others];
        }
    };

    const moveSelectionLayerStep = (delta: -1 | 1) => {
        if (selectedFrameIds.length) {
            const arr = [...frames];
            if (delta > 0) {
                for (let i = arr.length - 2; i >= 0; i--) {
                    const a = arr[i];
                    const b = arr[i + 1];
                    if (
                        selectedFrameIds.includes(a.id) &&
                        !selectedFrameIds.includes(b.id)
                    ) {
                        arr[i] = b;
                        arr[i + 1] = a;
                    }
                }
            } else {
                for (let i = 1; i < arr.length; i++) {
                    const a = arr[i - 1];
                    const b = arr[i];
                    if (
                        !selectedFrameIds.includes(a.id) &&
                        selectedFrameIds.includes(b.id)
                    ) {
                        arr[i - 1] = b;
                        arr[i] = a;
                    }
                }
            }
            frames = arr;
        }

        if (selectedEmbedIds.length) {
            const arr = [...webEmbeds];
            if (delta > 0) {
                for (let i = arr.length - 2; i >= 0; i--) {
                    const a = arr[i];
                    const b = arr[i + 1];
                    if (
                        selectedEmbedIds.includes(a.id) &&
                        !selectedEmbedIds.includes(b.id)
                    ) {
                        arr[i] = b;
                        arr[i + 1] = a;
                    }
                }
            } else {
                for (let i = 1; i < arr.length; i++) {
                    const a = arr[i - 1];
                    const b = arr[i];
                    if (
                        !selectedEmbedIds.includes(a.id) &&
                        selectedEmbedIds.includes(b.id)
                    ) {
                        arr[i - 1] = b;
                        arr[i] = a;
                    }
                }
            }
            webEmbeds = arr;
        }
    };

    const resizeSelectedBy = (ratio: number) => {
        if (selectedFrameIds.length) {
            frames = frames.map((f) => {
                if (!selectedFrameIds.includes(f.id) || f.locked) return f;
                const w = Math.max(120, Math.round(f.w * ratio));
                const h = Math.max(80, Math.round(f.h * ratio));
                const c = clampToViewport(f.x, f.y, w, h);
                return { ...f, w, h, x: c.x, y: c.y };
            });
        }

        if (selectedEmbedIds.length) {
            webEmbeds = webEmbeds.map((e) => {
                if (!selectedEmbedIds.includes(e.id) || e.locked) return e;
                const w = Math.max(220, Math.round(e.w * ratio));
                const h = Math.max(140, Math.round(e.h * ratio));
                const c = clampToViewport(e.x, e.y, w, h);
                return { ...e, w, h, x: c.x, y: c.y };
            });
        }
    };

    const setSelectedLock = (locked: boolean) => {
        if (selectedFrameIds.length) {
            frames = frames.map((f) =>
                selectedFrameIds.includes(f.id) ? { ...f, locked } : f,
            );
        }
        if (selectedEmbedIds.length) {
            webEmbeds = webEmbeds.map((e) =>
                selectedEmbedIds.includes(e.id) ? { ...e, locked } : e,
            );
        }
    };

    const setSelectedVisibility = (hidden: boolean) => {
        if (selectedFrameIds.length) {
            frames = frames.map((f) =>
                selectedFrameIds.includes(f.id) ? { ...f, hidden } : f,
            );
        }
        if (selectedEmbedIds.length) {
            webEmbeds = webEmbeds.map((e) =>
                selectedEmbedIds.includes(e.id) ? { ...e, hidden } : e,
            );
        }
    };

    const unhideAllObjects = () => {
        frames = frames.map((f) => ({ ...f, hidden: false }));
        webEmbeds = webEmbeds.map((e) => ({ ...e, hidden: false }));
    };

    const flipSelected = (axis: "x" | "y") => {
        if (selectedFrameIds.length) {
            frames = frames.map((f) => {
                if (!selectedFrameIds.includes(f.id) || f.locked) return f;
                return axis === "x"
                    ? { ...f, flipX: !(f.flipX ?? false) }
                    : { ...f, flipY: !(f.flipY ?? false) };
            });
        }
        if (selectedEmbedIds.length) {
            webEmbeds = webEmbeds.map((e) => {
                if (!selectedEmbedIds.includes(e.id) || e.locked) return e;
                return axis === "x"
                    ? { ...e, flipX: !(e.flipX ?? false) }
                    : { ...e, flipY: !(e.flipY ?? false) };
            });
        }
    };

    const normalizeSelectedSize = () => {
        const selectedFrames = frames.filter(
            (f) => selectedFrameIds.includes(f.id) && !f.locked,
        );
        const selectedEmbeds = webEmbeds.filter(
            (e) => selectedEmbedIds.includes(e.id) && !e.locked,
        );

        if (selectedFrames.length > 1) {
            const base = selectedFrames[0];
            frames = frames.map((f) => {
                if (!selectedFrameIds.includes(f.id) || f.locked) return f;
                const c = clampToViewport(f.x, f.y, base.w, base.h);
                return { ...f, w: base.w, h: base.h, x: c.x, y: c.y };
            });
        }

        if (selectedEmbeds.length > 1) {
            const base = selectedEmbeds[0];
            webEmbeds = webEmbeds.map((e) => {
                if (!selectedEmbedIds.includes(e.id) || e.locked) return e;
                const c = clampToViewport(e.x, e.y, base.w, base.h);
                return { ...e, w: base.w, h: base.h, x: c.x, y: c.y };
            });
        }
    };

    const distributeSelected = (axis: "x" | "y") => {
        const selectedF = frames.filter(
            (f) => selectedFrameIds.includes(f.id) && !f.locked && !f.hidden,
        );
        if (selectedF.length >= 3) {
            const sorted = [...selectedF].sort((a, b) =>
                axis === "x" ? a.x - b.x : a.y - b.y,
            );
            const first = sorted[0];
            const last = sorted[sorted.length - 1];
            const span = axis === "x" ? last.x - first.x : last.y - first.y;
            const step = span / (sorted.length - 1);
            const posMap = new Map<string, number>();
            sorted.forEach((item, idx) =>
                posMap.set(
                    item.id,
                    Math.round((axis === "x" ? first.x : first.y) + step * idx),
                ),
            );
            frames = frames.map((f) => {
                const v = posMap.get(f.id);
                if (v == null) return f;
                const c =
                    axis === "x"
                        ? clampToViewport(v, f.y, f.w, f.h)
                        : clampToViewport(f.x, v, f.w, f.h);
                return { ...f, x: c.x, y: c.y };
            });
        }

        const selectedE = webEmbeds.filter(
            (e) => selectedEmbedIds.includes(e.id) && !e.locked && !e.hidden,
        );
        if (selectedE.length >= 3) {
            const sorted = [...selectedE].sort((a, b) =>
                axis === "x" ? a.x - b.x : a.y - b.y,
            );
            const first = sorted[0];
            const last = sorted[sorted.length - 1];
            const span = axis === "x" ? last.x - first.x : last.y - first.y;
            const step = span / (sorted.length - 1);
            const posMap = new Map<string, number>();
            sorted.forEach((item, idx) =>
                posMap.set(
                    item.id,
                    Math.round((axis === "x" ? first.x : first.y) + step * idx),
                ),
            );
            webEmbeds = webEmbeds.map((e) => {
                const v = posMap.get(e.id);
                if (v == null) return e;
                const c =
                    axis === "x"
                        ? clampToViewport(v, e.y, e.w, e.h)
                        : clampToViewport(e.x, v, e.w, e.h);
                return { ...e, x: c.x, y: c.y };
            });
        }
    };

    const toggleFrameLock = (id: string) => {
        frames = frames.map((f) =>
            f.id === id ? { ...f, locked: !f.locked } : f,
        );
    };

    const toggleEmbedLock = (id: string) => {
        webEmbeds = webEmbeds.map((e) =>
            e.id === id ? { ...e, locked: !e.locked } : e,
        );
    };

    const updateFrameProps = (id: string, patch: Partial<FrameItem>) => {
        frames = frames.map((f) => {
            if (f.id !== id) return f;
            const next = { ...f, ...patch };
            const c = clampToViewport(next.x, next.y, next.w, next.h);
            const opacity = Math.max(0.05, Math.min(1, next.opacity ?? 1));
            return { ...next, x: c.x, y: c.y, opacity };
        });
    };

    const updateEmbedProps = (id: string, patch: Partial<WebEmbedItem>) => {
        webEmbeds = webEmbeds.map((e) => {
            if (e.id !== id) return e;
            const next = { ...e, ...patch };
            const c = clampToViewport(next.x, next.y, next.w, next.h);
            const opacity = Math.max(0.05, Math.min(1, next.opacity ?? 1));
            return { ...next, x: c.x, y: c.y, opacity };
        });
    };

    const inputValue = (e: Event) =>
        (e.currentTarget as HTMLInputElement).value;
    const inputNumber = (e: Event, fallback = 0) => {
        const n = Number(inputValue(e));
        return Number.isFinite(n) ? n : fallback;
    };

    $: selectionCount = 0;
    $: toolLabel = "EX";

    $: saveAgeText = lastProjectSaveAt
        ? `${Math.max(0, Math.floor((Date.now() - lastProjectSaveAt) / 1000))}s`
        : "--";
    $: hiddenFrames = frames.filter((f) => f.hidden);
    $: hiddenEmbeds = webEmbeds.filter((e) => e.hidden);

    $: boardCursor =
        tool === "text"
            ? "text"
            : tool === "select"
              ? slideDragging
                  ? "grabbing"
                  : "grab"
              : tool === "laser"
                ? "crosshair"
                : "crosshair";

    $: if (canUseVideoRecord && excalidrawHostEl) {
        void mountExcalidrawBridge();
    }
    $: if (
        canUseVideoRecord &&
        excalidrawHostEl &&
        excalidrawMounted &&
        mountedExcalidrawLangCode !== excalidrawLangCode
    ) {
        unmountExcalidrawBridge();
        void mountExcalidrawBridge();
    }

    $: mobileImmersiveMode =
        isRecording ||
        isRecordingStarting ||
        isRecordingStopping ||
        recordCountdownLeft > 0 ||
        showSettings;

    $: if (typeof document !== "undefined") {
        if (mobileImmersiveMode) {
            document.body.dataset.vrImmersive = "1";
        } else {
            delete document.body.dataset.vrImmersive;
        }
    }

    $: mobileImmersiveMode =
        isRecording ||
        isRecordingStarting ||
        isRecordingStopping ||
        recordCountdownLeft > 0 ||
        showSettings;

    $: if (typeof document !== "undefined") {
        if (mobileImmersiveMode) {
            document.body.dataset.vrImmersive = "1";
        } else {
            delete document.body.dataset.vrImmersive;
        }
    }

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
        if (!isRecording) return;
        e.preventDefault();
        e.returnValue = tr("videorecord.notice.before_unload");
    };

    const onPageHide = () => {
        if (!isRecording || isRecordingStopping) return;
        setExportNotice("warn", "videorecord.notice.pagehide_autostop");
        stopRecord("pagehide");
    };

    const onGlobalKeydown = (e: KeyboardEvent) => {
        if (!canUseVideoRecord) return;

        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        const isTypingTarget =
            !!target &&
            (target.isContentEditable ||
                tag === "INPUT" ||
                tag === "TEXTAREA" ||
                tag === "SELECT");

        if (isTypingTarget) return;

        if (e.key.toLowerCase() === "p") {
            e.preventDefault();
            if (isRecording) stopRecord();
            else void triggerRecordStart();
            return;
        }

        if (e.key.toLowerCase() === "k") {
            e.preventDefault();
            if (isRecording) togglePauseRecord();
            return;
        }
    };
</script>

<svelte:window
    on:keydown={onGlobalKeydown}
    on:beforeunload={onBeforeUnload}
    on:pagehide={onPageHide}
    on:pointermove={onWindowPointerMove}
    on:pointerup={onWindowPointerUp}
    on:pointerdown={(e) => {
        onRecordModeOutsidePointer(e);
        onCameraAdjustOutsidePointer(e);
    }}
/>

<svelte:head>
    <title>{seoTitle}</title>
    <meta name="description" content={seoDescription} />
    <meta name="keywords" content={seoKeywords} />
    <meta property="og:title" content={seoTitle} />
    <meta property="og:description" content={seoDescription} />
    <meta property="og:type" content="website" />
    <meta property="og:image" content={`https://${fallbackHost}/og.png`} />
    <meta property="og:image:alt" content="FreeSaveVideo video downloader preview" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={seoTitle} />
    <meta name="twitter:description" content={seoDescription} />
    <meta name="twitter:image" content={`https://${fallbackHost}/og.png`} />
    <meta name="twitter:image:alt" content="FreeSaveVideo video downloader preview" />
    {@html `<script type="application/ld+json">${JSON.stringify(seoJsonLd).replace(/</g, "\\u003c")}</script>`}
</svelte:head>

<div class="page" class:settings-open={showSettings && canUseVideoRecord}>
    {#if !environmentChecked}
        <section class="environment-message" aria-live="polite">
            <div class="environment-message-inner">
                <p class="environment-eyebrow">
                    {$t("videorecord.environment.checking_label")}
                </p>
                <h1>{$t("videorecord.environment.checking_title")}</h1>
                <p>{$t("videorecord.environment.checking_body")}</p>
            </div>
        </section>
    {:else if environmentBlockReason}
        <section class="environment-message" aria-live="polite">
            <div class="environment-message-inner">
                <p class="environment-eyebrow">
                    {$t("videorecord.environment.blocked_label")}
                </p>
                <h1>
                    {$t(
                        environmentBlockReason === "wechat"
                            ? "videorecord.environment.wechat_title"
                            : "videorecord.environment.mobile_title",
                    )}
                </h1>
                <p>
                    {$t(
                        environmentBlockReason === "wechat"
                            ? "videorecord.environment.wechat_body"
                            : "videorecord.environment.mobile_body",
                    )}
                </p>
            </div>
        </section>
    {:else}
    <input
        bind:this={imageInputEl}
        type="file"
        accept="image/*"
        class="hidden-file-input"
        on:change={onImageSelected}
    />

    <div
        bind:this={boardWrapEl}
        class="board-wrap"
        class:recording-slide-focus={isRecording ||
            isRecordingStarting ||
            recordCountdownLeft > 0}
        style={`border-radius:${canvasCornerRadius}px; padding:${canvasInnerPadding}px;`}
    >
        <canvas
            bind:this={canvasEl}
            class="board"
            style={`cursor:${boardCursor}; opacity:0;`}
            on:pointerenter={enterBoard}
            on:pointerdown={beginDraw}
            on:pointermove={draw}
            on:pointerup={endDraw}
            on:pointercancel={endDraw}
            on:pointerleave={(e) => {
                endDraw(e);
                leaveBoard();
            }}
        />

        <div class="excalidraw-host" bind:this={excalidrawHostEl}></div>

        {#if activeSlideFocusStyle}
            <div
                class="slide-focus-overlay"
                class:recording={isRecording}
                style={activeSlideFocusStyle}
            ></div>
        {/if}

        {#if (isRecording || showCameraAdjust) && showCameraInRecord && cameraStream}
            <div
                class="camera-overlay"
                class:full={cameraFillFrame}
                class:dragging={draggingCameraOverlay}
                style={cameraOverlayStyle}
                role="button"
                aria-label={$t("videorecord.camera.drag_overlay")}
                tabindex="-1"
                on:pointerdown={startDragCameraOverlay}
            >
                <canvas bind:this={cameraPreviewCanvasEl}></canvas>
            </div>
        {/if}

        {#if showCursorHighlight && cursorInside && isRecording}
            <div
                class="cursor-highlight"
                style={`left:${cursorX}px; top:${cursorY}px; width:${cursorHighlightSize}px; height:${cursorHighlightSize}px; background:${cursorHighlightColor};`}
            ></div>
        {/if}

        <div
            class="floating-controls"
            style={`transform:translate(${floatingControlsX}px, ${floatingControlsY}px);`}
        >
            <div
                class="fc-drag-handle"
                on:pointerdown={startDragFloatingControls}
                title={$t("videorecord.controls.drag_controls")}
            >
                ⋮⋮
            </div>
            <button
                class="floating-btn floating-settings-btn"
                title={$t("videorecord.controls.open_settings")}
                aria-label={$t("videorecord.controls.open_settings")}
                on:click={() => (showSettings = true)}
                >⚙</button
            >
            {#if showCameraInRecord && cameraFillFrame}
                <div class="camera-adjust" bind:this={cameraAdjustEl}>
                    <button
                        class="floating-btn"
                        class:active={showCameraAdjust}
                        title={$t("videorecord.camera.adjust")}
                        aria-label={$t("videorecord.camera.adjust")}
                        aria-expanded={showCameraAdjust}
                        on:click={() => void openCameraAdjust()}
                        >🎥</button
                    >
                    {#if showCameraAdjust}
                        <div class="camera-adjust-panel">
                            <div class="camera-adjust-head">
                                <span>{$t("videorecord.camera.zoom_title")}</span>
                                <span class="camera-adjust-value"
                                    >{cameraFillZoom.toFixed(1)}x</span
                                >
                            </div>
                            <input
                                type="range"
                                min={cameraFillZoomMin}
                                max={cameraFillZoomMax}
                                step={cameraFillZoomStep}
                                bind:value={cameraFillZoom}
                                aria-label={$t("videorecord.camera.zoom_title")}
                            />
                            <div class="camera-adjust-ends">
                                <span>{$t("videorecord.camera.zoom_wider")}</span>
                                <button
                                    type="button"
                                    class="camera-adjust-reset"
                                    disabled={cameraFillZoom === 1}
                                    on:click={() => (cameraFillZoom = 1)}
                                    >{$t("videorecord.camera.zoom_reset")}</button
                                >
                                <span>{$t("videorecord.camera.zoom_closer")}</span>
                            </div>
                        </div>
                    {/if}
                </div>
            {/if}
            <button
                class="floating-btn floating-teleprompter-btn"
                class:active={showTeleprompter}
                title={$t("videorecord.controls.toggle_teleprompter")}
                aria-label={$t("videorecord.controls.toggle_teleprompter")}
                on:click={toggleTeleprompterPanel}
                >📝</button
            >
            {#if !isRecording}
                {@const recordBusy =
                    isRecordingEligibilityChecking ||
                    isRecordingStarting ||
                    isRecordingStopping ||
                    recordCountdownLeft > 0}
                <div class="record-split" bind:this={recordModeMenuEl}>
                    <button
                        class="floating-record record-split-main"
                        on:click={() => {
                            showRecordModeMenu = false;
                            void triggerRecordStart();
                        }}
                        disabled={recordBusy}
                        >{isRecordingEligibilityChecking || isRecordingStarting
                            ? $t("videorecord.controls.starting")
                            : recordCountdownLeft > 0
                              ? $t("videorecord.controls.countdown", {
                                    value: String(recordCountdownLeft),
                                })
                              : $t("videorecord.controls.record")}</button
                    >
                    <button
                        class="floating-record record-split-toggle"
                        title={$t("videorecord.controls.record_modes")}
                        aria-label={$t("videorecord.controls.record_modes")}
                        aria-haspopup="menu"
                        aria-expanded={showRecordModeMenu}
                        disabled={recordBusy}
                        on:click={() => (showRecordModeMenu = !showRecordModeMenu)}
                        >▾</button
                    >
                    {#if showRecordModeMenu && !recordBusy}
                        <div class="record-mode-menu" role="menu">
                            {#each recordModePresets as preset}
                                <div class="record-mode-group">
                                    <div class="record-mode-group-title">
                                        <span aria-hidden="true"
                                            >{preset.screen === "phone"
                                                ? "📱"
                                                : "🖥"}</span
                                        >
                                        {$t(preset.labelKey)}
                                    </div>
                                    {#each [true, false] as fill}
                                        <button
                                            type="button"
                                            role="menuitemradio"
                                            class="record-mode-item"
                                            class:active={isRecordModeActive(
                                                preset.ratio,
                                                fill,
                                                aspectRatio,
                                                cameraFillFrame,
                                                showCameraInRecord,
                                            )}
                                            aria-checked={isRecordModeActive(
                                                preset.ratio,
                                                fill,
                                                aspectRatio,
                                                cameraFillFrame,
                                                showCameraInRecord,
                                            )}
                                            on:click={() =>
                                                void startRecordWithMode(
                                                    preset.ratio,
                                                    fill,
                                                )}
                                        >
                                            <span
                                                class="record-mode-thumb"
                                                class:phone={preset.screen ===
                                                    "phone"}
                                                class:fill
                                                aria-hidden="true"
                                                ><span></span></span
                                            >
                                            <span class="record-mode-label"
                                                >{fill
                                                    ? $t(
                                                          "videorecord.controls.camera_fill",
                                                      )
                                                    : $t(
                                                          "videorecord.controls.camera_overlay",
                                                      )}</span
                                            >
                                        </button>
                                    {/each}
                                </div>
                            {/each}
                        </div>
                    {/if}
                </div>
            {:else}
                <button
                    class="floating-pause"
                    on:click={togglePauseRecord}
                    disabled={isRecordingStopping}
                    >{isRecordPaused
                        ? $t("videorecord.controls.resume")
                        : $t("videorecord.controls.pause")}</button
                >
                <button
                    class="floating-stop"
                    on:click={() => stopRecord()}
                    disabled={isRecordingStopping}
                    >{isRecordingStopping
                        ? $t("videorecord.controls.stopping")
                        : $t("videorecord.controls.stop_with_duration", {
                                value: formatDuration(recordDuration),
                            })}</button
                >
            {/if}
        </div>

        {#if recordCountdownLeft > 0}
            <div class="countdown-overlay">
                <span class="countdown-number">{recordCountdownLeft}</span>
            </div>
        {/if}


        <div
            bind:this={slidesPanelEl}
            class="slides-panel"
            style={`--slides-panel-dx:${slidesPanelOffsetX}px; --slides-panel-dy:${slidesPanelOffsetY}px;`}
        >
            <div class="slides-title-row">
                <button
                    type="button"
                    class="slides-drag-handle"
                    title={$t("videorecord.controls.drag_controls")}
                    aria-label={$t("videorecord.controls.drag_controls")}
                    on:pointerdown={startDragSlidesPanel}
                >
                    ::
                </button>
                <div class="slides-title">{$t("videorecord.slides.title")}</div>
            </div>

            <div class="slides-actions">
                <button
                    class="slide-icon"
                    title={$t("videorecord.slides.move_up")}
                    on:click={() => moveSlide(-1)}>^</button
                >
                <button
                    class="slide-icon"
                    title={$t("videorecord.slides.move_down")}
                    on:click={() => moveSlide(1)}>v</button
                >
                <button
                    class="slide-icon"
                    title={$t("videorecord.slides.duplicate")}
                    on:click={duplicateSlide}>D</button
                >
                <button
                    class="slide-icon"
                    title={$t("videorecord.slides.delete")}
                    on:click={deleteSlide}
                    >x</button
                >
            </div>

            <div class="slides-list">
                {#each slides as _thumb, i}
                    <button
                        class="slide-item"
                        class:active={i === activeSlide}
                        class:record-target={i === activeSlide &&
                            (isRecording ||
                                isRecordingStarting ||
                                recordCountdownLeft > 0)}
                        class:dragging={draggingSlideIndex === i}
                        draggable="true"
                        on:dragstart={() => onSlideDragStart(i)}
                        on:dragover|preventDefault
                        on:drop={() => onSlideDrop(i)}
                        on:dragend={() => (draggingSlideIndex = null)}
                        on:click={() => {
                            saveCurrentSlide();
                            loadSlide(i);
                        }}
                    >
                        <span class="slide-number">{i + 1}</span>
                    </button>
                {/each}
            </div>

            <button
                class="slide-add"
                title={$t("videorecord.slides.add")}
                aria-label={$t("videorecord.slides.add")}
                on:click={addSlide}
                on:dragover|preventDefault
                on:drop={() => onSlideDrop(slides.length - 1)}>+</button>
        </div>

        {#if showTeleprompter}
            <div
                bind:this={teleprompterPanelEl}
                class="teleprompter-panel"
                class:recording-active={isRecording ||
                    isRecordingStarting ||
                    isRecordingStopping ||
                    recordCountdownLeft > 0}
                style:opacity={teleprompterOpacity / 100}
                style:transform={`translate(${teleprompterOffsetX}px, ${teleprompterOffsetY}px)`}
            >
                <div
                    class="teleprompter-header"
                    title={$t("videorecord.teleprompter.drag_title")}
                    aria-label={$t("videorecord.teleprompter.drag_title")}
                    on:pointerdown={startDragTeleprompter}
                >
                    <div class="teleprompter-header-title">
                        <span class="teleprompter-title-icon" aria-hidden="true"
                            ></span>
                        <span class="teleprompter-title-text"
                            >{$t("videorecord.teleprompter.title")}</span
                        >
                    </div>
                    <button
                        type="button"
                        class="teleprompter-close-btn"
                        title={$t("videorecord.settings.close")}
                        aria-label={$t("videorecord.settings.close")}
                        on:pointerdown|stopPropagation
                        on:click={toggleTeleprompterPanel}
                    >
                        ×
                    </button>
                </div>

                <div
                    class="teleprompter-controls-card"
                    class:expanded={teleprompterControlsExpanded}
                >
                    <div class="teleprompter-controls-head">
                        <button
                            class="teleprompter-play-btn"
                            type="button"
                            on:click={toggleTeleprompterPlayback}
                            title={isTeleprompterRunning
                                ? $t("videorecord.teleprompter.pause")
                                : $t("videorecord.teleprompter.play")}
                            aria-label={isTeleprompterRunning
                                ? $t("videorecord.teleprompter.pause")
                                : $t("videorecord.teleprompter.play")}
                        >
                            {#if isTeleprompterRunning}
                                &#9208;
                            {:else}
                                &#9654;
                            {/if}
                        </button>
                        <button
                            type="button"
                            class="teleprompter-controls-toggle"
                            on:click={toggleTeleprompterControlsDrawer}
                            aria-expanded={teleprompterControlsExpanded}
                            title={$t("videorecord.settings.title")}
                            aria-label={$t("videorecord.settings.title")}
                        >
                            <span>{$t("videorecord.settings.title")}</span>
                            <span class="teleprompter-controls-chevron" aria-hidden="true"
                                >{teleprompterControlsExpanded ? "^" : "v"}</span
                            >
                        </button>
                    </div>

                    {#if teleprompterControlsExpanded}
                        <div class="teleprompter-slider-stack">
                            <label class="teleprompter-slider-row">
                                <span>{$t("videorecord.teleprompter.speed")}</span>
                                <input
                                    type="range"
                                    min={teleprompterSpeedMin}
                                    max={teleprompterSpeedMax}
                                    step={teleprompterSpeedStep}
                                    bind:value={teleprompterSpeed}
                                />
                            </label>

                            <label class="teleprompter-slider-row">
                                <span>{$t("videorecord.teleprompter.opacity")}</span>
                                <input
                                    type="range"
                                    min="20"
                                    max="100"
                                    step="2"
                                    bind:value={teleprompterOpacity}
                                />
                            </label>

                            <label class="teleprompter-slider-row">
                                <span>{$t("videorecord.teleprompter.font_size")}</span>
                                <input
                                    type="range"
                                    min="14"
                                    max="52"
                                    step="1"
                                    bind:value={teleprompterFontSize}
                                />
                            </label>
                        </div>
                    {/if}
                </div>

                <textarea
                    class="teleprompter-editor"
                    bind:this={teleprompterTextEl}
                    bind:value={teleprompterText}
                    style={`font-size:${teleprompterFontSize}px`}
                    placeholder={teleprompterInputPlaceholder}
                    on:input={() => {
                        stopTeleprompter();
                    }}
                    on:scroll={() => {
                        if (isTeleprompterRunning) return;
                        syncTeleprompterScrollFromElement();
                    }}
                    on:wheel={onTeleprompterWheel}
                />
            </div>
        {/if}

    </div>

    {#if exportNotice}
        <div class={`export-notice ${exportNoticeLevel}`}>{exportNotice}</div>
    {/if}

    {#if showShortcutsHelp}
        <div class="shortcut-panel">
            <div>
                <strong>{$t("videorecord.shortcuts.whiteboard_title")}:</strong>
                {$t("videorecord.shortcuts.whiteboard_body")}
            </div>
            <div>
                <strong>{$t("videorecord.shortcuts.recording_title")}:</strong>
                {$t("videorecord.shortcuts.recording_body")}
            </div>
        </div>
    {/if}
    {/if}
</div>

{#if canUseVideoRecord && showSettings}
    <button
        class="modal-backdrop"
        aria-label={$t("videorecord.settings.close")}
        on:click={() => (showSettings = false)}
    ></button>

    <div
        class="settings-modal"
        role="dialog"
        aria-label={$t("videorecord.settings.dialog")}
    >
        <div class="settings-header">
            <h3>{$t("videorecord.settings.title")}</h3>
            <button on:click={() => (showSettings = false)}>✕</button>
        </div>

        <section>
            <div class="section-title">{$t("videorecord.settings.aspect.title")}</div>
            <div class="ratio-grid">
                {#each aspectOptions as item}
                    <button
                        class:active={aspectRatio === item.key}
                        on:click={() => setAspectRatio(item.key)}
                    >
                        <strong>{item.key}</strong>
                        <small>{$t(item.labelKey)}</small>
                    </button>
                {/each}
            </div>
        </section>

        <section>
            <div class="section-title">
                {$t("videorecord.settings.background.title")}
            </div>
            <div class="bg-actions">
                <button on:click={randomBackground}>
                    {$t("videorecord.settings.background.random")}
                </button>
                <button on:click={applyLightCanvasPreset}>
                    {$t("videorecord.settings.background.light_preset")}
                </button>
            </div>
            <div class="bg-grid">
                {#each bgColors as color}
                    <button
                        class="bg-swatch"
                        class:selected={backgroundColor === color}
                        style={`background:${color}`}
                        on:click={() => {
                            backgroundColor = color;
                            clearCanvas();
                        }}
                        aria-label={$t("videorecord.settings.background.swatch", {
                            value: color,
                        })}
                    ></button>
                {/each}
            </div>
        </section>

        <section>
            <div class="section-title">
                {$t("videorecord.settings.canvas.title")}
            </div>
            <label class="slider-row">
                <span>{$t("videorecord.settings.canvas.corner_radius")}</span>
                <input
                    type="range"
                    min="0"
                    max="64"
                    step="2"
                    bind:value={canvasCornerRadius}
                />
                <span>{canvasCornerRadius}px</span>
            </label>
            <label class="slider-row">
                <span>{$t("videorecord.settings.canvas.inner_padding")}</span>
                <input
                    type="range"
                    min="0"
                    max="120"
                    step="2"
                    bind:value={canvasInnerPadding}
                />
                <span>{canvasInnerPadding}px</span>
            </label>
        </section>

        <section>
            <div class="section-title">
                {$t("videorecord.settings.export.title")}
            </div>
            <div class="export-format-row">
                <button
                    class:active={exportFormat === "webm"}
                    on:click={() => (exportFormat = "webm")}
                    >{$t("videorecord.settings.export.webm")}</button
                >
                <button
                    class:active={exportFormat === "mp4"}
                    on:click={() => (exportFormat = "mp4")}
                    >{$t("videorecord.settings.export.mp4")}</button
                >
            </div>
            <div class="subnote">
                {$t("videorecord.settings.export.note")}
            </div>
        </section>

        <section>
            <div class="section-title">
                {$t("videorecord.settings.countdown.title")}
            </div>
            <label class="switch-row">
                <input type="checkbox" bind:checked={enableRecordCountdown} />
                <span>{$t("videorecord.settings.countdown.enable")}</span>
            </label>
            <label class="slider-row">
                <span>{$t("videorecord.settings.countdown.seconds")}</span>
                <input
                    type="range"
                    min="1"
                    max="8"
                    step="1"
                    bind:value={recordCountdownSeconds}
                    disabled={!enableRecordCountdown}
                />
                <span>{recordCountdownSeconds}s</span>
            </label>
        </section>

        <section>
            <div class="section-title">{$t("videorecord.settings.camera.title")}</div>
            <label class="switch-row">
                <input type="checkbox" bind:checked={showCameraInRecord} />
                <span>{$t("videorecord.settings.camera.show")}</span>
            </label>
            <label class="switch-row">
                <input
                    type="checkbox"
                    bind:checked={cameraFillFrame}
                    disabled={!showCameraInRecord}
                />
                <span>{$t("videorecord.settings.camera.fill_frame")}</span>
            </label>
            {#if showCameraInRecord && shouldEnablePortraitFillZoom()}
                <label class="slider-row">
                    <span>{$t("videorecord.camera.zoom_title")}</span>
                    <input
                        type="range"
                        min={cameraFillZoomMin}
                        max={cameraFillZoomMax}
                        step={cameraFillZoomStep}
                        bind:value={cameraFillZoom}
                    />
                    <span>{cameraFillZoom.toFixed(1)}x</span>
                </label>
            {/if}
            <div class="camera-settings">
                <label class="slider-row">
                    <span>{$t("videorecord.settings.camera.size")}</span>
                    <input
                        type="range"
                        min="100"
                        max="320"
                        step="4"
                        bind:value={cameraSize}
                        disabled={!showCameraInRecord || cameraFillFrame}
                    />
                    <span>{cameraSize}px</span>
                </label>
                <label class="slider-row">
                    <span>{$t("videorecord.settings.camera.radius")}</span>
                    <input
                        type="range"
                        min="0"
                        max="80"
                        step="2"
                        bind:value={cameraRadius}
                        disabled={!showCameraInRecord || cameraFillFrame}
                    />
                    <span>{cameraRadius}px</span>
                </label>
                <label class="slider-row">
                    <span>{$t("videorecord.settings.camera.margin")}</span>
                    <input
                        type="range"
                        min="0"
                        max="120"
                        step="2"
                        bind:value={cameraMargin}
                        disabled={!showCameraInRecord || cameraFillFrame}
                    />
                    <span>{cameraMargin}px</span>
                </label>

                <label class="switch-row">
                    <input
                        type="checkbox"
                        bind:checked={cameraMirror}
                        disabled={!showCameraInRecord}
                    />
                    <span>{$t("videorecord.settings.camera.mirror")}</span>
                </label>

                <div class="camera-corner-grid">
                    <button
                        class:active={cameraCorner === "tl"}
                        on:click={() => (cameraCorner = "tl")}
                        disabled={!showCameraInRecord || cameraFillFrame}
                        >{$t("videorecord.settings.camera.corner_tl")}</button
                    >
                    <button
                        class:active={cameraCorner === "tr"}
                        on:click={() => (cameraCorner = "tr")}
                        disabled={!showCameraInRecord || cameraFillFrame}
                        >{$t("videorecord.settings.camera.corner_tr")}</button
                    >
                    <button
                        class:active={cameraCorner === "bl"}
                        on:click={() => (cameraCorner = "bl")}
                        disabled={!showCameraInRecord || cameraFillFrame}
                        >{$t("videorecord.settings.camera.corner_bl")}</button
                    >
                    <button
                        class:active={cameraCorner === "br"}
                        on:click={() => (cameraCorner = "br")}
                        disabled={!showCameraInRecord || cameraFillFrame}
                        >{$t("videorecord.settings.camera.corner_br")}</button
                    >
                </div>

                <label class="slider-row">
                    <span>{$t("videorecord.settings.camera.offset_x")}</span>
                    <input
                        type="range"
                        min="-320"
                        max="320"
                        step="2"
                        bind:value={cameraOffsetX}
                        disabled={!showCameraInRecord || cameraFillFrame}
                    />
                    <span>{cameraOffsetX}px</span>
                </label>
                <label class="slider-row">
                    <span>{$t("videorecord.settings.camera.offset_y")}</span>
                    <input
                        type="range"
                        min="-320"
                        max="320"
                        step="2"
                        bind:value={cameraOffsetY}
                        disabled={!showCameraInRecord || cameraFillFrame}
                    />
                    <span>{cameraOffsetY}px</span>
                </label>
                <div class="camera-reset-row">
                    <button
                        on:click={() => {
                            cameraOffsetX = 0;
                            cameraOffsetY = 0;
                        }}
                        disabled={!showCameraInRecord || cameraFillFrame}
                        >{$t("videorecord.settings.camera.reset_offset")}</button
                    >
                </div>
            </div>
        </section>

        <section>
            <div class="section-title">{$t("videorecord.settings.mic.title")}</div>
            <label class="switch-row">
                <input type="checkbox" bind:checked={includeMicAudio} />
                <span>{$t("videorecord.settings.mic.include_audio")}</span>
            </label>
            <div class="mic-row">
                <select
                    bind:value={selectedMicDeviceId}
                    disabled={!includeMicAudio}
                >
                    {#if micDevices.length === 0}
                        <option value="">
                            {$t("videorecord.settings.mic.device_none")}
                        </option>
                    {/if}
                    {#each micDevices as dev}
                        <option value={dev.deviceId}
                            >{dev.label ||
                                $t("videorecord.settings.mic.device_fallback", {
                                    value: dev.deviceId.slice(0, 6),
                                })}</option
                        >
                    {/each}
                </select>
                <button on:click={() => void refreshMicDevices()}>
                    {$t("videorecord.settings.mic.refresh")}
                </button>
                <button on:click={runMicLevelTest}
                    >{micTestRunning
                        ? $t("videorecord.settings.mic.testing")
                        : $t("videorecord.settings.mic.test")}</button
                >
            </div>
            <div class="mic-level-wrap">
                <div class="mic-level-bar">
                    <div
                        class="mic-level-fill"
                        style={`width:${Math.round(micLevel * 100)}%`}
                    ></div>
                </div>
                <span>{Math.round(micLevel * 100)}%</span>
            </div>
            <label class="switch-row">
                <input
                    type="checkbox"
                    bind:checked={enableMicHumReduction}
                    disabled={!includeMicAudio}
                />
                <span>{$t("videorecord.settings.mic.hum_reduction")}</span>
            </label>
            <div class="mic-row">
                <span class="subnote">
                    {$t("videorecord.settings.mic.mains_frequency")}
                </span>
                <button
                    class:active={micMainsFrequency === 50}
                    on:click={() => (micMainsFrequency = 50)}
                    disabled={!includeMicAudio || !enableMicHumReduction}
                >
                    50Hz
                </button>
                <button
                    class:active={micMainsFrequency === 60}
                    on:click={() => (micMainsFrequency = 60)}
                    disabled={!includeMicAudio || !enableMicHumReduction}
                >
                    60Hz
                </button>
            </div>
            <div class="subnote">
                {$t("videorecord.settings.mic.hum_hint")}
            </div>
        </section>

        <section>
            <div class="section-title">
                {$t("videorecord.settings.cursor.title")}
            </div>
            <label class="switch-row">
                <input type="checkbox" bind:checked={showCursorHighlight} />
                <span>{$t("videorecord.settings.cursor.enable")}</span>
            </label>
            <div class="cursor-settings">
                <input
                    type="color"
                    bind:value={cursorHighlightColor}
                    disabled={!showCursorHighlight}
                />
                <label class="slider-row">
                    <input
                        type="range"
                        min="8"
                        max="60"
                        step="2"
                        bind:value={cursorHighlightSize}
                        disabled={!showCursorHighlight}
                    />
                    <span>{cursorHighlightSize}px</span>
                </label>
            </div>
        </section>
    </div>
{/if}

<style>
    .page {
        --text: #111111;
        --subtext: #555555;
        --accent: #111111;
        --button: #f3f3f3;
        --sidebar-bg: #ffffff;

        display: flex;
        flex-direction: column;
        gap: 0;
        align-items: stretch;
        width: 100%;
        max-width: none;
        margin: 0;
        padding: 0;
        box-sizing: border-box;
        background: transparent;
        color: #111111;
        border-radius: 0;
        min-height: 100vh;
    }

    .environment-message {
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 24px;
        background:
            linear-gradient(135deg, rgba(247, 247, 247, 0.96), rgba(255, 255, 255, 0.98)),
            #ffffff;
    }

    .environment-message-inner {
        width: min(100%, 520px);
        border: 1px solid #e5e5e5;
        border-radius: 8px;
        padding: 28px;
        background: #ffffff;
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.08);
    }

    .environment-eyebrow {
        margin: 0 0 10px;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0;
        text-transform: uppercase;
        color: #6b7280;
    }

    .environment-message h1 {
        margin: 0 0 12px;
        font-size: 28px;
        line-height: 1.15;
        color: #111111;
    }

    .environment-message p {
        margin: 0;
        color: #4b5563;
        font-size: 16px;
        line-height: 1.6;
    }

    .toolbar {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        background: #f6f6f6;
        border-radius: 12px;
        padding: 10px;
        border: 1px solid #ebebeb;
    }

    .left {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
    }

    .tool-btn {
        min-width: 36px;
        width: 36px;
        height: 36px;
        padding: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
        line-height: 1;
    }

    .bridge-pill {
        display: inline-flex;
        align-items: center;
        height: 32px;
        padding: 0 10px;
        border-radius: 999px;
        background: #eef2ff;
        color: #3730a3;
        border: 1px solid #c7d2fe;
        font-size: 12px;
    }

    .text-size {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
    }

    button {
        border: 1px solid #e5e5e5;
        border-radius: 10px;
        padding: 8px 12px;
        background: #ffffff;
        color: #111111;
        cursor: pointer;
    }

    button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    button.active {
        background: #111111;
        color: #ffffff;
        border-color: #111111;
    }

    .board-wrap {
        position: relative;
        flex: 1 1 auto;
        width: 100%;
        min-height: 100vh;
        height: 100vh;
        max-height: 100vh;
        border-radius: 14px;
        overflow: hidden;
        border: none;
        box-shadow: none;
        background: transparent;
    }

    .board-wrap.recording-slide-focus {
        border: none;
        box-shadow: none;
    }

    .board {
        width: 100%;
        height: 100%;
        touch-action: none;
        display: block;
        cursor: crosshair;
        border-radius: inherit;
        background: transparent;
    }

    .excalidraw-host {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 1;
        border-radius: inherit;
        overflow: hidden;
        background: transparent;
        --vr-main-menu-left: 112px;
        --vr-main-menu-top: 92px;
        --vr-main-menu-gap: 8px;
        --vr-main-menu-btn-size: 36px;
    }

    .excalidraw-host :global(.excalidraw),
    .excalidraw-host :global(.excalidraw .App),
    .excalidraw-host :global(.excalidraw .App-main),
    .excalidraw-host :global(.excalidraw .layer-ui__wrapper) {
        background: transparent !important;
    }

    .excalidraw-host :global(.excalidraw .App) {
        border-radius: 0 !important;
        box-shadow: none !important;
    }

    .excalidraw-host :global(.App-toolbar),
    .excalidraw-host :global(.Stack.App-toolbar) {
        display: flex !important;
        opacity: 1 !important;
        visibility: visible !important;
        pointer-events: auto !important;
    }

    /* Keep the main menu trigger outside the slide canvas (left gutter). */
    .excalidraw-host :global(.main-menu-trigger) {
        position: fixed !important;
        left: var(--vr-main-menu-left) !important;
        top: var(--vr-main-menu-top) !important;
        z-index: 24 !important;
    }

    /* Keep main menu panel anchored under the trigger, outside slide area. */
    .excalidraw-host :global(.main-menu-trigger + .dropdown-menu) {
        position: fixed !important;
        left: var(--vr-main-menu-left) !important;
        top: calc(
            var(--vr-main-menu-top) + var(--vr-main-menu-btn-size) +
                var(--vr-main-menu-gap)
        ) !important;
        margin-top: 0 !important;
        z-index: 23 !important;
    }

    .slide-focus-overlay {
        position: absolute;
        border: 2px solid #16a34a;
        border-radius: 8px;
        box-shadow: 0 0 0 1px rgba(22, 163, 74, 0.2);
        pointer-events: none;
        z-index: 3;
    }

    .slide-focus-overlay.recording {
        border-color: #dc2626;
        box-shadow: 0 0 0 1px rgba(220, 38, 38, 0.24);
    }

    .snap-guide-v {
        position: fixed;
        top: 0;
        width: 1px;
        height: 100vh;
        background: rgba(110, 168, 255, 0.85);
        z-index: 7;
        pointer-events: none;
    }

    .snap-guide-h {
        position: fixed;
        left: 0;
        width: 100vw;
        height: 1px;
        background: rgba(110, 168, 255, 0.85);
        z-index: 7;
        pointer-events: none;
    }

    .marquee-box {
        position: fixed;
        border: 1px dashed rgba(110, 168, 255, 0.95);
        background: rgba(110, 168, 255, 0.18);
        z-index: 8;
        pointer-events: none;
    }

    .canvas-text-input {
        position: absolute;
        min-width: 180px;
        min-height: 48px;
        max-width: 60%;
        border: 1px dashed #9ca3af;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.92);
        padding: 8px 10px;
        line-height: 1.35;
        font-weight: 700;
        outline: none;
        z-index: 6;
        resize: both;
    }

    .teleprompter-panel {
        position: fixed;
        top: 64px;
        right: 12px;
        width: min(44%, 520px);
        min-width: 320px;
        min-height: 280px;
        max-width: calc(100vw - 24px);
        max-height: min(78vh, 720px);
        display: flex;
        flex-direction: column;
        gap: 10px;
        overflow: hidden;
        resize: both;
        background: #f8f8f6;
        border: 1px solid #e2e2df;
        border-radius: 18px;
        padding: 10px;
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.16);
        color: #202020;
        z-index: 6;
    }

    .teleprompter-panel.recording-active {
        z-index: 980;
    }

    .teleprompter-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        min-height: 30px;
        padding: 4px 2px;
        user-select: none;
        cursor: grab;
    }

    .teleprompter-header:active {
        cursor: grabbing;
    }

    .teleprompter-header-title {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
    }

    .teleprompter-title-icon {
        width: 16px;
        height: 18px;
        flex: 0 0 auto;
        border: 1px solid #9ca3af;
        border-radius: 3px;
        background: linear-gradient(180deg, #ffffff 0%, #f3f4f6 100%);
        position: relative;
    }

    .teleprompter-title-icon::before {
        content: "";
        position: absolute;
        top: 4px;
        left: 3px;
        width: 8px;
        height: 2px;
        background: #9ca3af;
        box-shadow:
            0 4px 0 #9ca3af,
            0 8px 0 #9ca3af;
    }

    .teleprompter-title-text {
        font-size: 15px;
        font-weight: 700;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .teleprompter-close-btn {
        width: 30px;
        height: 30px;
        border: 0;
        background: transparent;
        color: #7c7c7c;
        font-size: 20px;
        line-height: 1;
        border-radius: 8px;
        cursor: pointer;
    }

    .teleprompter-close-btn:hover {
        background: rgba(0, 0, 0, 0.06);
        color: #111111;
    }

    .teleprompter-controls-card {
        display: flex;
        flex-direction: column;
        gap: 8px;
        background: #ededeb;
        border-radius: 12px;
        padding: 8px 10px;
    }

    .teleprompter-controls-card.expanded {
        padding: 10px 12px;
    }

    .teleprompter-controls-head {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .teleprompter-controls-toggle {
        flex: 1;
        min-width: 0;
        height: 34px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 0 12px;
        border: 1px solid #d4d4d2;
        border-radius: 10px;
        background: #f6f6f4;
        color: #4a4a4a;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
    }

    .teleprompter-controls-toggle:hover {
        background: #efefed;
    }

    .teleprompter-controls-chevron {
        color: #666;
        font-size: 12px;
    }

    .teleprompter-play-btn {
        width: 38px;
        min-width: 38px;
        height: 38px;
        padding: 0;
        border-radius: 999px;
        background: #dedfdd;
        border: 0;
        color: #4b4b4b;
        font-size: 14px;
        line-height: 1;
        cursor: pointer;
    }

    .teleprompter-play-btn:hover {
        background: #d2d3d1;
    }

    .teleprompter-slider-stack {
        display: flex;
        flex-direction: column;
        gap: 6px;
        width: 100%;
        padding-top: 2px;
    }

    .teleprompter-slider-row {
        display: grid;
        grid-template-columns: 52px 1fr;
        align-items: center;
        gap: 8px;
        margin: 0;
    }

    .teleprompter-slider-row span {
        font-size: 12px;
        color: #7d7d7d;
        white-space: nowrap;
    }

    .teleprompter-slider-row input {
        width: 100%;
    }

    .teleprompter-editor {
        width: 100%;
        flex: 1;
        min-height: 260px;
        border-radius: 14px;
        border: 1px solid #e4e4e0;
        background: #ffffff;
        color: #242424;
        padding: 14px 16px;
        resize: none;
        line-height: 1.7;
        font-weight: 600;
        box-sizing: border-box;
        outline: none;
    }

    .teleprompter-editor::placeholder {
        color: #6b7280;
        font-weight: 500;
    }

    .hidden-file-input {
        display: none;
    }

    .more-tools-wrap {
        position: relative;
    }

    .more-tools-dropdown {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        z-index: 20;
        background: #fff;
        border: 1px solid #e5e7eb;
        border-radius: 10px;
        padding: 8px;
        min-width: 170px;
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .more-tools-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
    }

    .laser-settings {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        font-size: 12px;
    }

    .laser-dot {
        position: absolute;
        transform: translate(-50%, -50%);
        border-radius: 999px;
        opacity: 0.45;
        pointer-events: none;
        z-index: 6;
    }

    .frame-item {
        position: fixed;
        border: 2px dashed rgba(17, 17, 17, 0.45);
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.88);
        z-index: 5;
        min-width: 40px;
        min-height: 30px;
    }

    .frame-item.draft {
        pointer-events: none;
        border-color: rgba(17, 17, 17, 0.28);
    }

    .frame-item.selected {
        border-color: #6ea8ff;
        box-shadow: 0 0 0 2px rgba(110, 168, 255, 0.35);
    }

    .frame-item.locked {
        border-style: solid;
        border-color: rgba(255, 200, 100, 0.9);
    }

    .frame-head {
        height: 24px;
        background: rgba(243, 244, 246, 0.96);
        color: #111111;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 0 6px;
        font-size: 11px;
        cursor: move;
    }

    .frame-actions {
        display: flex;
        gap: 3px;
    }

    .frame-resize {
        position: absolute;
        right: 2px;
        bottom: 2px;
        width: 12px;
        height: 12px;
        border-radius: 3px;
        background: rgba(17, 17, 17, 0.22);
        cursor: nwse-resize;
    }

    .web-embed {
        position: fixed;
        background: #fff;
        border: 1px solid rgba(17, 17, 17, 0.16);
        border-radius: 10px;
        overflow: hidden;
        z-index: 5;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
    }

    .web-embed-head {
        height: 30px;
        background: #f2f2f2;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 8px;
        cursor: move;
        font-size: 12px;
        color: #333;
    }

    .web-embed-actions {
        display: flex;
        gap: 4px;
        align-items: center;
    }

    .web-embed-resize {
        position: absolute;
        right: 2px;
        bottom: 2px;
        width: 14px;
        height: 14px;
        border-radius: 3px;
        background: rgba(17, 17, 17, 0.2);
        cursor: nwse-resize;
    }

    .web-embed.selected {
        box-shadow:
            0 0 0 2px rgba(110, 168, 255, 0.45),
            0 8px 28px rgba(0, 0, 0, 0.2);
    }

    .web-embed.locked {
        outline: 2px solid rgba(255, 200, 100, 0.85);
        outline-offset: 0;
    }

    .status-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 14px;
        align-items: center;
        justify-content: center;
        background: var(--button);
        border-radius: 10px;
        padding: 8px 10px;
        font-size: 12px;
        color: var(--subtext);
    }

    .tool-chip {
        min-width: 24px;
        height: 24px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 8px;
        background: #fff;
        border: 1px solid #e5e7eb;
        color: #111;
        font-size: 14px;
        line-height: 1;
        padding: 0 4px;
    }

    .shortcut-panel {
        margin-top: 6px;
        background: var(--button);
        border-radius: 10px;
        padding: 10px;
        font-size: 12px;
        color: var(--subtext);
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .export-notice {
        margin-top: 6px;
        border-radius: 8px;
        padding: 8px 10px;
        font-size: 12px;
        text-align: center;
    }

    .export-notice.info {
        background: rgba(90, 180, 120, 0.15);
        color: #2f7a44;
    }

    .export-notice.warn {
        background: rgba(255, 193, 7, 0.15);
        color: #9c6a00;
    }

    .export-notice.error {
        background: rgba(220, 53, 69, 0.15);
        color: #a1122a;
    }

    .hint {
        font-size: 13px;
        opacity: 0.9;
        color: #4b5563;
        text-align: center;
    }

    .modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(17, 24, 39, 0.18);
        border: 0;
        z-index: 1000;
        border-radius: 0;
    }

    .settings-modal {
        position: fixed;
        z-index: 1001;
        inset: 7vh auto auto 50%;
        transform: translateX(-50%);
        width: min(900px, calc(100vw - 28px));
        max-height: 84vh;
        overflow: auto;
        background: #f7f7f7;
        color: #1f1f1f;
        border-radius: 20px;
        padding: 16px;
        box-sizing: border-box;
        border: 1px solid rgba(17, 17, 17, 0.08);
    }

    .settings-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
    }

    .settings-header h3 {
        margin: 0;
        font-size: 26px;
    }

    .settings-header button {
        background: #ececec;
        color: #333;
    }

    section {
        margin-top: 16px;
        padding-top: 8px;
        border-top: 1px solid #ddd;
    }

    .section-title {
        font-size: 14px;
        color: #666;
        margin-bottom: 10px;
    }

    .ratio-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
    }

    .ratio-grid button {
        background: #fff;
        color: #222;
        border: 1px solid #ddd;
        min-height: 64px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 2px;
    }

    .ratio-grid button.active {
        background: #111111;
        color: #fff;
        border-color: #111111;
    }

    .ratio-grid strong {
        font-size: 24px;
        line-height: 1;
    }

    .ratio-grid small {
        font-size: 12px;
        opacity: 0.8;
    }

    .bg-actions {
        margin-bottom: 10px;
    }

    .bg-grid {
        display: grid;
        grid-template-columns: repeat(8, 1fr);
        gap: 8px;
    }

    .bg-swatch {
        border: 2px solid transparent;
        height: 44px;
        border-radius: 10px;
        padding: 0;
    }

    .bg-swatch.selected {
        border-color: #111;
    }

    .slider-row {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .slider-row input {
        flex: 1;
    }

    .settings-preview-wrap {
        display: flex;
        justify-content: center;
        padding: 8px 0 2px;
    }

    .settings-preview {
        position: relative;
        width: min(360px, 100%);
        border: 1px solid rgba(17, 17, 17, 0.16);
        box-sizing: border-box;
    }

    .settings-preview-inner {
        width: 100%;
        height: 100%;
        border-radius: inherit;
        background: rgba(255, 255, 255, 0.85);
    }

    .settings-preview-dot {
        position: absolute;
        right: 14px;
        bottom: 10px;
        width: 16px;
        height: 16px;
        border-radius: 999px;
        background: rgba(17, 17, 17, 0.2);
    }

    .cursor-highlight {
        position: absolute;
        transform: translate(-50%, -50%);
        border-radius: 999px;
        pointer-events: none;
        opacity: 0.45;
        mix-blend-mode: screen;
        z-index: 3;
    }

    .floating-controls {
        position: absolute;
        top: 12px;
        right: 12px;
        display: flex;
        align-items: center;
        gap: 8px;
        z-index: 10;
        background: #fefcf9;
        border: 1px solid rgba(0, 0, 0, 0.06);
        border-radius: 14px;
        padding: 8px 12px;
        box-shadow:
            0 1px 2px rgba(0, 0, 0, 0.04),
            0 4px 16px rgba(0, 0, 0, 0.08),
            0 12px 32px rgba(0, 0, 0, 0.06);
        user-select: none;
    }

    .page.settings-open .floating-controls,
    .page.settings-open .slides-panel {
        opacity: 0;
        pointer-events: none;
    }

    .fc-drag-handle {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 32px;
        cursor: grab;
        color: #a8a29e;
        font-size: 14px;
        letter-spacing: 2px;
        flex-shrink: 0;
        border-radius: 8px;
        transition: background 0.15s;
    }
    .fc-drag-handle:hover {
        background: #f5f5f4;
        color: #57534e;
    }
    .fc-drag-handle:active {
        cursor: grabbing;
        background: #ece8e4;
    }

    .camera-overlay {
        position: absolute;
        z-index: 9;
        overflow: hidden;
        background: #000;
        border: 2px solid rgba(255, 255, 255, 0.85);
        box-shadow: 0 8px 18px rgba(0, 0, 0, 0.25);
        cursor: grab;
        user-select: none;
        touch-action: none;
    }

    .camera-overlay.dragging {
        cursor: grabbing;
    }

    .camera-overlay.full {
        border: 0;
        box-shadow: none;
        cursor: default;
        pointer-events: none;
    }

    .camera-overlay canvas {
        display: block;
        width: 100%;
        height: 100%;
        pointer-events: none;
    }

    .countdown-overlay {
        position: absolute;
        inset: 0;
        z-index: 20;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(17, 24, 39, 0.55);
        backdrop-filter: blur(4px);
        pointer-events: none;
    }

    .countdown-number {
        font-size: 140px;
        font-weight: 800;
        color: #ffffff;
        text-shadow: 0 6px 36px rgba(0, 0, 0, 0.35);
        animation: countdown-pulse 0.9s ease-out;
    }

    @keyframes countdown-pulse {
        0% {
            transform: scale(1.6);
            opacity: 0.3;
        }
        50% {
            transform: scale(1);
            opacity: 1;
        }
        100% {
            transform: scale(0.92);
            opacity: 0.85;
        }
    }

    .floating-edit-panel {
        position: absolute;
        left: 12px;
        top: 12px;
        z-index: 7;
        background: #ffffff;
        border: 1px solid rgba(17, 17, 17, 0.12);
        border-radius: 12px;
        padding: 8px;
        width: 180px;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
    }

    .edit-title {
        font-size: 12px;
        color: #555;
        margin-bottom: 6px;
    }

    .edit-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
    }

    .small-grid {
        margin-top: 6px;
    }

    .group-panel {
        top: 12px;
        left: 206px;
        width: 210px;
    }

    .hidden-panel {
        top: 12px;
        left: 428px;
        width: 240px;
    }

    .hidden-list {
        max-height: 160px;
        overflow: auto;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .hidden-item,
    .hidden-unhide-all {
        background: #fff;
        color: #222;
        border: 1px solid #ddd;
        border-radius: 8px;
        padding: 6px 8px;
        font-size: 12px;
        text-align: left;
    }

    .hidden-unhide-all {
        margin-top: 8px;
        text-align: center;
    }

    .props-panel {
        left: 12px;
        width: 250px;
    }

    .frame-props {
        top: 210px;
    }

    .embed-props {
        top: 330px;
    }

    .prop-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
    }

    .embed-panel {
        top: 122px;
    }

    .slides-panel {
        position: absolute;
        right: 16px;
        top: 50%;
        transform: translate(
            var(--slides-panel-dx, 0px),
            calc(-50% + var(--slides-panel-dy, 0px))
        );
        z-index: 950;
        width: 76px;
        background: #fefcf9;
        border: 1px solid rgba(0, 0, 0, 0.06);
        border-radius: 14px;
        padding: 8px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        box-shadow:
            0 1px 2px rgba(0, 0, 0, 0.04),
            0 4px 16px rgba(0, 0, 0, 0.08),
            0 12px 32px rgba(0, 0, 0, 0.06);
    }

    .slides-title-row {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
    }

    .slides-drag-handle {
        width: 18px;
        height: 18px;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: #a8a29e;
        cursor: grab;
        padding: 0;
        line-height: 1;
        font-size: 11px;
        letter-spacing: 1px;
        touch-action: none;
        flex: 0 0 auto;
    }
    .slides-drag-handle:hover {
        background: #f5f5f4;
        color: #57534e;
    }
    .slides-drag-handle:active {
        cursor: grabbing;
        background: #ece8e4;
    }

    .slides-title {
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 0.03em;
        color: #78716c;
    }

    .slides-actions {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 6px;
        width: 100%;
    }

    .slide-icon {
        height: 28px;
        border-radius: 9px;
        border: 1.5px solid #e7e5e4;
        background: #fafaf9;
        color: #57534e;
        padding: 0;
        font-size: 13px;
    }
    .slide-icon:hover {
        border-color: #d6d3d1;
        background: #f5f5f4;
        color: #44403c;
    }

    .slides-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 50vh;
        overflow: auto;
        width: 100%;
        align-items: center;
        padding: 8px 0 2px;
    }

    .slide-item {
        width: 36px;
        height: 36px;
        border-radius: 10px;
        background: #fafaf9;
        color: #57534e;
        border: 1.5px solid #e7e5e4;
        padding: 0;
        font-weight: 600;
        position: relative;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.15s ease;
    }
    .slide-item:hover {
        border-color: #d6d3d1;
        background: #f5f5f4;
        color: #44403c;
        transform: scale(1.06);
    }

    .slide-number {
        font-size: 13px;
        line-height: 1;
    }

    .slide-item.active {
        background: #292524;
        border-color: #292524;
        color: #fefcf9;
        box-shadow: 0 2px 8px rgba(41, 37, 36, 0.25);
    }

    .slide-item.record-target {
        background: #16a34a;
        border-color: #16a34a;
        color: #ffffff;
        box-shadow: 0 2px 8px rgba(22, 163, 74, 0.35);
    }

    .slide-item.dragging {
        opacity: 0.45;
    }

    .slide-add {
        width: 36px;
        height: 36px;
        border-radius: 10px;
        background: transparent;
        color: #a8a29e;
        border: 1.5px dashed #d6d3d1;
        padding: 0;
        font-size: 18px;
        line-height: 1;
    }
    .slide-add:hover {
        border-color: #a8a29e;
        background: #f5f5f4;
        color: #57534e;
        transform: scale(1.06);
    }

    .floating-btn {
        width: 36px;
        min-width: 36px;
        height: 36px;
        border-radius: 10px;
        border: 1.5px solid #e7e5e4;
        background: #fafaf9;
        color: #57534e;
        padding: 0;
    }

    .floating-record {
        height: 36px;
        border-radius: 10px;
        border: none;
        padding: 0 16px;
        background: #dc2626;
        color: #fff;
        font-weight: 700;
    }

    .camera-adjust {
        position: relative;
    }

    .floating-btn.active {
        border-color: #fca5a5;
        background: #fef2f2;
    }

    .camera-adjust-panel {
        position: absolute;
        top: calc(100% + 8px);
        right: 0;
        width: 240px;
        padding: 10px 12px;
        background: #fff;
        border: 1px solid rgba(0, 0, 0, 0.08);
        border-radius: 12px;
        box-shadow:
            0 4px 16px rgba(0, 0, 0, 0.1),
            0 12px 32px rgba(0, 0, 0, 0.08);
        z-index: 30;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .camera-adjust-head {
        display: flex;
        justify-content: space-between;
        font-size: 13px;
        font-weight: 700;
        color: #292524;
    }

    .camera-adjust-value {
        color: #dc2626;
        font-variant-numeric: tabular-nums;
    }

    .camera-adjust-panel input[type="range"] {
        width: 100%;
    }

    .camera-adjust-ends {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 12px;
        color: #78716c;
    }

    .camera-adjust-reset {
        padding: 2px 8px;
        border: 1px solid #e7e5e4;
        border-radius: 6px;
        background: #fafaf9;
        color: #57534e;
        font-size: 12px;
    }

    .camera-adjust-reset:disabled {
        opacity: 0.45;
    }

    .record-split {
        position: relative;
        display: flex;
        align-items: stretch;
        gap: 1px;
    }

    .record-split-main {
        border-top-right-radius: 0;
        border-bottom-right-radius: 0;
    }

    .record-split-toggle {
        border-top-left-radius: 0;
        border-bottom-left-radius: 0;
        padding: 0 9px;
        font-size: 12px;
    }

    .record-mode-menu {
        position: absolute;
        top: calc(100% + 8px);
        right: 0;
        min-width: 220px;
        padding: 6px;
        background: #fff;
        border: 1px solid rgba(0, 0, 0, 0.08);
        border-radius: 12px;
        box-shadow:
            0 4px 16px rgba(0, 0, 0, 0.1),
            0 12px 32px rgba(0, 0, 0, 0.08);
        z-index: 30;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .record-mode-group + .record-mode-group {
        border-top: 1px solid #f0efee;
        padding-top: 4px;
    }

    .record-mode-group-title {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px 4px;
        font-size: 12px;
        font-weight: 700;
        color: #57534e;
    }

    .record-mode-item {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 7px 8px;
        border: 1px solid transparent;
        border-radius: 8px;
        background: transparent;
        color: #292524;
        font-size: 13px;
        text-align: left;
        cursor: pointer;
    }

    .record-mode-item:hover {
        background: #f5f5f4;
    }

    .record-mode-item.active {
        border-color: #fca5a5;
        background: #fef2f2;
    }

    .record-mode-thumb {
        position: relative;
        flex: 0 0 auto;
        width: 30px;
        height: 18px;
        border: 1.5px solid #78716c;
        border-radius: 3px;
        background: #fafaf9;
        overflow: hidden;
    }

    .record-mode-thumb.phone {
        width: 13px;
        height: 22px;
        margin: 0 8px;
    }

    .record-mode-thumb > span {
        position: absolute;
        right: 2px;
        bottom: 2px;
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #dc2626;
    }

    .record-mode-thumb.phone > span {
        width: 5px;
        height: 5px;
        right: 1px;
        bottom: 1px;
    }

    .record-mode-thumb.fill > span {
        inset: 0;
        width: auto;
        height: auto;
        border-radius: 0;
        background: #f87171;
    }

    .floating-stop {
        height: 36px;
        border-radius: 10px;
        border: none;
        padding: 0 16px;
        background: #44403c;
        color: #fff;
        font-weight: 700;
    }

    .floating-pause {
        height: 36px;
        border-radius: 10px;
        border: none;
        padding: 0 16px;
        background: #f59e0b;
        color: #fff;
        font-weight: 700;
    }

    .switch-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
    }

    .cursor-settings {
        display: grid;
        grid-template-columns: auto 1fr;
        align-items: center;
        gap: 10px;
    }

    .camera-settings {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .export-format-row {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
    }

    .export-format-row button {
        background: #fff;
        color: #222;
        border: 1px solid #ddd;
    }

    .export-format-row button.active {
        background: #111111;
        color: #fff;
        border-color: #111111;
    }

    .subnote {
        margin-top: 6px;
        font-size: 12px;
        color: #666;
    }

    .mic-row {
        display: flex;
        gap: 8px;
        align-items: center;
        flex-wrap: wrap;
    }

    .mic-row select {
        min-width: 280px;
        max-width: 100%;
        background: #fff;
        border: 1px solid #ddd;
        border-radius: 8px;
        padding: 7px 10px;
    }

    .mic-row button.active {
        background: #111111;
        color: #fff;
        border-color: #111111;
    }

    .mic-level-wrap {
        margin-top: 8px;
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .mic-level-bar {
        height: 8px;
        width: 180px;
        border-radius: 999px;
        background: #eceff3;
        overflow: hidden;
        border: 1px solid #d7dce3;
    }

    .mic-level-fill {
        height: 100%;
        background: linear-gradient(90deg, #2d9d67, #8bc34a);
        width: 0%;
        transition: width 0.08s linear;
    }

    .camera-corner-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
    }

    .camera-corner-grid button {
        background: #fff;
        color: #222;
        border: 1px solid #ddd;
        padding: 6px 8px;
    }

    .camera-corner-grid button.active {
        background: #111111;
        color: #fff;
        border-color: #111111;
    }

    .camera-reset-row {
        display: flex;
        justify-content: flex-end;
    }

    .camera-reset-row button {
        background: #fff;
        color: #222;
        border: 1px solid #ddd;
    }

    @media (max-width: 900px) {
        .page {
            min-height: 100vh;
        }

        .board-wrap {
            min-height: 100dvh;
            height: 100dvh;
            max-height: 100dvh;
        }

        .excalidraw-host :global(.main-menu-trigger) {
            left: 16px !important;
            top: 88px !important;
        }

        .excalidraw-host :global(.main-menu-trigger + .dropdown-menu) {
            left: 16px !important;
            top: calc(88px + 36px + 8px) !important;
            margin-top: 0 !important;
        }

        .floating-controls {
            right: 12px;
            top: 12px;
        }

        .slides-panel {
            right: 12px;
            top: 50%;
            width: 64px;
        }

        .group-panel {
            top: 86px;
            left: 12px;
            width: 180px;
        }

        .hidden-panel {
            top: 86px;
            left: 198px;
            width: 170px;
        }

        .props-panel {
            width: 180px;
        }

        .frame-props {
            top: 196px;
        }

        .embed-props {
            top: 306px;
        }

        .teleprompter-panel {
            width: calc(100% - 24px);
            min-width: 0;
        }

        .ratio-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .bg-grid {
            grid-template-columns: repeat(4, 1fr);
        }
    }

    @media (max-width: 768px) {
        .page {
            min-height: 100dvh;
        }

        .floating-controls {
            left: 50%;
            right: auto;
            top: calc(env(safe-area-inset-top, 0px) + 8px);
            width: min(calc(100% - 12px), 460px);
            justify-content: center;
            gap: 6px;
            padding: 6px 8px;
            transform: translateX(-50%) !important;
        }

        .fc-drag-handle {
            display: none;
        }

        .floating-btn {
            width: 42px;
            min-width: 42px;
            height: 42px;
            border-radius: 11px;
        }

        .floating-record,
        .floating-stop,
        .floating-pause {
            height: 42px;
            border-radius: 11px;
            padding: 0 12px;
            font-size: 14px;
        }

        .record-split-main {
            border-top-right-radius: 0;
            border-bottom-right-radius: 0;
        }

        .record-split-toggle {
            border-top-left-radius: 0;
            border-bottom-left-radius: 0;
            padding: 0 10px;
        }

        .record-mode-menu {
            right: -8px;
        }

        .slides-panel {
            left: 50%;
            right: auto;
            top: auto;
            bottom: calc(env(safe-area-inset-bottom, 0px) + 8px);
            transform: translateX(-50%);
            width: min(calc(100% - 12px), 560px);
            max-width: calc(100% - 12px);
            flex-direction: row;
            align-items: center;
            justify-content: flex-start;
            gap: 6px;
            padding: 6px;
            border-radius: 12px;
        }

        .slides-title-row {
            display: none;
        }

        .slides-title {
            display: none;
        }

        .slides-actions {
            display: flex;
            grid-template-columns: none;
            width: auto;
            gap: 6px;
            flex-shrink: 0;
        }

        .slides-actions .slide-icon:nth-child(1),
        .slides-actions .slide-icon:nth-child(2) {
            display: none;
        }

        .slide-icon {
            width: 32px;
            height: 32px;
            border-radius: 9px;
            flex: 0 0 auto;
        }

        .slides-list {
            flex: 1 1 auto;
            flex-direction: row;
            max-height: none;
            overflow-x: auto;
            overflow-y: hidden;
            width: auto;
            align-items: center;
            justify-content: flex-start;
            padding: 0 2px;
            gap: 6px;
        }

        .slide-item,
        .slide-add {
            width: 34px;
            height: 34px;
            border-radius: 10px;
            flex: 0 0 auto;
        }

        .slide-number {
            font-size: 12px;
        }

        .teleprompter-panel {
            left: 8px;
            right: 8px;
            width: auto;
            max-width: none;
            max-height: min(72dvh, 620px);
            top: calc(env(safe-area-inset-top, 0px) + 56px);
        }

        .settings-modal {
            inset: auto 0 0 0;
            transform: none;
            width: 100%;
            max-height: min(88dvh, 760px);
            border-radius: 16px 16px 0 0;
            padding: 14px 12px calc(16px + env(safe-area-inset-bottom, 0px));
        }

        .settings-header h3 {
            font-size: 20px;
        }

        .ratio-grid strong {
            font-size: 20px;
        }
    }

    @media (max-width: 535px) {
        :global(body[data-vr-immersive="1"] #sidebar) {
            display: none !important;
        }

        :global(body[data-vr-immersive="1"] #content) {
            padding: 0 !important;
            gap: 0 !important;
        }

        .board-wrap {
            border-radius: 0 !important;
        }

        .floating-controls {
            width: min(calc(100% - 8px), 460px);
        }

        .slides-panel {
            width: calc(100% - 8px);
            bottom: calc(env(safe-area-inset-bottom, 0px) + 60px);
        }

        :global(body[data-vr-immersive="1"]) .slides-panel {
            bottom: calc(env(safe-area-inset-bottom, 0px) + 6px);
        }
    }

    @media (max-width: 390px) {
        .floating-record,
        .floating-stop,
        .floating-pause {
            padding: 0 10px;
            font-size: 13px;
        }

        .slides-actions {
            display: none;
        }
    }
</style>
