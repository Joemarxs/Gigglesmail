export interface User {
  id: number;
  email: string;
  display_name: string;
  phone: string;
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
  /** What the design costs in KES (what is charged) */
  price: number;
  currency: string;
  /** What this visitor is shown: KES in Kenya, USD elsewhere */
  display_price: number;
  display_currency: string;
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
}

export interface MediaAsset {
  id: number;
  kind: 'photo' | 'voice' | 'music';
  url: string;
  original_name: string;
  size: number;
}

/** What the Send step needs: whether this card must be paid for now, and how much. */
export interface Checkout {
  required: boolean;
  /** the card ran out and is being brought back for another period */
  renewal: boolean;
  /** this card is covered by the free card every account gets */
  free: boolean;
  price: number;
  currency: string;
  display_price: number;
  display_currency: string;
  lifetime_days?: number;
  /** The lengths the card can be open for, each with the total price of sending it that way */
  options: { id: number; label: string; days: number; extra: number; price: number; display_price: number; display_extra: number; card_fee?: number; display_card_fee?: number }[];
  duration: number | null;
  /** Extra percent the admin adds for paying by card, and what that comes to on this total */
  card_fee_percent?: number;
  card_fee?: number;
  display_card_fee?: number;
  /** Ways to pay on offer: M-Pesa (mobile_money) and card in Kenya, card only elsewhere */
  methods?: ('mobile_money' | 'card')[];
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
  checkout: Checkout;
  views: number;
  music_url: string | null;
  voice_url: string | null;
  custom_music_url: string | null;
  card_url: string;
  share_url: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  expires_at: string | null;
  is_expired: boolean;
}

export interface QrStyle {
  color?: string;
  background?: string;
  shape?: 'heart' | 'square';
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
  /** false once the card has been paid for: the "Make your own card" badge is hidden then */
  show_branding?: boolean;
}

export interface Payment {
  reference: string;
  label: string;
  card_slug: string | null;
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
