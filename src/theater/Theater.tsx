import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styled, { keyframes } from "styled-components";
import TvScreen from "./TvScreen";
import Remote from "./Remote";
import { useYouTubePlayer } from "./useYouTubePlayer";
import { getYouTubeId } from "../utils/getThumbnail";

export type TheaterTrack = {
  id: string;
  title: string;
  url: string;
};

type TheaterProps = {
  tracks: TheaterTrack[];
  startIndex: number;
  onClose: () => void;
};

/* ── the room ───────────────────────────────────────────────────────────── */

const drift = keyframes`
  from { transform: translate3d(0, 0, 0); }
  to   { transform: translate3d(-40px, -70px, 0); }
`;

const sway = keyframes`
  0%, 100% { transform: scaleX(1); }
  50%      { transform: scaleX(1.012); }
`;

const flicker = keyframes`
  0%, 100% { opacity: 0.5; }
  46%      { opacity: 0.62; }
  52%      { opacity: 0.42; }
`;

const Room = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  overflow: hidden;
  display: grid;
  place-items: center;
  /* Deep auditorium: warm pool of light at the screen, black at the edges. */
  background:
    radial-gradient(
      120% 90% at 50% 42%,
      #171a24 0%,
      #0b0d13 42%,
      #05060a 72%,
      #000 100%
    ),
    #000;
`;

/* Heavy velvet drapes framing the screen. */
const Curtain = styled.div<{ $side: "left" | "right" }>`
  position: absolute;
  top: 0;
  bottom: 0;
  ${({ $side }) => ($side === "left" ? "left: 0;" : "right: 0;")}
  width: clamp(70px, 13vw, 190px);
  pointer-events: none;
  transform-origin: ${({ $side }) => ($side === "left" ? "left" : "right")} center;
  animation: ${sway} 14s ease-in-out infinite;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(0, 0, 0, 0.62) 0px,
      rgba(0, 0, 0, 0.05) 16px,
      rgba(255, 255, 255, 0.07) 26px,
      rgba(0, 0, 0, 0.05) 36px,
      rgba(0, 0, 0, 0.62) 52px
    ),
    linear-gradient(
      ${({ $side }) => ($side === "left" ? "90deg" : "270deg")},
      #4b0d18 0%,
      #6a1322 32%,
      #43101c 68%,
      #1b0509 100%
    );
  box-shadow: 0 0 90px 30px rgba(0, 0, 0, 0.75);
  filter: brightness(0.62);
`;

/* Scalloped valance across the top. */
const Valance = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: clamp(38px, 7vh, 84px);
  pointer-events: none;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(0, 0, 0, 0.55) 0px,
      rgba(255, 255, 255, 0.06) 22px,
      rgba(0, 0, 0, 0.55) 46px
    ),
    linear-gradient(180deg, #59101d 0%, #370a13 60%, #1a0508 100%);
  mask-image: radial-gradient(
    22px 22px at 22px 100%,
    transparent 0 21px,
    #000 22px
  );
  mask-size: 44px 100%;
  mask-repeat: repeat-x;
  filter: brightness(0.6);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.9);
`;

/* The projector cone, thrown from behind the audience. */
const Beam = styled.div<{ $on: boolean }>`
  position: absolute;
  bottom: -6%;
  left: 50%;
  width: 150vw;
  height: 130vh;
  pointer-events: none;
  transform: translateX(-50%);
  mix-blend-mode: screen;
  opacity: ${({ $on }) => ($on ? 1 : 0)};
  transition: opacity 900ms ease;
  background: conic-gradient(
    from 180deg at 50% 100%,
    transparent 0deg,
    rgba(190, 210, 255, 0.055) 74deg,
    rgba(220, 230, 255, 0.1) 90deg,
    rgba(190, 210, 255, 0.055) 106deg,
    transparent 180deg
  );
  animation: ${flicker} 5s ease-in-out infinite;
`;

