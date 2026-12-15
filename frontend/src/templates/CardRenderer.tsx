import { Suspense, useMemo } from 'react';
import { CardAudioProvider, parseYouTubeLink } from './shared/audio';
import { sfx } from './shared/sfx';
import { getTemplate, withDefaults } from './registry';
import { useTemplates } from '../lib/hooks';

export interface RenderableCard {
  template: string;
  content: Record<string, unknown>;
  music_url?: string | null;
  voice_url?: string | null;
  voice_delay_seconds?: number;
  music_mode?: string;
  music_youtube?: string;
  music_volume?: number;
  music_icon?: string;
}

/** Renders any card full-screen. Used by the public card page, the editor preview and the demos. */
export function CardRenderer({ card }: { card: RenderableCard }) {
  const def = getTemplate(card.template);
  // What the admin decided for this design: sound on or off, its own tune and icon.
  const { templates } = useTemplates();
  const admin = templates?.find((t) => t.key === card.template);
  const silent = admin?.audio_enabled === false;
  // the card's own YouTube link wins; otherwise the design's default YouTube link plays when the card has no music of its own
  const youtube = useMemo(() => {
    if (card.music_mode === 'youtube') return parseYouTubeLink(card.music_youtube);
    const own = !!card.music_url || card.music_mode === 'none' || card.music_mode === 'library' || card.music_mode === 'upload';
    return own ? null : parseYouTubeLink(admin?.default_music_youtube);
  }, [card.music_mode, card.music_youtube, card.music_url, admin?.default_music_youtube]);
  if (!def) {
    return <div className="min-h-screen grid place-items-center p-8 text-center">This card's design isn't available.</div>;
  }
  sfx.use(card.template);
  const Component = def.component;
  return (
    <CardAudioProvider musicUrl={silent || card.music_mode === 'none' || youtube ? null : card.music_url || (card.music_mode === 'library' || card.music_mode === 'upload' ? null : admin?.default_music_url || def.defaultMusic)} youtube={silent ? null : youtube} volume={card.music_volume ?? 60} icon={card.music_icon || admin?.default_music_icon} voiceUrl={silent ? null : card.voice_url} voiceDelay={card.voice_delay_seconds ?? 2}>
      <Suspense fallback={<div className="min-h-screen" />}>
        <div className="card-viewport"><Component content={withDefaults(card.template, card.content)} /></div>
      </Suspense>
    </CardAudioProvider>
  );
}
