import { useState } from 'react';
import { NightPage, PageTitle } from '../components/Night';
import { useDocumentTitle } from '../lib/hooks';
import { AudioTab } from './admin/AudioTab';
import { CardsTab } from './admin/CardsTab';
import { CategoriesTab } from './admin/CategoriesTab';
import { BundlesTab } from './admin/BundlesTab';
import { DurationsTab } from './admin/DurationsTab';
import { RequestsTab } from './admin/RequestsTab';
import { EmailsTab } from './admin/EmailsTab';
import { SettingsTab } from './admin/SettingsTab';
import { PrivacyTab, TermsTab } from './admin/TermsTab';
import { UsersTab } from './admin/UsersTab';

const TABS = [['cards', 'Cards'], ['categories', 'Categories'], ['audio', 'Audio'], ['bundles', 'Bundles'], ['durations', 'Durations'], ['users', 'Users'], ['requests', 'Requests'], ['emails', 'Emails'], ['terms', 'Terms'], ['privacy', 'Privacy'], ['settings', 'Settings']] as const;
type Tab = (typeof TABS)[number][0];

export default function AdminPage() {
  useDocumentTitle('Admin');
  const [tab, setTab] = useState<Tab>('cards');
  return (
    <NightPage>
      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-20">
        <PageTitle title="Admin" note="what people see, hear and pay for" />
        <div role="tablist" className="mt-8 mb-8 flex flex-wrap gap-2 sm:gap-1 sm:border-b sm:border-white/15">
          {TABS.map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`px-4 py-2 text-[15px] font-semibold rounded-full sm:rounded-none sm:px-5 sm:py-2.5 sm:border-b-2 sm:-mb-px ${tab === k ? 'bg-[#F4C77E] text-[#1b1b1f] sm:bg-transparent sm:text-white sm:border-[#F4C77E]' : 'bg-white/10 text-white/70 hover:text-white sm:bg-transparent sm:border-transparent sm:text-white/50'}`}>{label}</button>
          ))}
        </div>
        {tab === 'cards' && <CardsTab />}
        {tab === 'categories' && <CategoriesTab />}
        {tab === 'audio' && <AudioTab />}
        {tab === 'bundles' && <BundlesTab />}
        {tab === 'durations' && <DurationsTab />}
        {tab === 'users' && <UsersTab />}
        {tab === 'requests' && <RequestsTab />}
        {tab === 'emails' && <EmailsTab />}
        {tab === 'terms' && <TermsTab />}
        {tab === 'privacy' && <PrivacyTab />}
        {tab === 'settings' && <SettingsTab />}
      </div>
    </NightPage>
  );
}
