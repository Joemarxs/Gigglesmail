import { motion } from 'framer-motion'
import { Seal, type SealChoice } from '../shared/seals';
interface EnvelopeProps {
  onClick: () => void
  isOpening: boolean
  hint: string
  seal?: SealChoice
}
export function Envelope({ onClick, isOpening, hint, seal }: EnvelopeProps) {
  return (
    <motion.div
      className="relative cursor-pointer w-[min(380px,85vw)] aspect-[380/260]"
      onClick={!isOpening ? onClick : undefined}
      whileHover={
        !isOpening
          ? {
              scale: 1.02,
              y: -4,
            }
          : undefined
      }
      transition={{
        type: 'spring',
        stiffness: 200,
        damping: 20,
      }}
      role="button"
      tabIndex={0}
      aria-label="Click to open the love letter"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          if (!isOpening) onClick()
        }
      }}
    >
      {/* Envelope shadow on velvet */}
      <div
        className="absolute -bottom-4 left-4 right-4 h-8 rounded-full"
        style={{
          background:
            'radial-gradient(ellipse, rgba(0,0,0,0.35) 0%, transparent 70%)',
          filter: 'blur(8px)',
        }}
      />

      {/* Main envelope body */}
      <motion.div
        className="absolute inset-0 rounded-sm overflow-hidden"
        style={{
          background:
            'linear-gradient(170deg, #f5ead6 0%, #efe0c6 40%, #e8d8b8 100%)',
          boxShadow: `
            0 8px 30px rgba(30, 5, 0, 0.3),
            0 2px 8px rgba(30, 5, 0, 0.15),
            inset 0 1px 0 rgba(255, 255, 255, 0.5)
          `,
        }}
        animate={
          isOpening
            ? {
                opacity: 0,
                scale: 0.9,
                y: 20,
              }
            : {}
        }
        transition={{
          duration: 0.8,
          delay: 0.6,
        }}
      >
        {/* Paper fiber texture */}
        <div
          className="absolute inset-0 parchment-texture"
          style={{
            opacity: 0.6,
          }}
        />

        {/* Gold edge - top */}
        <div
          className="absolute top-0 left-0 right-0 h-[2px]"
          style={{
            background:
              'linear-gradient(90deg, transparent, #c9a84c, #e8d48b, #c9a84c, transparent)',
          }}
        />
        {/* Gold edge - bottom */}
        <div
          className="absolute bottom-0 left-0 right-0 h-[2px]"
          style={{
            background:
              'linear-gradient(90deg, transparent, #c9a84c, #e8d48b, #c9a84c, transparent)',
          }}
        />
        {/* Gold edge - left */}
        <div
          className="absolute top-0 bottom-0 left-0 w-[2px]"
          style={{
            background:
              'linear-gradient(180deg, transparent, #c9a84c, #e8d48b, #c9a84c, transparent)',
          }}
        />
        {/* Gold edge - right */}
        <div
          className="absolute top-0 bottom-0 right-0 w-[2px]"
          style={{
            background:
              'linear-gradient(180deg, transparent, #c9a84c, #e8d48b, #c9a84c, transparent)',
          }}
        />

        {/* Envelope flap (triangle) */}
        <motion.div
          className="absolute top-0 left-0 right-0"
          style={{
            height: '50%',
            clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
            background:
              'linear-gradient(180deg, #efe0c6 0%, #e8d8b8 60%, #ddd0b0 100%)',
            boxShadow: 'inset 0 -2px 8px rgba(0,0,0,0.08)',
            transformOrigin: 'top center',
          }}
          animate={
            isOpening
              ? {
                  rotateX: -180,
                  opacity: 0,
                }
              : {}
          }
          transition={{
            duration: 0.6,
            ease: 'easeInOut',
          }}
        >
          <div
            className="absolute inset-0 parchment-texture"
            style={{
              opacity: 0.4,
            }}
          />
          {/* Fold line shadow */}
          <div
            className="absolute bottom-0 left-1/4 right-1/4 h-[1px]"
            style={{
              background:
                'linear-gradient(90deg, transparent, rgba(0,0,0,0.08), transparent)',
            }}
          />
        </motion.div>

        {/* Envelope bottom flap lines */}
        <div
          className="absolute bottom-0 left-0 right-0"
          style={{
            height: '45%',
            background:
              'linear-gradient(0deg, rgba(0,0,0,0.02) 0%, transparent 100%)',
          }}
        />

        {/* Diagonal fold lines */}
        <div
          className="absolute inset-0"
          style={{
            background: `
              linear-gradient(135deg, transparent 48%, rgba(0,0,0,0.03) 49%, rgba(0,0,0,0.03) 51%, transparent 52%),
              linear-gradient(225deg, transparent 48%, rgba(0,0,0,0.03) 49%, rgba(0,0,0,0.03) 51%, transparent 52%)
            `,
          }}
        />
      </motion.div>

      {/* Wax seal - centered */}
      <motion.div
        className="absolute z-10"
        style={{
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
        }}
        animate={
          isOpening
            ? {
                scale: 1.3,
                opacity: 0,
                rotate: 15,
              }
            : {}
        }
        transition={{
          duration: 0.5,
          delay: 0.1,
        }}
      >
        <div className="w-[clamp(45px,15vw,65px)] aspect-square">
          <Seal sealColor={seal?.sealColor || 'burgundy'} sealMark={seal?.sealMark || 'heart'} sealInitial={seal?.sealInitial} size={72} className="w-full h-full" />
        </div>
      </motion.div>

      {/* Feather tucked under seal */}
      <motion.div
        className="absolute z-[5]"
        style={{
          top: '28%',
          left: '55%',
          transform: 'rotate(-25deg)',
        }}
        animate={
          isOpening
            ? {
                x: 60,
                y: -40,
                opacity: 0,
                rotate: 15,
              }
            : {}
        }
        transition={{
          duration: 0.7,
          delay: 0.3,
        }}
      >
        <svg
          viewBox="0 0 120 40"
          fill="none"
          className="w-[clamp(50px,18vw,80px)]"
        >
          {/* Feather shaft */}
          <path
            d="M5 35 Q40 30 115 8"
            stroke="rgba(200, 190, 170, 0.8)"
            strokeWidth="1"
            fill="none"
          />
          {/* Feather barbs - left side */}
          <path
            d="M10 34 Q25 20 40 28 Q55 18 70 24 Q85 14 100 18 Q108 10 115 8"
            fill="rgba(255, 252, 245, 0.7)"
            stroke="rgba(220, 210, 190, 0.4)"
            strokeWidth="0.5"
          />
          {/* Feather barbs - right side */}
          <path
            d="M10 36 Q25 38 40 32 Q55 36 70 28 Q85 30 100 22 Q108 14 115 8"
            fill="rgba(255, 250, 240, 0.5)"
            stroke="rgba(220, 210, 190, 0.3)"
            strokeWidth="0.5"
          />
          {/* Fine detail lines */}
          <path
            d="M20 32 L30 26"
            stroke="rgba(200, 190, 170, 0.2)"
            strokeWidth="0.3"
          />
          <path
            d="M40 28 L50 22"
            stroke="rgba(200, 190, 170, 0.2)"
            strokeWidth="0.3"
          />
          <path
            d="M60 24 L70 18"
            stroke="rgba(200, 190, 170, 0.2)"
            strokeWidth="0.3"
          />
          <path
            d="M80 20 L90 14"
            stroke="rgba(200, 190, 170, 0.2)"
            strokeWidth="0.3"
          />
        </svg>
      </motion.div>

      {/* Hover hint text */}
      {!isOpening && (
        <motion.p
          className="absolute -bottom-8 sm:-bottom-10 left-0 right-0 text-center font-serif-elegant text-xs sm:text-sm tracking-widest"
          style={{
            color: 'rgba(201, 168, 76, 0.6)',
          }}
          animate={{
            opacity: [0.4, 0.8, 0.4],
          }}
          transition={{
            duration: 2.5,
            repeat: Infinity,
          }}
        >
          {hint}
        </motion.p>
      )}
    </motion.div>
  )
}
