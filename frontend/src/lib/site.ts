import { useEffect, useState } from 'react';
import { api } from './api';

export interface SiteInfo { support_email: string; sample_card_key: string; google_client_id: string }
const EMPTY: SiteInfo = { support_email: '', sample_card_key: 'velvet-rose', google_client_id: '' };
let cached: SiteInfo | null = null;
let pending: Promise<SiteInfo> | null = null;

/** Details the admin sets in Admin → Settings (such as the support email). Empty until loaded. */
export function useSite(): SiteInfo {
  const [site, setSite] = useState<SiteInfo>(cached ?? EMPTY);
  useEffect(() => {
    if (cached) return;
    pending ??= api<SiteInfo>('/site/', { auth: false }).catch(() => EMPTY);
    pending.then((s) => { cached = s; setSite(s); });
  }, []);
  return site;
}

/** Call after the admin saves, so the footer shows the new address without a reload. */
export function setSiteCache(next: Partial<SiteInfo>) { cached = { ...(cached ?? EMPTY), ...next }; }
