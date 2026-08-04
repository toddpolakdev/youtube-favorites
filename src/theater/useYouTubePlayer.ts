import { useCallback, useEffect, useRef, useState } from "react";
import {
  loadYouTubeApi,
  PlayerState,
  type YTPlayer,
  type YTPlayerState,
} from "./youtubeApi";

export type PlayerSnapshot = {
  ready: boolean;
  playing: boolean;
  buffering: boolean;
  ended: boolean;
  currentTime: number;
  duration: number;
  loaded: number; // 0..1 buffered fraction
  volume: number; // 0..100
  muted: boolean;
  rate: number;
  rates: number[];
  quality: string;
  qualities: string[];
  captions: boolean;
  title: string;
  author: string;
  error: string | null;
  /** True when the browser refused unmuted autoplay and we fell back to muted. */
  autoplayBlocked: boolean;
};

const INITIAL: PlayerSnapshot = {
  ready: false,
  playing: false,
  buffering: false,
  ended: false,
  currentTime: 0,
  duration: 0,
  loaded: 0,
  volume: 100,
  muted: false,
  rate: 1,
  rates: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
  quality: "auto",
  qualities: [],
  captions: false,
  title: "",
  author: "",
  error: null,
  autoplayBlocked: false,
};

const ERRORS: Record<number, string> = {
  2: "Invalid video id",
  5: "Playback error",
  100: "Video not found or private",
  101: "Embedding disabled by owner",
  150: "Embedding disabled by owner",
};

type Options = {
  videoId: string | null;
  /** Fired when the current video reaches the end (after loop handling). */
  onEnded?: () => void;
  loop?: boolean;
};

/**
 * Owns a YT.Player instance mounted into the returned ref, and mirrors its
 * state into React so the remote can render live readouts.
 */
