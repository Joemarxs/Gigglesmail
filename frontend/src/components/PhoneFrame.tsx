import { forwardRef, useState } from 'react';

interface PhoneFrameProps {
  src: string;
  title: string;
  className?: string;
  onLoad?: () => void;
  /** On phones the sample sits behind a tap-to-try cover, so swiping over it scrolls the page instead of the sample. */
  tapToTry?: boolean;
}

/** A phone-shaped frame around an iframe so templates (which use full-screen layouts) preview at real size. */
export const PhoneFrame = forwardRef<HTMLIFrameElement, PhoneFrameProps>(function PhoneFrame({ src, title, className = '', onLoad, tapToTry = false }, ref) {
  const [live, setLive] = useState(false);
  return (
    <div className={`relative rounded-[42px] bg-ink p-[10px] shadow-[0_30px_60px_-20px_rgba(20,33,61,0.55)] ${className}`}>
      <div className="absolute top-[18px] left-1/2 -translate-x-1/2 w-20 h-5 rounded-full bg-ink z-10" aria-hidden />
      <div className="relative overflow-hidden rounded-[32px] bg-white aspect-[9/19]">
        <iframe ref={ref} src={src} title={title} onLoad={onLoad} className="absolute inset-0 w-full h-full border-0"
          allow="autoplay" />
        {tapToTry && !live && (
          <button type="button" onClick={() => setLive(true)} aria-label="Try the sample"
            className="md:hidden absolute inset-0 z-20 grid place-items-end justify-center pb-8 bg-transparent" style={{ touchAction: 'pan-y' }}>
            <span className="rounded-full bg-[#F4C77E] text-[#0A0F1E] font-semibold px-5 py-2.5 shadow-lg">Tap to try it</span>
          </button>
        )}
        {tapToTry && live && (
          <button type="button" onClick={() => setLive(false)}
            className="md:hidden absolute top-3 right-3 z-20 rounded-full bg-black/60 text-white text-xs font-semibold px-3 py-1.5 backdrop-blur">Done</button>
        )}
      </div>
    </div>
  );
});
