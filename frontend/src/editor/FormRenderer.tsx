import { SealPicker } from './SealPicker';
import { useRef } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { inputClass } from '../components/ui';
import { renameEverywhere, type Field, type FieldSection, type SubField } from '../templates/registry';
import { PhotoField } from './PhotoField';

type Content = Record<string, unknown>;

interface FormRendererProps {
  sections: FieldSection[];
  content: Content;
  onChange: (next: Content) => void;
}

function move<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function ListControls({ index, length, onMove, onRemove, label }: { index: number; length: number; onMove: (to: number) => void; onRemove: () => void; label: string }) {
  const btn = 'p-1.5 rounded hover:bg-airmail-paper disabled:opacity-30 disabled:hover:bg-transparent';
  return (
    <div className="flex items-center gap-0.5 text-ink-soft">
      <button type="button" className={btn} disabled={index === 0} onClick={() => onMove(index - 1)} aria-label={`Move ${label} up`}><ArrowUp className="w-4 h-4" /></button>
      <button type="button" className={btn} disabled={index === length - 1} onClick={() => onMove(index + 1)} aria-label={`Move ${label} down`}><ArrowDown className="w-4 h-4" /></button>
      <button type="button" className={`${btn} text-stamp hover:bg-stamp-tint`} onClick={onRemove} aria-label={`Remove ${label}`}><X className="w-4 h-4" /></button>
    </div>
  );
}

function AddButton({ onClick, label, disabled }: { onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-ink/25 px-3 py-2 text-sm font-semibold text-ink-soft hover:border-post hover:text-post disabled:opacity-40">
      <Plus className="w-4 h-4" /> {label}
    </button>
  );
}

