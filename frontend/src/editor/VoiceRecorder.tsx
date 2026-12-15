import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square, Trash2, Upload } from 'lucide-react';
import { uploadMedia } from '../lib/api';

const MAX_SECONDS = 120;

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const type of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

interface VoiceRecorderProps {
  currentUrl: string | null;
  onUploaded: (assetId: number, url: string) => void;
  onRemove: () => void;
}

export function VoiceRecorder({ currentUrl, onUploaded, onRemove }: VoiceRecorderProps) {
  const [state, setState] = useState<'idle' | 'recording' | 'uploading'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<number>();
  const fileInput = useRef<HTMLInputElement>(null);
  const supported = pickMime() !== null && !!navigator.mediaDevices?.getUserMedia;

  useEffect(() => () => {
    window.clearInterval(timer.current);
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  const upload = async (blob: Blob, filename: string) => {
    setState('uploading');
    setError(null);
    try {
      const asset = await uploadMedia('voice', blob, filename);
      onUploaded(asset.id, asset.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setState('idle');
    }
  };

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mime = pickMime() || undefined;
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        window.clearInterval(timer.current);
        const type = rec.mimeType || 'audio/webm';
        const blob = new Blob(chunks.current, { type });
        const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        if (blob.size < 1500) {
          setState('idle');
          setError('That recording was too short. Hold on a little longer.');
          return;
        }
        upload(blob, `voice-note.${ext}`);
      };
      recorder.current = rec;
      rec.start(250);
      setSeconds(0);
      setState('recording');
      timer.current = window.setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= MAX_SECONDS) rec.state === 'recording' && rec.stop();
          return s + 1;
        });
      }, 1000);
    } catch {
      setError('Microphone access was blocked. Allow it in your browser settings, or upload a recording instead.');
    }
  };

  const stop = () => {
    if (recorder.current?.state === 'recording') recorder.current.stop();
  };

  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-3">
      {currentUrl && state === 'idle' && (
        <div className="flex items-center gap-3 rounded-md bg-airmail-sheet border border-airmail-line p-2.5">
          <audio src={currentUrl} controls className="h-9 flex-1 min-w-0" />
          <button type="button" onClick={onRemove} className="p-2 rounded-md text-stamp hover:bg-stamp-tint" aria-label="Remove voice note">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {state === 'recording' ? (
          <button type="button" onClick={stop}
            className="inline-flex items-center gap-2 rounded-md bg-stamp px-4 h-10 text-sm font-semibold text-white">
            <Square className="w-4 h-4 fill-current" /> Stop ({clock})
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
          </button>
        ) : (
          supported && (
            <button type="button" onClick={start} disabled={state === 'uploading'}
              className="inline-flex items-center gap-2 rounded-md bg-ink px-4 h-10 text-sm font-semibold text-white hover:bg-ink-soft disabled:opacity-50">
              {state === 'uploading' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
              {state === 'uploading' ? 'Saving…' : currentUrl ? 'Record again' : 'Record a voice note'}
            </button>
          )
        )}
        <input ref={fileInput} type="file" accept="audio/*" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f, f.name); e.target.value = ''; }} />
        {state !== 'recording' && (
          <button type="button" onClick={() => fileInput.current?.click()} disabled={state === 'uploading'}
            className="inline-flex items-center gap-2 rounded-md border border-ink/20 px-3 h-10 text-sm font-semibold text-ink-soft hover:text-ink disabled:opacity-50">
            <Upload className="w-4 h-4" /> Upload a recording
          </button>
        )}
      </div>
      {state === 'recording' && <p className="text-xs text-ink-faint">Recording stops by itself at 2 minutes.</p>}
      {error && <p className="text-xs text-stamp font-medium">{error}</p>}
    </div>
  );
}
