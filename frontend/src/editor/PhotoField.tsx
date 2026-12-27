import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { uploadMedia } from '../lib/api';
import { inputClass } from '../components/ui';

interface Photo { url: string; caption: string }
// 
export function PhotoField({ value, onChange, max }: { value: Photo[]; onChange: (v: Photo[]) => void; max: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    const room = max - value.length;
    const picked = Array.from(files).slice(0, room);
    if (files.length > room) setError(`Only ${max} photos fit, so ${files.length - room} were left out.`);
    setBusy(picked.length);
    let next = [...value];
    for (const file of picked) {
      try {
        const asset = await uploadMedia('photo', file, file.name);
        next = [...next, { url: asset.url, caption: '' }];
        onChange(next);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy((b) => b - 1);
      }
    }
    if (input.current) input.current.value = '';
  };

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {value.map((photo, i) => (
            <li key={photo.url + i} className="space-y-1.5">
              <div className="relative aspect-[3/4] rounded-md overflow-hidden bg-airmail-paper">
                <img src={photo.url} alt="" className="w-full h-full object-cover" />
                <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))}
                  className="absolute top-1.5 right-1.5 p-1 rounded-full bg-white/90 text-stamp shadow" aria-label={`Remove photo ${i + 1}`}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input aria-label={`Caption for photo ${i + 1}`} placeholder="Caption (optional)" className={`${inputClass} !py-1.5 !text-sm`}
                value={photo.caption} onChange={(e) => onChange(value.map((p, j) => (j === i ? { ...p, caption: e.target.value } : p)))} />
            </li>
          ))}
        </ul>
      )}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(e) => addFiles(e.target.files)} />
      <button type="button" onClick={() => input.current?.click()} disabled={value.length >= max || busy > 0}
        className="inline-flex items-center gap-2 rounded-md border border-dashed border-ink/25 px-3 py-2 text-sm font-semibold text-ink-soft hover:border-post hover:text-post disabled:opacity-40">
        {busy > 0 ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}
        {busy > 0 ? `Uploading ${busy}…` : 'Add photos'}
      </button>
      {error && <p className="text-xs text-stamp font-medium">{error}</p>}
    </div>
  );
}
