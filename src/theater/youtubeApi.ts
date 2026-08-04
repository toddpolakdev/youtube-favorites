/**
 * Minimal typings + a singleton loader for the YouTube IFrame Player API.
 *
 * We hand-roll the types instead of pulling in @types/youtube: we only touch a
 * small slice of the API, and the undocumented-but-stable bits (getVideoData)
 * aren't in the official typings anyway.
 */

export type YTPlayerState = -1 | 0 | 1 | 2 | 3 | 5;

export const PlayerState = {
  UNSTARTED: -1 as const,
  ENDED: 0 as const,
  PLAYING: 1 as const,
  PAUSED: 2 as const,
  BUFFERING: 3 as const,
  CUED: 5 as const,
};

export type YTVideoData = {
  video_id?: string;
  title?: string;
  author?: string;
};

export interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getVideoLoadedFraction(): number;
  getPlayerState(): YTPlayerState;
  setVolume(volume: number): void;
  getVolume(): number;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setPlaybackRate(rate: number): void;
  getPlaybackRate(): number;
  getAvailablePlaybackRates(): number[];
  getAvailableQualityLevels(): string[];
  getPlaybackQuality(): string;
  setPlaybackQuality(quality: string): void;
  loadVideoById(videoId: string, startSeconds?: number): void;
  cueVideoById(videoId: string, startSeconds?: number): void;
  getVideoData?(): YTVideoData;
  setOption?(module: string, option: string, value: unknown): void;
  getOptions?(module?: string): string[];
  destroy(): void;
}

type YTPlayerCtor = new (
  element: HTMLElement | string,
  options: {
    videoId?: string;
    host?: string;
    playerVars?: Record<string, string | number>;
    events?: {
      onReady?: (e: { target: YTPlayer }) => void;
      onStateChange?: (e: { target: YTPlayer; data: YTPlayerState }) => void;
      onPlaybackRateChange?: (e: { target: YTPlayer; data: number }) => void;
      onError?: (e: { target: YTPlayer; data: number }) => void;
    };
  }
) => YTPlayer;

type YTNamespace = { Player: YTPlayerCtor };

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

/** Injects the IFrame API script once and resolves when YT.Player exists. */
export function loadYouTubeApi(): Promise<YTNamespace> {
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }

    // Chain rather than clobber — another consumer may already be waiting.
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT as YTNamespace);
    };

    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    document.head.appendChild(tag);
  });

  return apiPromise;
}

const QUALITY_LABELS: Record<string, string> = {
  highres: "4K+",
  hd2160: "2160p",
  hd1440: "1440p",
  hd1080: "1080p",
  hd720: "720p",
  large: "480p",
  medium: "360p",
  small: "240p",
  tiny: "144p",
  auto: "Auto",
  default: "Auto",
};

export const qualityLabel = (q: string): string => QUALITY_LABELS[q] ?? q;

/** 0:00 / 1:02:03 style clock. */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
