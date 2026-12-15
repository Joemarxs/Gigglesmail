import { Seal, SEAL_COLORS, SEAL_MARKS } from '../templates/shared/seals';

interface Props {
  color: string; mark: string; initial: string;
  onChange: (next: { sealColor: string; sealMark: string; sealInitial: string }) => void;
}

/** Visual seal chooser: pick a wax colour, a mark, and a letter for the monogram. */
export function SealPicker({ color, mark, initial, onChange }: Props) {
  const set = (patch: Partial<{ sealColor: string; sealMark: string; sealInitial: string }>) =>
    onChange({ sealColor: color, sealMark: mark, sealInitial: initial, ...patch });
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-lg bg-airmail-sheet border border-airmail-line p-3">
        <Seal sealColor={color} sealMark={mark} sealInitial={initial} size={84} className="drop-shadow-md" />
        <p className="text-sm text-ink-soft leading-snug">This is the seal your recipient will break to open the card.</p>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold text-ink mb-2">Wax colour</legend>
        <div className="grid grid-cols-5 gap-2">
          {SEAL_COLORS.map((c) => (
            <button key={c.value} type="button" onClick={() => set({ sealColor: c.value })} aria-pressed={color === c.value} aria-label={c.label} title={c.label}
              className={`rounded-lg p-1 border-2 transition-colors ${color === c.value ? 'border-post bg-post-tint' : 'border-transparent hover:border-airmail-line'}`}>
              <Seal sealColor={c.value} sealMark={mark} sealInitial={initial} size="100%" />
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold text-ink mb-2">Mark pressed into the wax</legend>
        <div className="grid grid-cols-6 gap-2">
          {SEAL_MARKS.map((m) => (
            <button key={m.value} type="button" onClick={() => set({ sealMark: m.value })} aria-pressed={mark === m.value} aria-label={m.label} title={m.label}
              className={`rounded-lg p-1 border-2 transition-colors ${mark === m.value ? 'border-post bg-post-tint' : 'border-transparent hover:border-airmail-line'}`}>
              <Seal sealColor={color} sealMark={m.value} sealInitial={initial} size="100%" />
            </button>
          ))}
        </div>
      </fieldset>
      {mark === 'initial' && (
        <div className="space-y-1.5">
          <label htmlFor="seal-initial" className="block text-sm font-semibold text-ink">Letter or initials (1 to 2)</label>
          <input id="seal-initial" maxLength={2} value={initial} onChange={(e) => set({ sealInitial: e.target.value })}
            className="w-24 rounded-md border border-airmail-line bg-white px-3 py-2.5 text-lg text-ink focus:outline-none focus:border-post focus:ring-2 focus:ring-post/20" placeholder="D" />
        </div>
      )}
    </div>
  );
}