/* Dust caught in the beam. */
const Motes = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.28;
  mix-blend-mode: screen;
  background-image:
    radial-gradient(1.5px 1.5px at 18% 30%, rgba(255, 255, 255, 0.7), transparent),
    radial-gradient(1px 1px at 62% 18%, rgba(255, 255, 255, 0.5), transparent),
    radial-gradient(1.5px 1.5px at 78% 62%, rgba(255, 255, 255, 0.55), transparent),
    radial-gradient(1px 1px at 34% 74%, rgba(255, 255, 255, 0.45), transparent),
    radial-gradient(1px 1px at 88% 40%, rgba(255, 255, 255, 0.4), transparent);
  background-size: 420px 420px;
  animation: ${drift} 26s linear infinite alternate;
`;

/* Silhouetted heads and seat-backs across the bottom of the frame. */
const Seats = styled.div`
  position: absolute;
  left: -6%;
  right: -6%;
  bottom: 0;
  height: clamp(90px, 20vh, 210px);
  pointer-events: none;
  perspective: 700px;
`;

const SeatRow = styled.div<{ $depth: number }>`
  position: absolute;
  left: 0;
  right: 0;
  bottom: ${({ $depth }) => $depth * 34}px;
  height: ${({ $depth }) => 92 - $depth * 16}px;
  display: flex;
  justify-content: center;
  gap: ${({ $depth }) => 40 - $depth * 6}px;
  transform: scale(${({ $depth }) => 1 - $depth * 0.12});
  filter: blur(${({ $depth }) => 1.4 - $depth * 0.45}px);
  opacity: ${({ $depth }) => 1 - $depth * 0.12};

  span {
    position: relative;
    width: ${({ $depth }) => 96 - $depth * 14}px;
    height: 100%;
    background: #000;
    border-radius: 46% 46% 0 0 / 30% 30% 0 0;

    /* the head */
    &::before {
      content: "";
      position: absolute;
      bottom: 62%;
      left: 50%;
      width: ${({ $depth }) => 38 - $depth * 5}px;
      height: ${({ $depth }) => 44 - $depth * 6}px;
      transform: translateX(-50%);
      border-radius: 50% 50% 42% 42%;
      background: #000;
    }

    /* rim light from the screen */
    &::after {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: inherit;
      box-shadow: 0 -1px 0 rgba(150, 180, 230, 0.16);
    }
  }
`;

const ExitSign = styled.div<{ $side: "left" | "right" }>`
  position: absolute;
  bottom: clamp(70px, 16vh, 150px);
  ${({ $side }) => ($side === "left" ? "left: 3%;" : "right: 3%;")}
  padding: 3px 9px;
  border-radius: 3px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.3em;
  color: #b9ffd0;
  background: rgba(6, 26, 14, 0.85);
  border: 1px solid rgba(90, 230, 140, 0.35);
  text-shadow: 0 0 10px rgba(120, 255, 175, 0.9);
  box-shadow: 0 0 26px rgba(60, 220, 120, 0.28);
  pointer-events: none;
  opacity: 0.75;
`;

const ScreenSlot = styled.div`
  position: relative;
  z-index: 2;
  margin-bottom: clamp(16px, 5vh, 64px);