function SubInput({ field, value, onChange, id }: { field: SubField; value: string; onChange: (v: string) => void; id: string }) {
  if (field.kind === 'textarea') {
    return <textarea id={id} rows={3} className={inputClass} value={value} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />;
  }
  if (field.kind === 'select') {
    return (
      <select id={id} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
        {field.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  return <input id={id} className={inputClass} value={value} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />;
}

function FieldInput({ field, content, onChange }: { field: Field; content: Content; onChange: (next: Content) => void }) {
  const value = content[field.key];
  const set = (v: unknown) => onChange({ ...content, [field.key]: v });
  const id = `f-${field.key}`;
  const renameFrom = useRef<string>('');

  const label = <label htmlFor={id} className="block text-sm font-semibold text-ink">{field.label}</label>;
  const help = 'help' in field && field.help ? <p className="text-xs text-ink-faint leading-snug">{field.help}</p> : null;

  switch (field.kind) {
    case 'text':
      return (
        <div className="space-y-1.5">
          {label}
          <input id={id} className={inputClass} maxLength={field.max} value={(value as string) ?? ''}
            onFocus={() => { renameFrom.current = (value as string) ?? ''; }}
            onChange={(e) => set(e.target.value)}
            onBlur={(e) => {
              const to = e.target.value.trim();
              if (field.renames && renameFrom.current && to && renameFrom.current !== to) {
                onChange({ ...renameEverywhere(content, renameFrom.current, to), [field.key]: to });
              }
            }} />
          {help}
        </div>
      );
    case 'textarea':
      return (
        <div className="space-y-1.5">
          {label}
          <textarea id={id} rows={field.rows || 3} className={inputClass} value={(value as string) ?? ''} onChange={(e) => set(e.target.value)} />
          {help}
        </div>
      );
    case 'seal':
      return (
        <div className="space-y-1.5">
          <span className="block text-sm font-semibold text-ink">{field.label}</span>
          <SealPicker color={(content.sealColor as string) || 'crimson'} mark={(content.sealMark as string) || 'heart'} initial={(content.sealInitial as string) || ''}
            onChange={(next) => onChange({ ...content, ...next })} />
        </div>
      );
    case 'select':
      return (
        <div className="space-y-1.5">
          {label}
          {help}
          <select id={id} className={inputClass} value={(value as string) ?? ''} onChange={(e) => set(e.target.value)}>
            {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      );
    case 'toggle':
      return (
        <label className="flex items-center gap-3 cursor-pointer select-none">
          <input type="checkbox" className="w-5 h-5 accent-[#1F3FA0]" checked={!!value} onChange={(e) => set(e.target.checked)} />
          <span className="text-sm font-semibold">{field.label}</span>
        </label>
      );
    case 'textList': {
      const list = (Array.isArray(value) ? value : []) as string[];
      return (
        <fieldset className="space-y-2">
          <legend className="block text-sm font-semibold text-ink mb-1.5">{field.label}</legend>
          {help}
          {list.map((item, i) => (
            <div key={i} className="flex gap-2 items-start">
              {field.rows && field.rows > 1 ? (
                <textarea aria-label={`${field.itemLabel} ${i + 1}`} rows={field.rows} className={inputClass} value={item}
                  onChange={(e) => set(list.map((x, j) => (j === i ? e.target.value : x)))} />
              ) : (
                <input aria-label={`${field.itemLabel} ${i + 1}`} className={inputClass} value={item}
                  onChange={(e) => set(list.map((x, j) => (j === i ? e.target.value : x)))} />
              )}
              <ListControls index={i} length={list.length} label={`${field.itemLabel.toLowerCase()} ${i + 1}`}
                onMove={(to) => set(move(list, i, to))} onRemove={() => set(list.filter((_, j) => j !== i))} />
            </div>
          ))}
          <AddButton label={`Add ${field.itemLabel.toLowerCase()}`} disabled={list.length >= field.max} onClick={() => set([...list, ''])} />
        </fieldset>
      );
    }
    case 'objectList': {
      const list = (Array.isArray(value) ? value : []) as Record<string, string>[];
      const blank = Object.fromEntries(field.fields.map((f) => [f.key, f.kind === 'select' ? f.options?.[0]?.value ?? '' : '']));
      return (
        <fieldset className="space-y-3">
          <legend className="block text-sm font-semibold text-ink mb-1.5">{field.label}</legend>
          {help}
          {list.map((item, i) => (
            <div key={i} className="rounded-md border border-airmail-line bg-airmail-sheet p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-faint">{field.itemLabel} {i + 1}</span>
                <ListControls index={i} length={list.length} label={`${field.itemLabel.toLowerCase()} ${i + 1}`}
                  onMove={(to) => set(move(list, i, to))} onRemove={() => set(list.filter((_, j) => j !== i))} />
              </div>
              {field.fields.map((sub) => {
                const subId = `${id}-${i}-${sub.key}`;
                return (
                  <div key={sub.key} className="space-y-1">
                    <label htmlFor={subId} className="block text-xs font-semibold text-ink-soft">{sub.label}</label>
                    <SubInput id={subId} field={sub} value={item[sub.key] ?? ''}
                      onChange={(v) => set(list.map((x, j) => (j === i ? { ...x, [sub.key]: v } : x)))} />
                  </div>
                );
              })}
            </div>
          ))}
          <AddButton label={`Add ${field.itemLabel.toLowerCase()}`} disabled={list.length >= field.max} onClick={() => set([...list, blank])} />
        </fieldset>
      );
    }
    case 'choice':
      return (
        <fieldset className="space-y-2">
          <legend className="block text-sm font-semibold text-ink mb-1.5">{field.label}</legend>
          {help}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {field.options.map((o) => {
              const on = ((value as string) || field.options[0]?.value) === o.value;
              return (
                <button key={o.value} type="button" onClick={() => set(o.value)} aria-pressed={on}
                  className={`overflow-hidden rounded-lg border-2 text-left transition ${on ? 'border-post shadow-md' : 'border-transparent ring-1 ring-ink/15 hover:ring-ink/40'}`}>
                  <img src={o.image} alt="" className="w-full aspect-[4/3] object-cover" loading="lazy" />
                  <span className="block px-2.5 py-1.5 text-xs font-semibold text-ink">{o.label}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      );
    case 'photos':
      return (
        <div className="space-y-1.5">
          <span className="block text-sm font-semibold text-ink">{field.label}</span>
          {help}
          <PhotoField max={field.max} value={(Array.isArray(value) ? value : []) as { url: string; caption: string }[]} onChange={set} />
        </div>
      );
  }
}

export function FormRenderer({ sections, content, onChange }: FormRendererProps) {
  return (
    <div className="space-y-4">
      {sections.map((section, i) => (
        <details key={section.title} open={i < 2} className="group rounded-lg border border-airmail-line bg-white">
          <summary className="flex items-center justify-between cursor-pointer list-none px-5 py-4 font-display text-lg font-bold">
            {section.title}
            <span className="text-ink-faint text-sm font-normal group-open:hidden">Show</span>
            <span className="text-ink-faint text-sm font-normal hidden group-open:inline">Hide</span>
          </summary>
          <div className="px-5 pb-5 space-y-5">
            {section.fields.map((field) => (
              <FieldInput key={field.key} field={field} content={content} onChange={onChange} />
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}
