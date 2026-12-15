import { useParams, useSearchParams } from 'react-router-dom';
import { ART } from '../templates/shared/three/art';
import { Stage } from '../templates/shared/three/stage';

/** Bare artwork on a transparent canvas. Used to generate the design thumbnails. */
export default function ArtPage() {
  const { key = '' } = useParams(); const [q] = useSearchParams();
  const make = ART[key]; if (!make) return <p>No art for {key}</p>;
  const s = Number(q.get('s')) || 640;
  return <div style={{ width: s, height: s, background: q.get('bg') || 'transparent' }}><Stage make={make} still className="w-full h-full" /></div>;
}
