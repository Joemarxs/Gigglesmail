/** Hand-drawn wobble used by the SVG artwork. Render once inside any card that uses `filter="url(#dl-wobble)"`. */
export function Wobble() {
  return (
    <svg width="0" height="0" aria-hidden style={{ position: 'absolute' }}>
      <defs><filter id="dl-wobble"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" /></filter></defs>
    </svg>
  );
}
