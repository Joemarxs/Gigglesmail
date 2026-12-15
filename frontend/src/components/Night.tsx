import type { CSSProperties, ReactNode } from 'react';

/** The dark page every screen sits on. Content goes on <Paper> sheets, like letters on a desk. */
export function NightPage({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`relative bg-[#0A0F1E] text-white min-h-[calc(100svh-4rem)] overflow-x-clip ${className}`}>{children}</div>;
}

/** A photo along the top of a page that fades into the night. */
export function Backdrop({ src, pos = 'center', className = 'h-[360px] sm:h-[440px]', dim = 0.35 }: { src: string; pos?: string; className?: string; dim?: number }) {
  return (
    <div aria-hidden className={`absolute inset-x-0 top-0 pointer-events-none ${className}`}>
      <img src={src} alt="" className="w-full h-full object-cover" style={{ objectPosition: pos }} />
      <div className="absolute inset-0" style={{ background: `linear-gradient(to bottom, rgba(10,15,30,${dim}) 0%, rgba(10,15,30,${dim + 0.1}) 55%, #0A0F1E 100%)` }} />
    </div>
  );
}

export function Paper({ children, className = '', tilt = 0, style }: { children: ReactNode; className?: string; tilt?: number; style?: CSSProperties }) {
  return <div className={`paper-sheet ${className}`} style={{ transform: tilt ? `rotate(${tilt}deg)` : undefined, ...style }}>{children}</div>;
}

export function PageTitle({ title, note, className = '' }: { title: string; note?: string; className?: string }) {
  return (
    <div className={className}>
      <h1 className="font-serif-elegant italic font-semibold text-[clamp(44px,7vw,80px)] leading-[0.95] tracking-tight">{title}</h1>
      {note && <p className="font-hand text-3xl text-[#F4C77E] mt-2">{note}</p>}
    </div>
  );
}
