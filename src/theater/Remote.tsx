import React, { useCallback, useEffect, useRef, useState } from "react";
import styled, { css, keyframes } from "styled-components";
import {
  FaBackward,
  FaChevronDown,
  FaChevronLeft,
  FaChevronRight,
  FaChevronUp,
  FaClosedCaptioning,
  FaCompress,
  FaExpand,
  FaForward,
  FaGripLines,
  FaPause,
  FaPlay,
  FaPowerOff,
  FaRandom,
  FaRedo,
  FaStepBackward,
  FaStepForward,
  FaStop,
  FaVolumeMute,
  FaVolumeUp,
} from "react-icons/fa";
import type { PlayerControls, PlayerSnapshot } from "./useYouTubePlayer";
import { formatTime, qualityLabel } from "./youtubeApi";

type RemoteProps = {
  state: PlayerSnapshot;
  controls: PlayerControls;
  onPower: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleFullscreen: () => void;
  isFullscreen: boolean;
  loop: boolean;
  onToggleLoop: () => void;
  shuffle: boolean;
  onToggleShuffle: () => void;
  trackIndex: number;
  trackCount: number;
  fallbackTitle: string;
};

const SEEK_STEP = 10;
const VOLUME_STEP = 10;

/* ── chrome ─────────────────────────────────────────────────────────────── */

const blink = keyframes`
  0%   { opacity: 1; box-shadow: 0 0 12px 3px rgba(255, 92, 60, 0.95); }
  100% { opacity: 0.25; box-shadow: 0 0 0 0 rgba(255, 92, 60, 0); }
`;

const Shell = styled.div<{ $collapsed: boolean }>`
  position: fixed;
  z-index: 1200;
  width: 268px;
  padding: 10px 12px 14px;
  border-radius: 26px;
  user-select: none;
  touch-action: none;
  color: #e8ecf4;
  font-size: 12px;

  /* Soft-touch plastic: light from above, deep shadow below. */
  background:
    radial-gradient(
      120% 60% at 50% -10%,
      rgba(255, 255, 255, 0.16),
      transparent 60%
    ),
    linear-gradient(180deg, #23262c 0%, #16181d 34%, #0c0e11 100%);
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    inset 0 -2px 6px rgba(0, 0, 0, 0.8),
    0 30px 60px -18px rgba(0, 0, 0, 0.95),
    0 10px 20px -10px rgba(0, 0, 0, 0.9);

  ${({ $collapsed }) =>
    $collapsed &&
    css`
      width: 208px;
      padding-bottom: 10px;
    `}

  @media (max-width: 720px) {
    width: 232px;
  }
`;

const Handle = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 2px 8px;
  cursor: grab;
  color: rgba(255, 255, 255, 0.35);

  &:active {
    cursor: grabbing;
  }
`;

const Ir = styled.span<{ $flash: boolean }>`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ff5c3c;
  opacity: 0.25;
  ${({ $flash }) =>
    $flash &&
    css`
      animation: ${blink} 320ms ease-out;
    `}
`;

const Collapse = styled.button`
  background: none;
  border: 0;
  color: rgba(255, 255, 255, 0.4);
  cursor: pointer;
  padding: 2px 4px;
  display: flex;

  &:hover {
    color: #fff;
  }
`;

/* ── LCD ────────────────────────────────────────────────────────────────── */

const Lcd = styled.div`
  border-radius: 10px;
  padding: 9px 10px 7px;
  margin-bottom: 12px;
  background: linear-gradient(180deg, #0c1a12 0%, #08120d 100%);
  border: 1px solid rgba(0, 0, 0, 0.8);
  box-shadow:
    inset 0 2px 6px rgba(0, 0, 0, 0.9),
    0 1px 0 rgba(255, 255, 255, 0.06);
  color: #7dffb2;
  font-family: "SFMono-Regular", ui-monospace, "Cascadia Mono", Menlo, monospace;
  text-shadow: 0 0 8px rgba(125, 255, 178, 0.45);
`;

const LcdRow = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  letter-spacing: 0.04em;
`;

const LcdTitle = styled.div`
  margin: 4px 0 6px;
  font-size: 10.5px;
  line-height: 1.35;
  opacity: 0.82;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const Badge = styled.span`
  opacity: 0.6;
  font-size: 9.5px;
`;

/* Range inputs styled as remote sliders. */
const Slider = styled.input.attrs({ type: "range" })<{ $fill: number }>`
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 5px;
  border-radius: 3px;
  cursor: pointer;
  background: ${({ $fill }) =>
    `linear-gradient(90deg, #7dffb2 0%, #4fd48a ${$fill}%, rgba(255,255,255,0.13) ${$fill}%, rgba(255,255,255,0.13) 100%)`};

  &::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background: #eafff2;
    box-shadow: 0 0 6px rgba(125, 255, 178, 0.8);
    cursor: grab;
  }

  &::-moz-range-thumb {
    width: 11px;
    height: 11px;
    border: 0;
    border-radius: 50%;
    background: #eafff2;
    box-shadow: 0 0 6px rgba(125, 255, 178, 0.8);
    cursor: grab;
  }
