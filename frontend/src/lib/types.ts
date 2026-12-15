export interface User {
  id: number;
  email: string;
  display_name: string;
  phone: string;
  token_balance: number;
  is_staff: boolean;
  has_password: boolean;
}

export interface CardTemplateInfo {
  key: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  categories: string[];
  /** The admin's name for the category (empty when the design has none) */
  category_name: string;
  token_cost: number;
  accent: string;
  paper: string;
  supports_photos: boolean;
  is_new: boolean;
  audio_enabled: boolean;
  default_music_icon: 'speaker' | 'cassette' | 'note';
  default_music_url: string | null;
  default_music_youtube: string;
}

export interface MusicTrack {
  id: number;
  title: string;
  artist: string;
  mood: string;
  url: string;
  token_cost: number;
}

export interface MediaAsset {
  id: number;
  kind: 'photo' | 'voice' | 'music';
  url: string;
  original_name: string;
  size: number;
}

export interface Charge {
  code: string;
  label: string;
  tokens: number;
}

export type MusicMode = 'auto' | 'none' | 'library' | 'upload' | 'youtube';

export interface Card {
  id: number;
  slug: string;
  title: string;
  recipient_name: string;
  template: string;
  template_detail: CardTemplateInfo;
  content: Record<string, unknown>;
  music_track: number | null;
  custom_music: number | null;
  voice_note: number | null;
  voice_delay_seconds: number;
  music_mode: MusicMode;
  music_youtube: string;
  music_volume: number;
  music_icon: 'speaker' | 'cassette' | 'note';
  qr_style: QrStyle;
  status: 'draft' | 'published';
  paid_items: string[];
  pending_charges: Charge[];
  views: number;
  music_url: string | null;
  voice_url: string | null;
  custom_music_url: string | null;
  card_url: string;
  share_url: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  duration: number | null;
  expires_at: string | null;
  is_expired: boolean;
}

/** One length of time a card can stay live, and its token price (set in Admin → Durations). */
export interface Duration { id: number; label: string; days: number; tokens: number }

export interface QrStyle {
  color?: string;
  background?: string;
  frame?: string;
  dots?: 'rounded' | 'dots' | 'classy' | 'square' | 'extra-rounded';
}

export interface PublicCard {
  slug: string;
  template: string;
  recipient_name: string;
  content: Record<string, unknown>;
  music_url: string | null;
  voice_url: string | null;
  voice_delay_seconds: number;
  music_mode: MusicMode;
  music_youtube: string;
  music_volume: number;
  music_icon: string;
}

export interface TokenPackage {
  id: number;
  name: string;
  tokens: number;
  price: number;
  currency: string;
  display_price: number;
  display_currency: string;
  tagline: string;
  is_featured: boolean;
}

export interface LedgerEntry {
  id: number;
  kind: 'purchase' | 'spend' | 'welcome' | 'refund' | 'adjustment' | 'expired';
  amount: number;
  balance_after: number;
  description: string;
  card_slug: string | null;
  created_at: string;
}

export interface Payment {
  reference: string;
  package_name: string;
  tokens: number;
  amount: number;
  currency: string;
  shown_amount: string | null;
  shown_currency: string;
  status: 'pending' | 'success' | 'failed' | 'abandoned';
  channel: string;
  created_at: string;
  paid_at: string | null;
}

export interface DesignRequest {
  id: number;
  occasion: string;
  recipient_name: string;
  brief: string;
  needed_by: string | null;
  budget: string;
  contact: string;
  status: string;
  quote_amount: number | null;
  created_at: string;
}

export interface CategoryInfo {
  slug: string;
  name: string;
  count: number;
}
