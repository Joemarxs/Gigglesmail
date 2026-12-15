import React from 'react';
import { motion } from 'framer-motion';
export type Pose =
'idle' |
'waving' |
'tilting' |
'jumping' |
'dancing' |
'celebrating' |
'shocked';
interface CatHostProps {
  pose?: Pose;
  className?: string;
}
export function CatHost({ pose = 'idle', className = '' }: CatHostProps) {
  // Animation variants
  const bodyVariants = {
    idle: {
      scaleY: [1, 0.98, 1],
      transition: {
        repeat: Infinity,
        duration: 2
      }
    },
    waving: {
      scaleY: [1, 0.98, 1],
      transition: {
        repeat: Infinity,
        duration: 2
      }
    },
    tilting: {
      rotate: 15,
      transition: {
        type: 'spring',
        bounce: 0.5
      }
    },
    jumping: {
      y: [0, -40, 0],
      transition: {
        repeat: Infinity,
        duration: 0.6,
        ease: 'easeInOut'
      }
    },
    dancing: {
      rotate: [-10, 10, -10],
      transition: {
        repeat: Infinity,
        duration: 0.8,
        ease: 'easeInOut'
      }
    },
    celebrating: {
      y: [0, -30, 0],
      scale: [1, 1.05, 1],
      transition: {
        repeat: Infinity,
        duration: 0.5
      }
    },
    shocked: {
      scaleY: 1.1,
      scaleX: 0.9,
      y: -10,
      transition: {
        type: 'spring'
      }
    }
  };
  const rightPawVariants = {
    idle: {
      rotate: 0
    },
    waving: {
      rotate: [0, -40, 20, -40, 0],
      transition: {
        repeat: Infinity,
        duration: 1.5
      }
    },
    tilting: {
      rotate: 0
    },
    jumping: {
      y: [0, -10, 0],
      transition: {
        repeat: Infinity,
        duration: 0.6
      }
    },
    dancing: {
      y: [-10, 10, -10],
      transition: {
        repeat: Infinity,
        duration: 0.8
      }
    },
    celebrating: {
      rotate: -130,
      y: -20,
      x: 10
    },
    shocked: {
      rotate: 0
    }
  };
  const leftPawVariants = {
    idle: {
      rotate: 0
    },
    waving: {
      rotate: 0
    },
    tilting: {
      rotate: 0
    },
    jumping: {
      y: [0, -10, 0],
      transition: {
        repeat: Infinity,
        duration: 0.6
      }
    },
    dancing: {
      y: [10, -10, 10],
      transition: {
        repeat: Infinity,
        duration: 0.8
      }
    },
    celebrating: {
      rotate: 130,
      y: -20,
      x: -10
    },
    shocked: {
      rotate: 0
    }
  };
  const tailVariants = {
    idle: {
      rotate: [0, 10, 0],
      transition: {
        repeat: Infinity,
        duration: 3
      }
    },
    waving: {
      rotate: [0, 15, 0],
      transition: {
        repeat: Infinity,
        duration: 2
      }
    },
    tilting: {
      rotate: -20
    },
    jumping: {
      rotate: [0, -30, 0],
      transition: {
        repeat: Infinity,
        duration: 0.6
      }
    },
    dancing: {
      rotate: [20, -20, 20],
      transition: {
        repeat: Infinity,
        duration: 0.8
      }
    },
    celebrating: {
      rotate: [0, 40, 0],
      transition: {
        repeat: Infinity,
        duration: 0.5
      }
    },
    shocked: {
      rotate: -40,
      scaleY: 1.2
    }
  };
  const eyeVariants = {
    idle: {
      scaleY: [1, 1, 0.1, 1, 1],
      transition: {
        repeat: Infinity,
        duration: 4,
        times: [0, 0.45, 0.5, 0.55, 1]
      }
    },
    waving: {
      scaleY: [1, 1, 0.1, 1, 1],
      transition: {
        repeat: Infinity,
        duration: 3
      }
    },
    tilting: {
      scaleY: 1
    },
    jumping: {
      scaleY: 1
    },
    dancing: {
      scaleY: [1, 0.2, 1],
      transition: {
        repeat: Infinity,
        duration: 0.8
      }
    },
    celebrating: {
      scaleY: 1
    },
    shocked: {
      scale: 1.3
    }
  };
  const isHappy = pose === 'celebrating' || pose === 'dancing';
  return (
    <motion.div
      className={`relative w-48 h-48 ${className}`}
      variants={bodyVariants}
      animate={pose}>
      
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full drop-shadow-lg overflow-visible">
        
        {/* Tail */}
        <motion.g
          variants={tailVariants}
          animate={pose}>
          
          <path
            d="M 130 150 Q 180 150 170 100 Q 165 80 180 70"
            fill="none"
            stroke="#FFA07A"
            strokeWidth="16"
            strokeLinecap="round" />
          
        </motion.g>

        {/* Body */}
        <ellipse cx="100" cy="130" rx="55" ry="60" fill="#FFE4E1" />
        <ellipse cx="100" cy="140" rx="40" ry="45" fill="#FFF" />

        {/* Left Leg */}
        <ellipse cx="65" cy="180" rx="15" ry="10" fill="#FFA07A" />
        {/* Right Leg */}
        <ellipse cx="135" cy="180" rx="15" ry="10" fill="#FFA07A" />

        {/* Head */}
        <g>
          {/* Left Ear */}
          <path
            d="M 50 80 L 40 30 L 80 50 Z"
            fill="#FFA07A"
            stroke="#FF8C00"
            strokeWidth="2"
            strokeLinejoin="round" />
          
          <path d="M 52 75 L 45 40 L 75 55 Z" fill="#FFC0CB" />

          {/* Right Ear */}
          <path
            d="M 150 80 L 160 30 L 120 50 Z"
            fill="#FFA07A"
            stroke="#FF8C00"
            strokeWidth="2"
            strokeLinejoin="round" />
          
          <path d="M 148 75 L 155 40 L 125 55 Z" fill="#FFC0CB" />

          {/* Face */}
          <ellipse cx="100" cy="85" rx="60" ry="50" fill="#FFE4E1" />

          {/* Cheeks */}
          <ellipse
            cx="65"
            cy="95"
            rx="10"
            ry="6"
            fill="#FFB6C1"
            opacity="0.6" />
          
          <ellipse
            cx="135"
            cy="95"
            rx="10"
            ry="6"
            fill="#FFB6C1"
            opacity="0.6" />
          

          {/* Eyes */}
          <motion.g
            variants={eyeVariants}
            animate={pose}>
            
            {isHappy ?
            <>
                <path
                d="M 60 85 Q 70 75 80 85"
                fill="none"
                stroke="#333"
                strokeWidth="4"
                strokeLinecap="round" />
              
                <path
                d="M 120 85 Q 130 75 140 85"
                fill="none"
                stroke="#333"
                strokeWidth="4"
                strokeLinecap="round" />
              
              </> :
            pose === 'shocked' ?
            <>
                <circle cx="70" cy="80" r="12" fill="#333" />
                <circle cx="70" cy="78" r="4" fill="#FFF" />
                <circle cx="130" cy="80" r="12" fill="#333" />
                <circle cx="130" cy="78" r="4" fill="#FFF" />
              </> :

            <>
                <circle cx="70" cy="80" r="8" fill="#333" />
                <circle cx="72" cy="78" r="3" fill="#FFF" />
                <circle cx="130" cy="80" r="8" fill="#333" />
                <circle cx="132" cy="78" r="3" fill="#FFF" />
              </>
            }
          </motion.g>

          {/* Nose & Mouth */}
          <path d="M 95 95 L 105 95 L 100 100 Z" fill="#FF69B4" />
          {pose === 'shocked' ?
          <ellipse cx="100" cy="110" rx="8" ry="12" fill="#333" /> :
          isHappy ?
          <path
            d="M 90 105 Q 100 120 110 105"
            fill="none"
            stroke="#333"
            strokeWidth="3"
            strokeLinecap="round" /> :


          <path
            d="M 90 102 Q 95 108 100 102 Q 105 108 110 102"
            fill="none"
            stroke="#333"
            strokeWidth="3"
            strokeLinecap="round" />

          }

          {/* Whiskers */}
          <path
            d="M 40 85 L 20 80 M 40 95 L 15 95 M 45 105 L 25 110"
            stroke="#333"
            strokeWidth="2"
            strokeLinecap="round" />
          
          <path
            d="M 160 85 L 180 80 M 160 95 L 185 95 M 155 105 L 175 110"
            stroke="#333"
            strokeWidth="2"
            strokeLinecap="round" />
          
        </g>

        {/* Left Paw */}
        <motion.g
          variants={leftPawVariants}
          animate={pose}>
          
          <ellipse
            cx="60"
            cy="140"
            rx="12"
            ry="20"
            fill="#FFA07A"
            transform="rotate(30 60 140)" />
          
          <ellipse
            cx="60"
            cy="145"
            rx="8"
            ry="12"
            fill="#FFF"
            transform="rotate(30 60 140)" />
          
        </motion.g>

        {/* Right Paw */}
        <motion.g
          variants={rightPawVariants}
          animate={pose}>
          
          <ellipse
            cx="140"
            cy="140"
            rx="12"
            ry="20"
            fill="#FFA07A"
            transform="rotate(-30 140 140)" />
          
          <ellipse
            cx="140"
            cy="145"
            rx="8"
            ry="12"
            fill="#FFF"
            transform="rotate(-30 140 140)" />
          
        </motion.g>
      </svg>
    </motion.div>);

}