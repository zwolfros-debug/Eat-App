'use client';
import { ExternalLink, Play, ShieldCheck } from 'lucide-react';
import { useApp } from '@/lib/store';
import { videoSearchUrl } from '@/lib/format';
import type { Recipe } from '@/lib/types';

const PLATFORM: Record<string, { label: string; cls: string }> = {
  tiktok: { label: 'TikTok', cls: 'bg-black text-white' },
  youtube: { label: 'YouTube', cls: 'bg-[#FF0000] text-white' },
  youtube_shorts: { label: 'YouTube Shorts', cls: 'bg-[#FF0000] text-white' },
  other: { label: 'Video', cls: 'bg-ink-700 text-white' },
};
const dur = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');

/** TikTok-first video block. Only verified links are shown; nothing is invented or scraped. */
export function Videos({ recipe }: { recipe: Recipe }) {
  const { t, lang } = useApp();
  const verified = recipe.videos.filter((v) => v.verified);
  const en = `${recipe.slug.replace(/-/g, ' ')} recipe`;
  return (
    <section id="videos" className="scroll-mt-6">
      <h2 className="eyebrow mb-3">{t('watchHowToCook')}</h2>
      {verified.length > 0 ? (
        <ul className="space-y-3">
          {verified.map((v) => (
            <li key={v.id}>
              <a href={v.url} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-3 p-3">
                <div className="relative grid h-20 w-16 shrink-0 place-items-center overflow-hidden rounded-xl surface-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {v.thumbnail_url ? <img src={v.thumbnail_url} alt="" className="h-full w-full object-cover" /> : <Play size={22} />}
                </div>
                <div className="min-w-0 flex-1">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${PLATFORM[v.platform].cls}`}>{PLATFORM[v.platform].label}</span>
                  <div className="mt-1 line-clamp-2 text-[15px] font-semibold leading-snug">{v.title}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs muted">{v.creator && <span>@{v.creator.replace(/^@/, '')}</span>}{v.duration_seconds ? <span>{dur(v.duration_seconds)}</span> : null}
                    <span className="inline-flex items-center gap-0.5 text-sage"><ShieldCheck size={12} />{t('verified')}</span></div>
                </div>
                <ExternalLink size={18} className="muted" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-3xl border border-dashed hairline p-5">
          <p className="font-semibold">{t('videoComingSoon')}</p>
          <p className="mt-1 text-sm muted">{t('searchNote')}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <a href={videoSearchUrl('tiktok', en)} target="_blank" rel="noopener noreferrer" className="flex h-11 items-center justify-center gap-2 rounded-full bg-black text-sm font-semibold text-white">{t('searchOn', { platform: 'TikTok' })}</a>
            <a href={videoSearchUrl('youtube', recipe.tr[lang].title)} target="_blank" rel="noopener noreferrer" className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#FF0000] text-sm font-semibold text-white">{t('searchOn', { platform: 'YouTube' })}</a>
          </div>
        </div>
      )}
    </section>
  );
}
