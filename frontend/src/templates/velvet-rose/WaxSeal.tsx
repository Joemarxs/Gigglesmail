import React from 'react';
export function WaxSeal() {
  return (
    <div
      className="relative rounded-full flex items-center justify-center w-full h-full"
      style={{
        background: `radial-gradient(circle at 35% 35%, #d04060, #a02040 40%, #801830 70%, #601020 100%)`,
        boxShadow: `
          0 4px 12px rgba(0, 0, 0, 0.4),
          0 2px 4px rgba(0, 0, 0, 0.3),
          inset 0 2px 4px rgba(255, 150, 150, 0.2),
          inset 0 -2px 6px rgba(60, 0, 10, 0.4)
        `,
        animation: 'sealPulse 3s ease-in-out infinite'
      }}>

      {/* Wax texture */}
      <div
        className="absolute inset-0 rounded-full parchment-texture"
        style={{
          opacity: 0.15
        }} />

      {/* Outer ring */}
      <div
        className="absolute rounded-full"
        style={{
          inset: '6%',
          border: '1.5px solid rgba(255, 200, 200, 0.15)'
        }} />

      {/* Inner ring */}
      <div
        className="absolute rounded-full"
        style={{
          inset: '12%',
          border: '1px solid rgba(255, 200, 200, 0.1)'
        }} />

      {/* Heart with A */}
      <div className="relative flex items-center justify-center w-[42%] aspect-square">
        <svg width="100%" height="100%" viewBox="0 0 24 24">
          <path
            d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
            fill="rgba(255, 200, 200, 0.25)"
            stroke="rgba(255, 200, 200, 0.15)"
            strokeWidth="0.5" />

        </svg>
        <span
          className="absolute font-serif-display font-bold text-[0.5em]"
          style={{
            color: 'rgba(255, 220, 220, 0.35)',
            textShadow: '0 1px 2px rgba(0,0,0,0.3)',
            marginTop: -2,
            fontSize: 'clamp(10px, 3vw, 16px)'
          }}>

          A
        </span>
      </div>
      {/* Wax drip edges */}
      <svg
        className="absolute pointer-events-none"
        style={{
          inset: '-3%'
        }}
        viewBox="0 0 74 74">

        <circle
          cx="37"
          cy="37"
          r="35"
          fill="none"
          stroke="rgba(160, 32, 64, 0.3)"
          strokeWidth="3"
          strokeDasharray="4 8" />

      </svg>
    </div>);

}