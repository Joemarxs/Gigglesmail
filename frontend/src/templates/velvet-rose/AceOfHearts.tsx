import { motion } from 'framer-motion';
export function AceOfHearts({ letter = 'A' }: { letter?: string }) {
  return (
    <motion.div
      className="relative mx-auto w-[clamp(140px,40vw,200px)]"
      style={{
        aspectRatio: '200 / 290',
        perspective: 800
      }}
      initial={{
        opacity: 0,
        y: 40,
        rotateY: -8
      }}
      animate={{
        opacity: 1,
        y: 0,
        rotateY: -4
      }}
      transition={{
        duration: 1.2,
        delay: 0.5,
        ease: 'easeOut'
      }}>

      <div
        className="relative w-full h-full rounded-xl overflow-hidden"
        style={{
          background:
          'linear-gradient(145deg, #faf8f0 0%, #f0e8d8 50%, #e8dcc8 100%)',
          boxShadow: `
            0 8px 32px rgba(40, 10, 5, 0.35),
            0 2px 8px rgba(40, 10, 5, 0.2),
            inset 0 1px 0 rgba(255, 255, 255, 0.6),
            inset 0 -1px 0 rgba(0, 0, 0, 0.05)
          `,
          transform: 'rotateY(-4deg) rotateX(2deg) rotateZ(-3deg)',
          transformStyle: 'preserve-3d'
        }}>

        {/* Gold border */}
        <div
          className="absolute inset-0 rounded-xl pointer-events-none"
          style={{
            border: '2px solid transparent',
            borderImage:
            'linear-gradient(135deg, #c9a84c, #e8d48b, #c9a84c, #a07c2a) 1',
            borderRadius: 12
          }} />

        <div
          className="absolute rounded-xl pointer-events-none"
          style={{
            inset: 3,
            border: '1px solid rgba(201, 168, 76, 0.3)',
            borderRadius: 10
          }} />


        {/* Top-left corner */}
        <div className="absolute top-3 left-3 flex flex-col items-center">
          <span
            className="font-serif-display text-2xl font-bold leading-none"
            style={{
              color: '#8b1a2b'
            }}>

            {letter}
          </span>
          <svg width="14" height="14" viewBox="0 0 24 24" className="mt-0.5">
            <path
              d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              fill="#8b1a2b" />

          </svg>
        </div>

        {/* Bottom-right corner (inverted) */}
        <div
          className="absolute bottom-3 right-3 flex flex-col items-center"
          style={{
            transform: 'rotate(180deg)'
          }}>

          <span
            className="font-serif-display text-2xl font-bold leading-none"
            style={{
              color: '#8b1a2b'
            }}>

            {letter}
          </span>
          <svg width="14" height="14" viewBox="0 0 24 24" className="mt-0.5">
            <path
              d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              fill="#8b1a2b" />

          </svg>
        </div>

        {/* Center heart - large */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative">
            <svg
              width="80"
              height="80"
              viewBox="0 0 24 24"
              style={{
                filter: 'drop-shadow(0 2px 4px rgba(139, 26, 43, 0.3))'
              }}>

              <defs>
                <linearGradient
                  id="heartGrad"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%">

                  <stop offset="0%" stopColor="#c94060" />
                  <stop offset="50%" stopColor="#8b1a2b" />
                  <stop offset="100%" stopColor="#6a1020" />
                </linearGradient>
              </defs>
              <path
                d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                fill="url(#heartGrad)" />

              {/* Highlight on heart */}
              <path
                d="M8 6.5C8 6.5 6 7 5.5 9.5"
                stroke="rgba(255,255,255,0.3)"
                strokeWidth="0.8"
                strokeLinecap="round"
                fill="none" />

            </svg>
            {/* Embossed A in center of heart */}
            <span
              className="absolute inset-0 flex items-center justify-center font-serif-display text-xl font-bold"
              style={{
                color: 'rgba(255, 220, 220, 0.5)',
                textShadow: '0 1px 1px rgba(0,0,0,0.2)',
                paddingBottom: 6
              }}>

              {letter}
            </span>
          </div>
        </div>

        {/* Decorative corner flourishes */}
        <svg
          className="absolute top-6 right-3 opacity-20"
          width="30"
          height="30"
          viewBox="0 0 30 30">

          <path
            d="M0 30 Q15 15 30 0"
            stroke="#8b1a2b"
            strokeWidth="0.5"
            fill="none" />

          <path
            d="M5 30 Q15 20 30 5"
            stroke="#8b1a2b"
            strokeWidth="0.3"
            fill="none" />

        </svg>
        <svg
          className="absolute bottom-6 left-3 opacity-20"
          width="30"
          height="30"
          viewBox="0 0 30 30"
          style={{
            transform: 'rotate(180deg)'
          }}>

          <path
            d="M0 30 Q15 15 30 0"
            stroke="#8b1a2b"
            strokeWidth="0.5"
            fill="none" />

          <path
            d="M5 30 Q15 20 30 5"
            stroke="#8b1a2b"
            strokeWidth="0.3"
            fill="none" />

        </svg>

        {/* Paper texture overlay */}
        <div
          className="absolute inset-0 rounded-xl pointer-events-none parchment-texture"
          style={{
            opacity: 0.5
          }} />

      </div>
    </motion.div>);

}