import React, { useEffect, useState } from 'react';
import { Volume2, Square, Turtle } from 'lucide-react';
import { isSpeechSupported, speakEnglish, subscribeSpeech } from '../speech';
import { useI18n } from '../i18n';

interface AudioButtonProps {
  text: string;
  audioId: string;
  label?: string;
  showSlow?: boolean;
  compact?: boolean;
  variant?: 'default' | 'subtle' | 'emerald';
}

export const AudioButton: React.FC<AudioButtonProps> = ({
  text,
  audioId,
  label,
  showSlow = false,
  compact = false,
  variant = 'default',
}) => {
  const { t } = useI18n();
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  useEffect(() => subscribeSpeech(setSpeakingId), []);

  if (!isSpeechSupported() || !text.trim()) return null;

  const normalId = `${audioId}:normal`;
  const slowId = `${audioId}:slow`;
  const isPlayingNormal = speakingId === normalId;
  const isPlayingSlow = speakingId === slowId;

  const variantCls =
    variant === 'emerald'
      ? isPlayingNormal
        ? 'bg-emerald-600 text-white border-emerald-600'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
      : variant === 'subtle'
      ? isPlayingNormal
        ? 'bg-indigo-600 text-white border-indigo-600'
        : 'bg-white text-slate-500 border-slate-200 hover:text-indigo-600 hover:border-indigo-300'
      : isPlayingNormal
      ? 'bg-indigo-600 text-white border-indigo-600'
      : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100';

  if (compact) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          speakEnglish(text, normalId, 0.96);
        }}
        title={isPlayingNormal ? t.audioStop : label || t.audioPlay}
        aria-label={isPlayingNormal ? t.audioStop : label || t.audioPlay}
        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition cursor-pointer ${variantCls}`}
      >
        {isPlayingNormal ? (
          <Square className="h-3 w-3 fill-current" />
        ) : (
          <Volume2 className="h-3.5 w-3.5" />
        )}
      </button>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          speakEnglish(text, normalId, 0.96);
        }}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${variantCls}`}
      >
        {isPlayingNormal ? (
          <>
            <Square className="h-3 w-3 fill-current animate-pulse" />
            <span>{t.audioStop}</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3.5 w-3.5" />
            <span>{label || t.audioPlay}</span>
          </>
        )}
      </button>

      {showSlow && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            speakEnglish(text, slowId, 0.72);
          }}
          title={t.audioSlow}
          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            isPlayingSlow
              ? 'bg-amber-500 text-white border-amber-500'
              : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300 hover:text-amber-700'
          }`}
        >
          {isPlayingSlow ? (
            <Square className="h-3 w-3 fill-current animate-pulse" />
          ) : (
            <Turtle className="h-3.5 w-3.5" />
          )}
          <span>0.75x</span>
        </button>
      )}
    </div>
  );
};