`;

/* In normal flow above the screen. Absolutely positioning this collided with
   the top of the chassis on short viewports and clipped the title. */
const Marquee = styled.div`
  position: relative;
  z-index: 2;
  text-align: center;
  pointer-events: none;
  max-width: min(760px, 80vw);
  margin-bottom: clamp(8px, 2vh, 22px);

  h2 {
    margin: 0;
    font-size: clamp(0.85rem, 1.5vw, 1.05rem);
    font-weight: 600;
    letter-spacing: 0.06em;
    color: rgba(240, 232, 214, 0.82);
    text-shadow: 0 2px 18px rgba(0, 0, 0, 0.9);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  p {
    margin: 4px 0 0;
    font-size: 10px;
    letter-spacing: 0.28em;
    text-transform: uppercase;
    color: rgba(255, 200, 120, 0.5);
  }
`;

const Hint = styled.div`
  position: absolute;
  bottom: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
  font-size: 10px;
  letter-spacing: 0.12em;
  color: rgba(255, 255, 255, 0.24);
  pointer-events: none;
  text-align: center;
`;

/* ── component ──────────────────────────────────────────────────────────── */

const Theater: React.FC<TheaterProps> = ({ tracks, startIndex, onClose }) => {
  const roomRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(startIndex);
  const [loop, setLoop] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const current = tracks[index];
  const videoId = useMemo(
    () => (current ? getYouTubeId(current.url) : null),
    [current]
  );

  const step = useCallback(
    (delta: number) => {
      setIndex((i) => {
        if (tracks.length < 2) return i;
        if (shuffle) {
          let next = i;
          while (next === i) next = Math.floor(Math.random() * tracks.length);
          return next;
        }
        return (i + delta + tracks.length) % tracks.length;
      });
    },
    [tracks.length, shuffle]
  );

  const handleEnded = useCallback(() => {
    if (tracks.length > 1) step(1);
  }, [step, tracks.length]);

  const { mountRef, state, controls } = useYouTubePlayer({
    videoId,
    loop,
    onEnded: handleEnded,
  });

  const toggleFullscreen = useCallback(() => {
    const el = roomRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void el.requestFullscreen?.().catch(() => {
        /* denied by the browser; the theater view is already immersive */
      });
    }
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Lock the page behind the theater.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  // Full keyboard remote — mirrors YouTube's own shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Don't hijack keys aimed at the remote's sliders and selects.
      if (target && /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return;

      const key = e.key;
      const handlers: Record<string, () => void> = {
        " ": controls.toggle,
        k: controls.toggle,
        Escape: () => (document.fullscreenElement ? void 0 : onClose()),
        ArrowRight: () => controls.nudge(5),
        ArrowLeft: () => controls.nudge(-5),
        l: () => controls.nudge(10),
        j: () => controls.nudge(-10),
        ArrowUp: () => controls.setVolume(state.volume + 5),
        ArrowDown: () => controls.setVolume(state.volume - 5),
        m: controls.toggleMute,
        c: controls.toggleCaptions,
        f: toggleFullscreen,
        n: () => step(1),
        p: () => step(-1),
        ",": () => controls.setRate(Math.max(0.25, state.rate - 0.25)),
        ".": () => controls.setRate(Math.min(2, state.rate + 0.25)),
        Home: () => controls.seekTo(0),
        End: () => controls.seekTo(state.duration),
      };

      const handler =
        handlers[key] ??
        (/^[0-9]$/.test(key)
          ? () => controls.seekFraction(Number(key) / 10)
          : undefined);

      if (handler) {
        e.preventDefault();
        handler();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [controls, onClose, step, state.volume, state.rate, state.duration, toggleFullscreen]);

  if (!current) return null;

  const displayTitle = state.title || current.title;

  return (
    <Room ref={roomRef} role="dialog" aria-modal="true" aria-label="Theater">
      <Beam $on={state.playing} />
      <Motes />
      <Valance />
      <Curtain $side="left" />
      <Curtain $side="right" />

      <Marquee>
        <h2>{displayTitle}</h2>
        <p>{state.author || "Now Showing"}</p>
      </Marquee>

      <ScreenSlot>
        <TvScreen
          mountRef={mountRef}
          playing={state.playing}
          buffering={state.buffering}
          error={
            videoId
              ? state.error
              : `Couldn't read a YouTube video ID from this link: ${current.url}`
          }
          autoplayBlocked={state.autoplayBlocked}
          onUnmute={controls.toggleMute}
          onSurfaceClick={controls.toggle}
          onSurfaceDoubleClick={toggleFullscreen}
        />
      </ScreenSlot>

      <Seats>
        <SeatRow $depth={2}>
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} />
          ))}
        </SeatRow>
        <SeatRow $depth={1}>
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} />
          ))}
        </SeatRow>
        <SeatRow $depth={0}>
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} />
          ))}
        </SeatRow>
      </Seats>

      <ExitSign $side="left">EXIT</ExitSign>
      <ExitSign $side="right">EXIT</ExitSign>

      <Hint>SPACE play/pause · ←→ seek · ↑↓ volume · F fullscreen · ESC exit</Hint>

      <Remote
        state={state}
        controls={controls}
        onPower={onClose}
        onPrev={() => step(-1)}
        onNext={() => step(1)}
        onToggleFullscreen={toggleFullscreen}
        isFullscreen={isFullscreen}
        loop={loop}
        onToggleLoop={() => setLoop((v) => !v)}
        shuffle={shuffle}
        onToggleShuffle={() => setShuffle((v) => !v)}
        trackIndex={index}
        trackCount={tracks.length}
        fallbackTitle={current.title}
      />
    </Room>
  );
};

export default Theater;
