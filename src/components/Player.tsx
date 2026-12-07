"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Hls from "hls.js";
import { t, type Lang } from "@/lib/i18n";
import { clearProgress, getProgress, getRate, saveProgress, setRate as persistRate } from "@/lib/local";

type Level = { height: number; bitrate: number; index: number };

export default function Player({
  src,
  poster,
  lang,
  isLive,
  title,
  item,
}: {
  src: string;
  poster?: string | null;
  lang: Lang;
  isLive: boolean;
  title: string;
  item?: { id: string; title: string; poster: string | null; section: string };
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryRef = useRef(0);

  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [showControls, setShowControls] = useState(true);
  const [levels, setLevels] = useState<Level[]>([]);
  const [level, setLevel] = useState(-1);
  const [audioTracks, setAudioTracks] = useState<Array<{ name: string; lang?: string }>>([]);
  const [audioIndex, setAudioIndex] = useState(0);
  const [subTracks, setSubTracks] = useState<Array<{ name: string; lang?: string }>>([]);
  const [subIndex, setSubIndex] = useState(-1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [menu, setMenu] = useState<null | "quality" | "audio" | "subs" | "speed">(null);
  const [rate, setRateState] = useState(1);
  const [resumedFrom, setResumedFrom] = useState(0);
  const saveAt = useRef(0);
  const resumeDone = useRef(false);

  useEffect(() => {
    setRateState(getRate());
  }, []);

  const nudgeControls = useCallback(() => {
    setShowControls(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setShowControls(false), 3200);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const isHlsSource = /\.m3u8(\?|$)/i.test(src);
    setLoading(true);
    setError(null);
    setReady(false);
    retryRef.current = 0;

    if (isHlsSource && !video.canPlayType("application/vnd.apple.mpegurl")) {
      let disposed = false;
      import("hls.js")
        .then((mod) => {
          if (disposed) return;
          const Hls = mod.default;
          if (!Hls.isSupported()) {
            video.src = src;
            return;
          }
          const hls = new Hls({
            enableWorker: true,
            lowLatencyMode: false,
            backBufferLength: 60,
            maxBufferLength: 30,
          });
          hlsRef.current = hls;
          hls.attachMedia(video);
          hls.loadSource(src);

          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            setReady(true);
            setLevels(
              hls.levels.map((l, index) => ({
                height: l.height,
                bitrate: l.bitrate,
                index,
              }))
            );
            setAudioTracks(
              (hls.audioTracks || []).map((a) => ({ name: a.name || a.lang || "Audio", lang: a.lang }))
            );
            setSubTracks(
              (hls.subtitleTracks || []).map((s) => ({ name: s.name || s.lang || "Subtitles", lang: s.lang }))
            );
          });

          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (!data.fatal) return;
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR && retryRef.current < 2) {
              retryRef.current += 1;
              setTimeout(() => hls.startLoad(), 1200 * retryRef.current);
              return;
            }
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR && retryRef.current < 2) {
              retryRef.current += 1;
              hls.recoverMediaError();
              return;
            }
            setError(data.details || data.type);
            setLoading(false);
          });
        })
        .catch(() => {
          video.src = src;
        });

      return () => {
        disposed = true;
        hlsRef.current?.destroy();
        hlsRef.current = null;
      };
    }

    video.src = src;
    return () => {
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };
  }, [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onTime = () => {
      setCurrent(video.currentTime);
      if (video.buffered.length) {
        setBuffered(video.buffered.end(video.buffered.length - 1));
      }
      if (item && !isLive && Number.isFinite(video.duration) && video.duration > 0) {
        const now = Date.now();
        if (now - saveAt.current > 5000) {
          saveAt.current = now;
          saveProgress({
            id: item.id,
            title: item.title,
            poster: item.poster,
            section: item.section,
            at: now,
            position: video.currentTime,
            duration: video.duration,
            updatedAt: now,
          });
        }
      }
    };
    const onMeta = () => {
      const total = Number.isFinite(video.duration) ? video.duration : 0;
      setDuration(total);
      setReady(true);
      setLoading(false);
      video.playbackRate = getRate();
      if (item && !isLive && !resumeDone.current) {
        resumeDone.current = true;
        const saved = getProgress().find((p) => p.id === item.id);
        if (saved && total > 0 && saved.position > 30 && saved.position < total - 30) {
          video.currentTime = saved.position;
          setResumedFrom(saved.position);
        }
      }
    };
    const onWaiting = () => setLoading(true);
    const onPlaying = () => {
      setLoading(false);
      setPlaying(true);
    };
    const onPause = () => setPlaying(false);
    const onError = () => {
      setError("media-error");
      setLoading(false);
    };
    const onVolume = () => {
      setVolume(video.volume);
      setMuted(video.muted);
    };

    video.addEventListener("timeupdate", onTime);
    video.addEventListener("progress", onTime);
    video.addEventListener("loadedmetadata", onMeta);
    video.addEventListener("canplay", () => setLoading(false));
    video.addEventListener("waiting", onWaiting);
    video.addEventListener("playing", onPlaying);
    video.addEventListener("pause", onPause);
    video.addEventListener("error", onError);
    video.addEventListener("volumechange", onVolume);
    return () => {
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("progress", onTime);
      video.removeEventListener("loadedmetadata", onMeta);
      video.removeEventListener("waiting", onWaiting);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("error", onError);
      video.removeEventListener("volumechange", onVolume);
    };
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const video = videoRef.current;
      if (!video) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.code === "ArrowRight") {
        video.currentTime = Math.min(video.currentTime + 10, video.duration || video.currentTime + 10);
      } else if (e.code === "ArrowLeft") {
        video.currentTime = Math.max(video.currentTime - 10, 0);
      } else if (e.key === "m") {
        video.muted = !video.muted;
      } else if (e.key === "f") {
        toggleFullscreen();
      }
      nudgeControls();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => setError("autoplay-blocked"));
    } else {
      video.pause();
    }
    nudgeControls();
  }

  function toggleFullscreen() {
    const shell = shellRef.current;
    if (!shell) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    } else {
      shell.requestFullscreen().catch(() => undefined);
    }
  }

  function seekTo(value: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = value;
  }

  function changeLevel(index: number) {
    setLevel(index);
    if (hlsRef.current) hlsRef.current.currentLevel = index;
    setMenu(null);
  }

  function changeAudio(index: number) {
    setAudioIndex(index);
    if (hlsRef.current) hlsRef.current.audioTrack = index;
    setMenu(null);
  }

  function changeRate(value: number) {
    const video = videoRef.current;
    if (video) video.playbackRate = value;
    setRateState(value);
    persistRate(value);
    setMenu(null);
  }

  function changeSub(index: number) {
    setSubIndex(index);
    const hls = hlsRef.current;
    if (hls) {
      hls.subtitleTrack = index;
      hls.subtitleDisplay = index >= 0;
    }
    const video = videoRef.current;
    if (video && video.textTracks) {
      for (let i = 0; i < video.textTracks.length; i++) {
        video.textTracks[i].mode = i === index ? "showing" : "disabled";
      }
    }
    setMenu(null);
  }

  function reload() {
    const video = videoRef.current;
    setError(null);
    setLoading(true);
    retryRef.current = 0;
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (video) {
      video.load();
      const isHlsSource = /\.m3u8(\?|$)/i.test(src);
      if (isHlsSource) {
        import("hls.js").then((mod) => {
          const Hls = mod.default;
          if (!videoRef.current) return;
          if (Hls.isSupported()) {
            const hls = new Hls({ enableWorker: true, backBufferLength: 60 });
            hlsRef.current = hls;
            hls.attachMedia(videoRef.current);
            hls.loadSource(src);
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              setReady(true);
              videoRef.current?.play().catch(() => undefined);
            });
            hls.on(Hls.Events.ERROR, (_e, data) => {
              if (data.fatal) setError(data.details || data.type);
            });
          }
        });
      } else {
        video.play().catch(() => undefined);
      }
    }
  }

  function fmt(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
    const total = Math.floor(seconds);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0
      ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
      : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  const progress = duration > 0 ? (current / duration) * 100 : 0;
  const bufferedPercent = duration > 0 ? Math.min((buffered / duration) * 100, 100) : 0;

  return (
    <div
      ref={shellRef}
      onMouseMove={nudgeControls}
      onTouchStart={nudgeControls}
      className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[color:var(--color-line)] bg-black shadow-2xl"
    >
      <video
        ref={videoRef}
        poster={poster ?? undefined}
        playsInline
        controls={false}
        preload="metadata"
        className="h-full w-full bg-black"
        onClick={togglePlay}
      />

      {loading && !error && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/30">
          <div className="flex flex-col items-center gap-3">
            <span className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-violet-400" />
            <span className="text-xs font-semibold text-white/80">{t(lang, "loading_stream")}</span>
          </div>
        </div>
      )}

      {resumedFrom > 0 && (
        <div className="absolute start-3 top-3 z-30 flex items-center gap-2 rounded-lg bg-black/80 px-3 py-1.5 text-[11px] font-semibold text-white/90">
          <span>{t(lang, "resumed_from")} {fmt(resumedFrom)}</span>
          <button
            className="rounded bg-white/15 px-1.5 py-0.5"
            onClick={() => {
              const video = videoRef.current;
              if (video) video.currentTime = 0;
              if (item) clearProgress(item.id);
              setResumedFrom(0);
            }}
          >
            {t(lang, "start_over")}
          </button>
          <button className="px-1 text-white/60" onClick={() => setResumedFrom(0)} aria-label="close">
            ×
          </button>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 grid place-items-center bg-black/80 p-6 text-center">
          <div className="max-w-sm">
            <p className="mb-1 text-sm font-bold text-rose-300">{t(lang, "stream_error")}</p>
            <p className="mb-4 text-xs text-slate-400">{error}</p>
            <button
              onClick={reload}
              className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-500"
            >
              {t(lang, "retry")}
            </button>
          </div>
        </div>
      )}

      <div
        className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3 pb-3 pt-8 transition-opacity duration-300 ${
          showControls ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="mb-2 flex items-center gap-2">
          <span className="rounded-md bg-rose-500/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
            {isLive ? t(lang, "live") : t(lang, "vod")}
          </span>
          <span className="line-clamp-1 text-xs font-semibold text-white/80">{title}</span>
        </div>

        <div className="relative h-1.5 w-full rounded-full bg-white/20">
          <div
            className="absolute inset-y-0 start-0 rounded-full bg-white/30"
            style={{ width: `${bufferedPercent}%` }}
          />
          <div
            className="absolute inset-y-0 start-0 rounded-full bg-gradient-to-r from-violet-500 to-rose-500"
            style={{ width: `${progress}%` }}
          />
          <input
            aria-label="seek"
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={current}
            onChange={(e) => seekTo(Number(e.target.value))}
            className="absolute inset-0 h-1.5 w-full cursor-pointer appearance-none bg-transparent"
          />
        </div>

        <div className="mt-2 flex items-center gap-2 text-white">
          <button onClick={togglePlay} className="rounded-lg p-2 hover:bg-white/10" aria-label="play">
            {playing ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>

          <div className="group flex items-center gap-1">
            <button
              onClick={() => {
                const video = videoRef.current;
                if (video) video.muted = !video.muted;
              }}
              className="rounded-lg p-2 hover:bg-white/10"
              aria-label="mute"
            >
              {muted || volume === 0 ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3 2.5 2.5-1 1L15.5 13 13 15.5l-1-1L14.5 12 12 9.5l1-1L15.5 11 18 8.5l1 1L16.5 12z" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M4 9v6h4l5 4V5L8 9H4zm12 3a4 4 0 0 0-2-3.46v6.92A4 4 0 0 0 16 12z" />
                </svg>
              )}
            </button>
            <input
              aria-label="volume"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const video = videoRef.current;
                if (!video) return;
                video.volume = Number(e.target.value);
                video.muted = Number(e.target.value) === 0;
              }}
              className="w-16 accent-violet-500 md:w-24"
            />
          </div>

          <span className="text-[11px] tabular-nums text-white/80">
            {isLive ? t(lang, "live") : `${fmt(current)} / ${fmt(duration)}`}
          </span>

          <div className="ms-auto flex items-center gap-1">
            {levels.length > 1 && (
              <MenuButton
                label={level === -1 ? t(lang, "auto") : `${levels[level]?.height || ""}p`}
                active={menu === "quality"}
                onClick={() => setMenu(menu === "quality" ? null : "quality")}
              />
            )}
            {audioTracks.length > 1 && (
              <MenuButton
                label={t(lang, "audio_track")}
                active={menu === "audio"}
                onClick={() => setMenu(menu === "audio" ? null : "audio")}
              />
            )}
            {subTracks.length > 0 && (
              <MenuButton
                label={t(lang, "subtitles")}
                active={menu === "subs"}
                onClick={() => setMenu(menu === "subs" ? null : "subs")}
              />
            )}
            {!isLive && (
              <MenuButton
                label={rate === 1 ? t(lang, "speed") : `${rate}x`}
                active={menu === "speed"}
                onClick={() => setMenu(menu === "speed" ? null : "speed")}
              />
            )}
            <button
              onClick={toggleFullscreen}
              className="rounded-lg p-2 hover:bg-white/10"
              aria-label="fullscreen"
              title={isFullscreen ? t(lang, "exit_fullscreen") : t(lang, "fullscreen")}
            >
              {isFullscreen ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M9 3H3v6h2V5h4V3zm6 0v2h4v4h2V3h-6zM3 15v6h6v-2H5v-4H3zm16 0v4h-4v2h6v-6h-2z" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M3 3h6v2H5v4H3V3zm12 0h6v6h-2V5h-4V3zM3 15h2v4h4v2H3v-6zm16 0h2v6h-6v-2h4v-4z" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {menu && (
          <div className="absolute bottom-16 end-3 z-30 w-44 overflow-hidden rounded-xl border border-white/10 bg-[#0b0c14]/95 text-xs shadow-2xl">
            {menu === "quality" && (
              <>
                <MenuItem active={level === -1} onClick={() => changeLevel(-1)}>
                  {t(lang, "auto")}
                </MenuItem>
                {levels
                  .slice()
                  .reverse()
                  .map((l) => (
                    <MenuItem key={l.index} active={level === l.index} onClick={() => changeLevel(l.index)}>
                      {l.height ? `${l.height}p` : `${Math.round(l.bitrate / 1000)} kbps`}
                    </MenuItem>
                  ))}
              </>
            )}
            {menu === "audio" &&
              audioTracks.map((track, index) => (
                <MenuItem key={index} active={audioIndex === index} onClick={() => changeAudio(index)}>
                  {track.name}
                  {track.lang ? ` (${track.lang})` : ""}
                </MenuItem>
              ))}
            {menu === "speed" && (
              <>
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((value) => (
                  <MenuItem key={value} active={rate === value} onClick={() => changeRate(value)}>
                    {value === 1 ? `${t(lang, "normal")} (1x)` : `${value}x`}
                  </MenuItem>
                ))}
              </>
            )}
            {menu === "subs" && (
              <>
                <MenuItem active={subIndex === -1} onClick={() => changeSub(-1)}>
                  {t(lang, "off")}
                </MenuItem>
                {subTracks.map((track, index) => (
                  <MenuItem key={index} active={subIndex === index} onClick={() => changeSub(index)}>
                    {track.name}
                    {track.lang ? ` (${track.lang})` : ""}
                  </MenuItem>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {!ready && !error && <div className="absolute inset-0 -z-10 bg-black" />}
    </div>
  );
}

function MenuButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
        active ? "bg-white/20 text-white" : "text-white/80 hover:bg-white/10"
      }`}
    >
      {label}
    </button>
  );
}

function MenuItem({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`block w-full px-3 py-2 text-start transition ${
        active ? "bg-violet-600/30 text-white" : "text-slate-300 hover:bg-white/5"
      }`}
    >
      {children}
    </button>
  );
}