`;

/* ── buttons ────────────────────────────────────────────────────────────── */

const keyFace = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.07);
  color: #cdd4e0;
  cursor: pointer;
  font-size: 12px;
  background: linear-gradient(180deg, #33383f 0%, #22262c 55%, #191c21 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.16),
    0 2px 0 rgba(0, 0, 0, 0.6),
    0 4px 8px -3px rgba(0, 0, 0, 0.9);
  transition:
    transform 70ms ease,
    box-shadow 70ms ease,
    color 140ms ease;

  &:hover:not(:disabled) {
    color: #fff;
  }

  /* Physical key travel. */
  &:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow:
      inset 0 2px 5px rgba(0, 0, 0, 0.75),
      0 0 0 rgba(0, 0, 0, 0);
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid #7dffb2;
    outline-offset: 2px;
  }
`;

const Key = styled.button<{ $active?: boolean; $wide?: boolean }>`
  ${keyFace};
  height: 32px;
  padding: 0 6px;
  flex: ${({ $wide }) => ($wide ? "2" : "1")};

  ${({ $active }) =>
    $active &&
    css`
      color: #7dffb2;
      border-color: rgba(125, 255, 178, 0.4);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.14),
        0 0 12px rgba(125, 255, 178, 0.28),
        0 2px 0 rgba(0, 0, 0, 0.6);
    `}
`;

const PowerKey = styled.button`
  ${keyFace};
  width: 38px;
  height: 38px;
  border-radius: 50%;
  color: #ffdede;
  background: linear-gradient(180deg, #b8323a 0%, #7e1d24 60%, #58131a 100%);
  border-color: rgba(255, 255, 255, 0.14);
  font-size: 14px;

  &:hover {
    color: #fff;
  }
`;

const Row = styled.div<{ $gap?: number }>`
  display: flex;
  gap: ${({ $gap = 6 }) => `${$gap}px`};
  margin-bottom: 8px;
`;

const Section = styled.div`
  margin-bottom: 10px;
`;

const Label = styled.div`
  font-size: 9px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.28);
  margin: 12px 2px 6px;
`;

/* ── D-pad ──────────────────────────────────────────────────────────────── */

const Dpad = styled.div`
  position: relative;
  width: 132px;
  height: 132px;
  margin: 2px auto 12px;
  border-radius: 50%;
  background: linear-gradient(180deg, #2b3037 0%, #171a1f 100%);
  box-shadow:
    inset 0 2px 4px rgba(255, 255, 255, 0.1),
    inset 0 -3px 8px rgba(0, 0, 0, 0.8),
    0 6px 14px -6px rgba(0, 0, 0, 0.9);
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  grid-template-rows: 1fr 1fr 1fr;
  place-items: center;
`;

const DKey = styled.button`
  background: none;
  border: 0;
  color: rgba(214, 222, 235, 0.75);
  cursor: pointer;
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  font-size: 13px;
  border-radius: 8px;
  transition:
    color 120ms ease,
    background 120ms ease;

  &:hover {
    color: #fff;
    background: rgba(255, 255, 255, 0.06);
  }

  &:active {
    background: rgba(0, 0, 0, 0.4);
  }

  &:focus-visible {
    outline: 2px solid #7dffb2;
    outline-offset: -3px;
  }
`;

const Ok = styled.button`
  grid-column: 2;
  grid-row: 2;
  width: 54px;
  height: 54px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.1);
  cursor: pointer;
  color: #f2f5fa;
  font-size: 16px;
  display: grid;
  place-items: center;
  background: linear-gradient(180deg, #3b424b 0%, #232830 60%, #1a1e24 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.2),
    0 3px 0 rgba(0, 0, 0, 0.65),
    0 6px 12px -4px rgba(0, 0, 0, 0.9);
  transition:
    transform 70ms ease,
    box-shadow 70ms ease;

  &:active {
    transform: translateY(2px);
    box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.8);
  }

  &:focus-visible {
    outline: 2px solid #7dffb2;
    outline-offset: 3px;
  }
`;

const Keypad = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
`;

const NumKey = styled.button`
  ${keyFace};
  height: 30px;
  flex-direction: column;
  gap: 0;
  font-size: 13px;
  font-weight: 600;
`;

const Select = styled.select`
  ${keyFace};
  height: 32px;
  flex: 1;
  padding: 0 6px;
  appearance: none;
  text-align: center;
  text-align-last: center;

  option {
    background: #16181d;
    color: #e8ecf4;
  }
