import { forwardRef } from 'react';

interface PhoneFrameProps {
  src: string;
  title: string;
  className?: string;
  onLoad?: () => void;
}

/** A phone-shaped frame around an iframe so templates (which use full-screen layouts) preview at real size. */
export const PhoneFrame = forwardRef<HTMLIFrameElement, PhoneFrameProps>(function PhoneFrame({ src, title, className = '', onLoad }, ref) {
  return (
    <div className={`relative rounded-[42px] bg-ink p-[10px] shadow-[0_30px_60px_-20px_rgba(20,33,61,0.55)] ${className}`}>
      <div className="absolute top-[18px] left-1/2 -translate-x-1/2 w-20 h-5 rounded-full bg-ink z-10" aria-hidden />
      <div className="relative overflow-hidden rounded-[32px] bg-white aspect-[9/19]">
        <iframe ref={ref} src={src} title={title} onLoad={onLoad} className="absolute inset-0 w-full h-full border-0"
          allow="autoplay" />
      </div>
    </div>
  );
});
