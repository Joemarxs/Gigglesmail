import { forwardRef } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'ink' | 'outline' | 'ghost';
const base = 'inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed select-none';
const variants: Record<Variant, string> = {
  primary: 'bg-stamp text-white hover:bg-stamp-dark',
  ink: 'bg-ink text-white hover:bg-ink-soft',
  outline: 'border-2 border-ink text-ink hover:bg-ink hover:text-white',
  ghost: 'text-ink hover:bg-ink/5',
};
const sizes = { sm: 'h-9 px-3 text-sm', md: 'h-11 px-5 text-[15px]', lg: 'h-13 px-7 text-base py-3.5' };

export function buttonClass(variant: Variant = 'primary', size: keyof typeof sizes = 'md', extra = '') {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: keyof typeof sizes;
  busy?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', busy, className = '', children, disabled, ...rest }, ref) {
  return (
    <button ref={ref} className={buttonClass(variant, size, className)} disabled={disabled || busy} {...rest}>
      {busy && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
});

export function ButtonLink({ variant = 'primary', size = 'md', className = '', ...rest }: LinkProps & { variant?: Variant; size?: keyof typeof sizes }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />;
}

export const inputClass =
  'w-full rounded-md border border-airmail-line bg-white px-3 py-2.5 text-[15px] text-ink placeholder:text-ink-faint focus:outline-none focus:border-post focus:ring-2 focus:ring-post/20';

export function Field({ label, help, error, children, htmlFor }: { label: string; help?: string; error?: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-ink">{label}</label>
      {children}
      {help && !error && <p className="text-xs text-ink-faint leading-snug">{help}</p>}
      {error && <p className="text-xs text-stamp font-medium">{error}</p>}
    </div>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error' | 'success'; children: React.ReactNode }) {
  const tones = {
    info: 'bg-post-tint text-ink border-post/20',
    error: 'bg-stamp-tint text-stamp-dark border-stamp/20',
    success: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  };
  return <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border px-4 py-3 text-sm ${tones[tone]}`}>{children}</div>;
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 opacity-70" role="status">
      <Loader2 className="w-5 h-5 animate-spin" /> <span className="text-sm">{label}</span>
    </div>
  );
}

export function TokenChip({ value, className = '' }: { value: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-white text-ink border border-airmail-line pl-1 pr-3 py-0.5 text-sm font-semibold ${className}`}>
      <span className="grid place-items-center w-6 h-6 rounded-full bg-seal text-ink text-[11px] font-bold" aria-hidden>T</span>
      {value} {value === 1 ? 'token' : 'tokens'}
    </span>
  );
}
