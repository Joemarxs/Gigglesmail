import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useSeo } from '../lib/seo';
import { plainText } from '../lib/markdownLite';
import { Markdown } from '../components/Markdown';
import { NightPage } from '../components/Night';
import { Spinner, Notice } from '../components/ui';

export default function TermsPage() {
  const [data, setData] = useState<{ text: string; updated_at: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<{ text: string; updated_at: string | null }>('/terms/', { auth: false }).then(setData).catch((e) => setError(e.message)); }, []);
  useSeo({
    title: 'Terms and Conditions',
    description: data ? plainText(data.text).replace(/^Terms and Conditions\s*/, '').slice(0, 200) : 'The terms for using Giggles Mail: accounts, tokens, payments and your cards.',
    path: '/terms',
  });
  return (
    <NightPage>
      <article className="relative max-w-3xl mx-auto px-4 sm:px-6 py-14 text-white/85">
        {error && <Notice tone="error">{error}</Notice>}
        {!data && !error && <Spinner />}
        {data && (
          <>
            <Markdown text={data.text} />
            {data.updated_at && <p className="mt-10 text-sm text-white/50">Last updated {new Date(data.updated_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.</p>}
            <p className="mt-6"><Link to="/" className="underline text-[#F4C77E]">Back to Giggles Mail</Link></p>
          </>
        )}
      </article>
    </NightPage>
  );
}
