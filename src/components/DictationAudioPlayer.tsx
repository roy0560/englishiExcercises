import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Square,
  RotateCcw,
  Repeat,
  Volume2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { AudioMeta } from '../types';

interface DictationAudioPlayerProps {
  audioMeta: AudioMeta;
  autoFocusKey?: string;
}

const PAD_START = 0.08;
const PAD_END = 0.18;

// Keep a lightweight shared audio element per filename so switching between sentences
// in the same track seeks in 0ms without re-downloading the MP3.
let sharedAudioEl: HTMLAudioElement | null = null;
let sharedAudioSrc = '';

function getSharedAudio(audioFile: string): HTMLAudioElement {
  const encodedPath = audioFile
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const url = `/api/listening/audio/${encodedPath}`;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = 'auto';
  }
  if (sharedAudioSrc !== url) {
    sharedAudioEl.pause();
    sharedAudioEl.src = url;
    sharedAudioEl.load();
    sharedAudioSrc = url;
  }
  return sharedAudioEl;
}

export function stopDictationAudio() {
  if (sharedAudioEl) {
    sharedAudioEl.pause();
  }
}

export const DictationAudioPlayer: React.FC<DictationAudioPlayerProps> = ({
  audioMeta,
}) => {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [missingError, setMissingError] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const [loop, setLoop] = useState(false);
  const [progress, setProgress] = useState(0);

  const rafRef = useRef<number | null>(null);
  const loopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loopRef = useRef(loop);
  const rateRef = useRef(rate);
  loopRef.current = loop;
  rateRef.current = rate;

  const segStart = Math.max(0, (audioMeta.startSec || 0) - PAD_START);
  const segEnd = Math.max(segStart + 0.4, (audioMeta.endSec || 0) + PAD_END);
  const segDuration = Math.max(0.4, segEnd - segStart);

  const clearTimers = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (loopTimerRef.current) {
      clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    clearTimers();
    if (sharedAudioEl) {
      sharedAudioEl.pause();
    }
    setPlaying(false);
    setLoading(false);
  }, [clearTimers]);

  const playSegment = useCallback(() => {
    clearTimers();
    setMissingError(false);
    const audio = getSharedAudio(audioMeta.audioFile);
    audio.playbackRate = rateRef.current;

    const startNow = () => {
      try {
        audio.currentTime = segStart;
      } catch {
        // ignore seek error before metadata
      }
      audio.playbackRate = rateRef.current;
      const p = audio.play();
      setLoading(false);
      setPlaying(true);

      const tick = () => {
        if (!sharedAudioEl || sharedAudioEl.paused) {
          setPlaying(false);
          return;
        }
        const curr = sharedAudioEl.currentTime;
        const pct = Math.max(0, Math.min(100, ((curr - segStart) / segDuration) * 100));
        setProgress(pct);

        if (curr >= segEnd || sharedAudioEl.ended) {
          sharedAudioEl.pause();
          setPlaying(false);
          setProgress(100);
          if (loopRef.current) {
            loopTimerRef.current = setTimeout(() => {
              playSegment();
            }, 900);
          }
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      if (p && typeof p.then === 'function') {
        p.then(() => {
          rafRef.current = requestAnimationFrame(tick);
        }).catch(() => {
          setPlaying(false);
          setLoading(false);
        });
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    const onError = () => {
      setMissingError(true);
      setLoading(false);
      setPlaying(false);
    };

    audio.addEventListener('error', onError, { once: true });

    if (audio.readyState >= 1) {
      startNow();
    } else {
      setLoading(true);
      audio.addEventListener('loadedmetadata', startNow, { once: true });
    }
  }, [audioMeta.audioFile, clearTimers, segDuration, segEnd, segStart]);

  // Reset UI when switching sentences
  useEffect(() => {
    stopPlayback();
    setProgress(0);
    setMissingError(false);
    // Warm up preload for this track
    getSharedAudio(audioMeta.audioFile);
    return () => {
      stopPlayback();
    };
  }, [audioMeta.audioFile, audioMeta.startSec, audioMeta.endSec, stopPlayback]);

  // Update playback rate immediately if changed mid-playback
  useEffect(() => {
    if (sharedAudioEl) {
      sharedAudioEl.playbackRate = rate;
    }
  }, [rate]);

  // Keyboard shortcut: Alt+P or Ctrl+Space to play/replay without leaving textarea
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.altKey && e.key.toLowerCase() === 'p') || (e.ctrlKey && e.code === 'Space')) {
        e.preventDefault();
        if (playing) {
          stopPlayback();
        } else {
          playSegment();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playSegment, playing, stopPlayback]);

  return (
    <div className="rounded-2xl bg-gradient-to-br from-sky-50 via-indigo-50/60 to-white border border-sky-200/80 p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-xs">
            <Volume2 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              {audioMeta.itemLabel || audioMeta.audioFile}
              {audioMeta.speaker ? ` · ${t.dictationSpeaker(audioMeta.speaker)}` : ''}
            </div>
            <div className="text-[11px] text-slate-500">
              {t.dictationClipDuration(segDuration.toFixed(1))} · {t.dictationShortcutHint}
            </div>
          </div>
        </div>

        {/* Speed + Loop controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-0.5 text-xs font-semibold">
            {[0.75, 1, 1.2].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setRate(spd)}
                className={`rounded-lg px-2 py-1 transition cursor-pointer ${
                  rate === spd ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {spd === 1 ? '1.0x' : `${spd}x`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setLoop((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              loop
                ? 'border-sky-500 bg-sky-100 text-sky-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
            title={t.dictationLoopTitle}
          >
            <Repeat className="h-3.5 w-3.5" />
            <span>{t.dictationLoop}</span>
          </button>
        </div>
      </div>

      {/* Play button + visual progress bar */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={playing ? stopPlayback : playSegment}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition cursor-pointer shrink-0 ${
            playing
              ? 'bg-rose-600 hover:bg-rose-700'
              : 'bg-sky-600 hover:bg-sky-700'
          }`}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : playing ? (
            <Square className="h-4 w-4 fill-current" />
          ) : (
            <Play className="h-4 w-4 fill-current" />
          )}
          <span>{playing ? t.audioStop : t.dictationPlaySentence}</span>
        </button>

        <button
          type="button"
          onClick={playSegment}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer shrink-0"
          title={t.dictationReplay}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t.dictationReplay}</span>
        </button>

        <div className="flex-1 h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-600 transition-[width] duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {missingError && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <span>{t.dictationAudioMissing(audioMeta.audioFile)}</span>
        </div>
      )}
    </div>
  );
};

// Compact replay button for SessionReview / HistoryView
export const SegmentReplayButton: React.FC<{ audioMeta: AudioMeta }> = ({ audioMeta }) => {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(false);
  const rafRef = useRef<number | null>(null);

  const segStart = Math.max(0, (audioMeta.startSec || 0) - PAD_START);
  const segEnd = Math.max(segStart + 0.4, (audioMeta.endSec || 0) + PAD_END);

  const stop = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sharedAudioEl) sharedAudioEl.pause();
    setPlaying(false);
  }, []);

  const play = useCallback(() => {
    stop();
    const audio = getSharedAudio(audioMeta.audioFile);
    audio.playbackRate = 1;
    const go = () => {
      try {
        audio.currentTime = segStart;
      } catch {
        // ignore
      }
      audio.play().then(() => {
        setPlaying(true);
        const tick = () => {
          if (!sharedAudioEl || sharedAudioEl.paused || sharedAudioEl.currentTime >= segEnd) {
            if (sharedAudioEl && sharedAudioEl.currentTime >= segEnd) sharedAudioEl.pause();
            setPlaying(false);
            return;
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }).catch(() => setPlaying(false));
    };
    if (audio.readyState >= 1) go();
    else audio.addEventListener('loadedmetadata', go, { once: true });
  }, [audioMeta.audioFile, segEnd, segStart, stop]);

  useEffect(() => () => stop(), [stop]);

  return (
    <button
      type="button"
      onClick={playing ? stop : play}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
        playing
          ? 'border-rose-300 bg-rose-50 text-rose-700'
          : 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100'
      }`}
    >
      {playing ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
      <span>{playing ? t.audioStop : t.dictationPlaySentence}</span>
    </button>
  );
};
