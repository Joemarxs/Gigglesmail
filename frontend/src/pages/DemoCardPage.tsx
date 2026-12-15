import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CardRenderer } from '../templates/CardRenderer';
import { getTemplate } from '../templates/registry';
import { EnvelopeMark } from '../components/Logo';

/** Full-screen sample of a design, with sample words (only Christmas designs play music by default). `?chrome=0` hides the CTA (used in iframes). */
export default function DemoCardPage() {
  const { key = '' } = useParams();
  const [params] = useSearchParams();
  const chrome = params.get('chrome') !== '0';
  const def = getTemplate(key);

  if (!def) return <div className="min-h-screen grid place-items-center">Design not found.</div>;
  return (
    <>
      <CardRenderer card={{ template: key, content: def.demo }} />
      {chrome && (
        <Link to={`/cards/new?template=${key}`}
          className="fixed bottom-4 left-4 z-[60] inline-flex items-center gap-2 rounded-full bg-[#C8102E] px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-[#A00D25]"
          style={{ fontFamily: "'Bricolage Grotesque Variable', system-ui, sans-serif" }}>
          <EnvelopeMark className="w-5 h-5 text-white" /> Make this card
        </Link>
      )}
    </>
  );
}