`;

/* ── component ──────────────────────────────────────────────────────────── */

const Remote: React.FC<RemoteProps> = ({
  state,
  controls,
  onPower,
  onPrev,
  onNext,
  onToggleFullscreen,
  isFullscreen,
  loop,
  onToggleLoop,
  shuffle,
  onToggleShuffle,
  trackIndex,
  trackCount,
  fallbackTitle,
}) => {
  const shellRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [flash, setFlash] = useState(false);
  const [scrub, setScrub] = useState<number | null>(null);

  // Pulse the IR emitter on every command, like a real remote.
  const flashTimer = useRef<number>(0);
  const ping = useCallback(() => {
    setFlash(false);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(true), 16);
  }, []);
  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(false), 340);
    return () => window.clearTimeout(id);
  }, [flash]);
  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  /** Wraps any handler so the LED fires and the key never steals focus. */
  const cmd = useCallback(
    (fn: () => void) => () => {
      ping();
      fn();
    },
    [ping]
  );

  // Default placement: bottom-right, clear of the screen.
  useEffect(() => {
    if (pos) return;
    const el = shellRef.current;
    const width = el?.offsetWidth ?? 268;
    const height = el?.offsetHeight ?? 560;
    setPos({
      x: Math.max(12, window.innerWidth - width - 28),
      y: Math.max(12, window.innerHeight - height - 24),
    });
  }, [pos]);

  // Drag by the handle; clamped so the remote can't be lost off-screen.
  const dragOffset = useRef<{ dx: number; dy: number } | null>(null);

  const onHandleDown = (e: React.PointerEvent) => {
    const el = shellRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragOffset.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };

  const onHandleMove = (e: React.PointerEvent) => {
    const offset = dragOffset.current;
    const el = shellRef.current;
    if (!offset || !el) return;
    const maxX = window.innerWidth - el.offsetWidth - 8;
    const maxY = window.innerHeight - el.offsetHeight - 8;
    setPos({
      x: Math.min(Math.max(8, e.clientX - offset.dx), Math.max(8, maxX)),
      y: Math.min(Math.max(8, e.clientY - offset.dy), Math.max(8, maxY)),
    });
  };

  const endDrag = (e: React.PointerEvent) => {
    dragOffset.current = null;
    (e.target as Element).releasePointerCapture?.(e.pointerId);
  };

  // Keep the remote on-screen when the window resizes.
  useEffect(() => {
    const onResize = () => {
      const el = shellRef.current;
      if (!el) return;
      setPos((p) =>
        p
          ? {
              x: Math.min(p.x, Math.max(8, window.innerWidth - el.offsetWidth - 8)),
              y: Math.min(p.y, Math.max(8, window.innerHeight - el.offsetHeight - 8)),
            }
          : p
      );
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const { duration, currentTime, volume, muted, rate, rates, quality, qualities } =
    state;

  const displayTime = scrub ?? currentTime;
  const progress = duration > 0 ? (displayTime / duration) * 100 : 0;
  const title = state.title || fallbackTitle || "—";

  return (
    <Shell
      ref={shellRef}
      $collapsed={collapsed}
      style={pos ? { left: pos.x, top: pos.y } : { visibility: "hidden" }}
      role="group"
      aria-label="TV remote"
    >
      <Handle
        onPointerDown={onHandleDown}
        onPointerMove={onHandleMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <Ir $flash={flash} aria-hidden />
        <FaGripLines aria-hidden />
        <Collapse
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand remote" : "Collapse remote"}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {collapsed ? <FaChevronDown /> : <FaChevronUp />}
        </Collapse>
      </Handle>

      <Lcd>
        <LcdRow>
          <span>
            {state.playing ? "▶" : state.buffering ? "⋯" : "❚❚"}{" "}
            {formatTime(displayTime)}
          </span>
          <span>{duration > 0 ? formatTime(duration) : "--:--"}</span>
        </LcdRow>
        {!collapsed && (
          <>
            <LcdTitle title={title}>{title}</LcdTitle>
            <LcdRow>
              <Badge>
                CH {String(trackIndex + 1).padStart(2, "0")}/
                {String(trackCount).padStart(2, "0")}
              </Badge>
              <Badge>
                {rate}× · {qualityLabel(quality)} · {muted ? "MUTE" : `VOL ${volume}`}
              </Badge>
            </LcdRow>
          </>
        )}
        <div style={{ marginTop: 8 }}>
          <Slider
            min={0}
            max={Math.max(1, Math.floor(duration))}
            step={1}
            value={Math.floor(displayTime)}
            $fill={progress}
            aria-label="Seek"
            onChange={(e) => setScrub(Number(e.target.value))}
            onPointerUp={() => {
              if (scrub !== null) {
                ping();
                controls.seekTo(scrub);
              }
              setScrub(null);
            }}
            onKeyUp={() => {
              if (scrub !== null) {
                ping();
                controls.seekTo(scrub);
              }
              setScrub(null);
            }}
          />
        </div>
      </Lcd>

      <Row>
        <PowerKey onClick={cmd(onPower)} aria-label="Power off / leave theater">
          <FaPowerOff />
        </PowerKey>
        <Key
          onClick={cmd(onToggleFullscreen)}
          $active={isFullscreen}
          aria-label="Toggle fullscreen"
        >
          {isFullscreen ? <FaCompress /> : <FaExpand />}
        </Key>
        <Key
          onClick={cmd(controls.toggleCaptions)}
          $active={state.captions}
          aria-label="Toggle captions"
        >
          <FaClosedCaptioning />
        </Key>
      </Row>

      {!collapsed && (
        <>
          <Dpad>
            <div />
            <DKey
              onClick={cmd(() => controls.setVolume(volume + VOLUME_STEP))}
              aria-label="Volume up"
            >
              <FaChevronUp />
            </DKey>
            <div />
            <DKey
              onClick={cmd(() => controls.nudge(-SEEK_STEP))}
              aria-label={`Rewind ${SEEK_STEP} seconds`}
            >
              <FaChevronLeft />
            </DKey>
            <Ok onClick={cmd(controls.toggle)} aria-label="Play or pause">
              {state.playing ? <FaPause /> : <FaPlay />}
            </Ok>
            <DKey
              onClick={cmd(() => controls.nudge(SEEK_STEP))}
              aria-label={`Forward ${SEEK_STEP} seconds`}
            >
              <FaChevronRight />
            </DKey>
            <div />
            <DKey
              onClick={cmd(() => controls.setVolume(volume - VOLUME_STEP))}
              aria-label="Volume down"
            >
              <FaChevronDown />
            </DKey>
            <div />
          </Dpad>

          <Section>
            <Row>
              <Key
                onClick={cmd(onPrev)}
                disabled={trackCount < 2}
                aria-label="Previous video"
              >
                <FaStepBackward />
              </Key>
              <Key onClick={cmd(controls.stop)} aria-label="Stop">
                <FaStop />
              </Key>
              <Key
                onClick={cmd(onNext)}
                disabled={trackCount < 2}
                aria-label="Next video"
              >
                <FaStepForward />
              </Key>
            </Row>
            <Row>
              <Key
                onClick={cmd(() => controls.nudge(-30))}
                aria-label="Rewind 30 seconds"
              >
                <FaBackward /> 30
              </Key>
              <Key
                onClick={cmd(() => controls.nudge(30))}
                aria-label="Forward 30 seconds"
              >
                30 <FaForward />
              </Key>
            </Row>
            <Row>
              <Key
                onClick={cmd(controls.toggleMute)}
                $active={muted}
                aria-label="Mute"
              >
                {muted ? <FaVolumeMute /> : <FaVolumeUp />}
              </Key>
              <div
                style={{ flex: 2, display: "flex", alignItems: "center", padding: "0 6px" }}
              >
                <Slider
                  min={0}
                  max={100}
                  step={1}
                  value={muted ? 0 : volume}
                  $fill={muted ? 0 : volume}
                  aria-label="Volume"
                  onChange={(e) => controls.setVolume(Number(e.target.value))}
                />
              </div>
            </Row>
            <Row>
              <Key onClick={cmd(onToggleLoop)} $active={loop} aria-label="Loop">
                <FaRedo />
              </Key>
              <Key
                onClick={cmd(onToggleShuffle)}
                $active={shuffle}
                disabled={trackCount < 2}
                aria-label="Shuffle"
              >
                <FaRandom />
              </Key>
            </Row>
            <Row>
              <Select
                value={String(rate)}
                aria-label="Playback speed"
                onChange={(e) => {
                  ping();
                  controls.setRate(Number(e.target.value));
                }}
              >
                {rates.map((r) => (
                  <option key={r} value={r}>
                    {r}× speed
                  </option>
                ))}
              </Select>
              <Select
                value={quality}
                aria-label="Video quality"
                onChange={(e) => {
                  ping();
                  controls.setQuality(e.target.value);
                }}
              >
                {(qualities.length ? qualities : [quality]).map((q) => (
                  <option key={q} value={q}>
                    {qualityLabel(q)}
                  </option>
                ))}
              </Select>
            </Row>
          </Section>

          <Label>Jump to</Label>
          <Keypad>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => (
              <NumKey
                key={n}
                onClick={cmd(() => controls.seekFraction(n === 0 ? 0 : n / 10))}
                aria-label={`Jump to ${n === 0 ? 0 : n * 10} percent`}
                style={n === 0 ? { gridColumn: 2 } : undefined}
              >
                {n}
              </NumKey>
            ))}
          </Keypad>
        </>
      )}
    </Shell>
  );
};

export default Remote;