export function useYouTubePlayer({ videoId, onEnded, loop }: Options) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const [state, setState] = useState<PlayerSnapshot>(INITIAL);

  // Kept in refs so the player's event handlers always see current values
  // without needing to be torn down and rebuilt.
  const loopRef = useRef(loop);
  const onEndedRef = useRef(onEnded);
  loopRef.current = loop;
  onEndedRef.current = onEnded;

  const patch = useCallback((next: Partial<PlayerSnapshot>) => {
    setState((prev) => ({ ...prev, ...next }));
  }, []);

  /** Pulls everything the player will tell us about the loaded video. */
  const syncMeta = useCallback(
    (p: YTPlayer) => {
      let title = "";
      let author = "";
      try {
        const data = p.getVideoData?.();
        title = data?.title ?? "";
        author = data?.author ?? "";
      } catch {
        /* getVideoData is undocumented; never let it break playback */
      }

      let captions = false;
      try {
        captions = (p.getOptions?.("captions")?.length ?? 0) > 0;
      } catch {
        /* captions module may not be loaded yet */
      }

      patch({
        duration: p.getDuration(),
        volume: p.getVolume(),
        muted: p.isMuted(),
        rate: p.getPlaybackRate(),
        rates: p.getAvailablePlaybackRates(),
        qualities: p.getAvailableQualityLevels(),
        quality: p.getPlaybackQuality(),
        captions,
        title,
        author,
      });
    },
    [patch]
  );

  // Create the player once, then reuse it across video changes.
  useEffect(() => {
    let cancelled = false;
    let autoplayProbe = 0;

    loadYouTubeApi().then(
      (YT) => {
        if (cancelled || !mountRef.current || playerRef.current) return;

        // YT.Player REPLACES the element it is given with the <iframe>. Hand it
        // a throwaway child so it never destroys the React-managed wrapper —
        // otherwise the wrapper's styles vanish (the iframe renders at its
        // default 640x360 instead of filling the glass) and React crashes on
        // unmount trying to removeChild a node that is no longer its child.
        const seat = document.createElement("div");
        mountRef.current.appendChild(seat);

        playerRef.current = new YT.Player(seat, {
          videoId: videoId ?? undefined,
          width: "100%",
          height: "100%",
          playerVars: {
            autoplay: 1,
            controls: 0, // the remote is the only control surface
            disablekb: 1, // we own the keyboard
            modestbranding: 1,
            rel: 0,
            iv_load_policy: 3, // no annotation cards
            playsinline: 1,
            fs: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              patch({ ready: true });
              syncMeta(e.target);

              // Autoplay with sound is blocked on any origin the browser has
              // no media-engagement history for. localhost accumulates that
              // history during development, so this only ever bites in prod.
              // If nothing started, retry muted and tell the user why.
              autoplayProbe = window.setTimeout(() => {
                if (cancelled) return;
                const s = e.target.getPlayerState();
                if (s === PlayerState.UNSTARTED || s === PlayerState.CUED) {
                  e.target.mute();
                  e.target.playVideo();
                  patch({ muted: true, autoplayBlocked: true });
                }
              }, 1500);
            },
            onStateChange: (e) => {
              if (cancelled) return;
              const s: YTPlayerState = e.data;
              patch({
                playing: s === PlayerState.PLAYING,
                buffering: s === PlayerState.BUFFERING,
                ended: s === PlayerState.ENDED,
                error: null,
              });

              if (s === PlayerState.PLAYING || s === PlayerState.CUED) {
                syncMeta(e.target);
              }

              if (s === PlayerState.ENDED) {
                if (loopRef.current) {
                  e.target.seekTo(0, true);
                  e.target.playVideo();
                } else {
                  onEndedRef.current?.();
                }
              }
            },
            onPlaybackRateChange: (e) => patch({ rate: e.data }),
            onError: (e) =>
              patch({
                error: ERRORS[e.data] ?? "Playback error",
                playing: false,
              }),
          },
        });
      },
      // Surface a dead API load on the screen instead of showing black forever.
      (err: Error) => {
        if (!cancelled) patch({ error: err.message });
      }
    );

    return () => {
      cancelled = true;
      window.clearTimeout(autoplayProbe);
      playerRef.current?.destroy();
      playerRef.current = null;
    };
    // Intentionally mount-only: video changes are handled by loadVideoById.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap videos without tearing down the iframe (avoids a black reload flash).
  const loadedIdRef = useRef(videoId);
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !state.ready || !videoId || loadedIdRef.current === videoId) {
      loadedIdRef.current = videoId;
      return;
    }
    loadedIdRef.current = videoId;
    patch({ currentTime: 0, duration: 0, loaded: 0, ended: false, error: null });
    p.loadVideoById(videoId);
  }, [videoId, state.ready, patch]);

  // Poll the transport clock. The API has no timeupdate event.
  useEffect(() => {
    if (!state.ready) return;
    const id = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      try {
        patch({
          currentTime: p.getCurrentTime(),
          duration: p.getDuration(),
          loaded: p.getVideoLoadedFraction(),
        });
      } catch {
        /* player torn down mid-tick */
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [state.ready, patch]);

  const withPlayer = useCallback((fn: (p: YTPlayer) => void) => {
    const p = playerRef.current;
    if (!p) return;
    try {
      fn(p);
    } catch {
      /* commands can throw if the iframe is mid-navigation */
    }
  }, []);

  const controls = {
    play: useCallback(() => withPlayer((p) => p.playVideo()), [withPlayer]),
    pause: useCallback(() => withPlayer((p) => p.pauseVideo()), [withPlayer]),
    toggle: useCallback(
      () =>
        withPlayer((p) =>
          p.getPlayerState() === PlayerState.PLAYING
            ? p.pauseVideo()
            : p.playVideo()
        ),
      [withPlayer]
    ),
    stop: useCallback(
      () =>
        withPlayer((p) => {
          p.stopVideo();
          patch({ playing: false, currentTime: 0 });
        }),
      [withPlayer, patch]
    ),
    seekTo: useCallback(
      (seconds: number) =>
        withPlayer((p) => {
          p.seekTo(Math.max(0, seconds), true);
          patch({ currentTime: Math.max(0, seconds) });
        }),
      [withPlayer, patch]
    ),
    /** Negative values rewind. */
    nudge: useCallback(
      (delta: number) =>
        withPlayer((p) => {
          const next = Math.max(0, p.getCurrentTime() + delta);
          p.seekTo(next, true);
          patch({ currentTime: next });
        }),
      [withPlayer, patch]
    ),
    /** Jump to a 0..1 fraction of the video (the 0-9 keypad). */
    seekFraction: useCallback(
      (fraction: number) =>
        withPlayer((p) => {
          const next = p.getDuration() * fraction;
          p.seekTo(next, true);
          patch({ currentTime: next });
        }),
      [withPlayer, patch]
    ),
    setVolume: useCallback(
      (volume: number) =>
        withPlayer((p) => {
          const v = Math.min(100, Math.max(0, Math.round(volume)));
          p.setVolume(v);
          if (v > 0 && p.isMuted()) p.unMute();
          patch({
            volume: v,
            muted: v === 0 || (v > 0 ? false : p.isMuted()),
            ...(v > 0 ? { autoplayBlocked: false } : {}),
          });
        }),
      [withPlayer, patch]
    ),
    toggleMute: useCallback(
      () =>
        withPlayer((p) => {
          const next = !p.isMuted();
          if (next) p.mute();
          else {
            p.unMute();
            // Unmuting is a user gesture; make sure playback actually starts.
            if (p.getPlayerState() !== PlayerState.PLAYING) p.playVideo();
          }
          patch({ muted: next, autoplayBlocked: false });
        }),
      [withPlayer, patch]
    ),
    setRate: useCallback(
      (rate: number) =>
        withPlayer((p) => {
          p.setPlaybackRate(rate);
          patch({ rate });
        }),
      [withPlayer, patch]
    ),
    setQuality: useCallback(
      (quality: string) =>
        withPlayer((p) => {
          p.setPlaybackQuality(quality);
          patch({ quality });
        }),
      [withPlayer, patch]
    ),
    toggleCaptions: useCallback(
      () =>
        withPlayer((p) => {
          setState((prev) => {
            const next = !prev.captions;
            // Module name differs by player build; setting both is harmless.
            for (const mod of ["captions", "cc"]) {
              try {
                p.setOption?.(mod, "track", next ? { languageCode: "en" } : {});
              } catch {
                /* module not present in this player build */
              }
            }
            return { ...prev, captions: next };
          });
        }),
      [withPlayer]
    ),
  };

  return { mountRef, state, controls };
}

export type PlayerControls = ReturnType<typeof useYouTubePlayer>["controls"];
