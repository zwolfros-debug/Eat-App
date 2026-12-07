'use client';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import clsx from 'clsx';
import Link from 'next/link';
import { Clock, Heart, Minus, Plus, Star, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useApp } from '@/lib/store';
import { costTier, eur, fmtDuration, perPortion, totalMinutes } from '@/lib/format';
import type { Recipe } from '@/lib/types';

export function Button({ children, onClick, variant = 'primary', className, disabled, type = 'button', size = 'md' }: {
  children: ReactNode; onClick?: () => void; variant?: 'primary' | 'ghost' | 'soft' | 'accent' | 'danger'; className?: string; disabled?: boolean; type?: 'button' | 'submit'; size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <motion.button whileTap={{ scale: 0.97 }} type={type} disabled={disabled} onClick={onClick}
      className={clsx('inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:opacity-40',
        size === 'sm' && 'h-9 px-4 text-sm', size === 'md' && 'h-12 px-5 text-[15px]', size === 'lg' && 'h-14 px-6 text-base',
        variant === 'primary' && 'bg-ink-900 text-cream-50 dark:bg-cream-100 dark:text-ink-900',
        variant === 'accent' && 'bg-accent text-white',
        variant === 'soft' && 'surface-2',
        variant === 'ghost' && 'border hairline',
        variant === 'danger' && 'bg-red-600/10 text-red-700 dark:text-red-400',
        className)}>
      {children}
    </motion.button>
  );
}

export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) {
  return (
    <button onClick={onClick} className={clsx('h-9 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition',
      active ? 'border-ink-900 bg-ink-900 text-cream-50 dark:border-cream-100 dark:bg-cream-100 dark:text-ink-900' : 'hairline surface')}>
      {children}
    </button>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const controls = useDragControls();
  useEffect(() => {
    if (!open) return; const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div role="dialog" aria-modal className="absolute inset-x-0 bottom-0 mx-auto max-h-[88dvh] max-w-xl overflow-y-auto rounded-t-4xl px-5 pb-[calc(var(--safe-bottom)+24px)] pt-3 surface shadow-lift"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            drag="y" dragControls={controls} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(_, i) => { if (i.offset.y > 120) onClose(); }}>
            <div onPointerDown={(e) => controls.start(e)} className="-mx-5 -mt-3 cursor-grab touch-none px-5 pb-3 pt-3"><div className="mx-auto h-1.5 w-10 rounded-full bg-ink-400/40" /></div>
            {title && (
              <div className="mb-4 flex items-center justify-between">
                <h3 className="h-display text-xl">{title}</h3>
                <button aria-label="close" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full surface-2"><X size={18} /></button>
              </div>
            )}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Stars({ value, onChange, size = 18 }: { value: number | null; onChange?: (n: number) => void; size?: number }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} disabled={!onChange} onClick={() => onChange?.(n)} aria-label={`${n}`} className={clsx(onChange && 'p-1')}>
          <Star size={size} className={clsx(value != null && n <= Math.round(value) ? 'fill-accent text-accent' : 'text-ink-400/60')} />
        </button>
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max = 12 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <div className="flex items-center gap-1 rounded-full p-1 surface-2">
      <button aria-label="-" onClick={() => onChange(Math.max(min, value - 1))} className="grid h-9 w-9 place-items-center rounded-full surface"><Minus size={16} /></button>
      <span className="w-8 text-center font-display text-lg font-bold tabular-nums">{value}</span>
      <button aria-label="+" onClick={() => onChange(Math.min(max, value + 1))} className="grid h-9 w-9 place-items-center rounded-full surface"><Plus size={16} /></button>
    </div>
  );
}

const COVERS: Record<string, [string, string, string]> = {
  pasta: ['#F0D9BC', '#C98B55', '🍝'], potatoes: ['#EFE1C1', '#B99A5B', '🥔'], meat: ['#E7BBA2', '#9C4F35', '🍗'], homestyle: ['#EBD3B4', '#A0643C', '🥘'],
  soups: ['#EEC6AC', '#B5562F', '🍲'], fish: ['#D3DFDB', '#5F8582', '🐟'], breakfast: ['#F4E4BD', '#D3A24A', '🍳'], desserts: ['#EFD9CE', '#9E6B5A', '🍰'],
};

/** Shows the recipe photo; until a real photo is uploaded, an elegant category cover (never a fake photo). */
export function RecipeCover({ recipe, className, big }: { recipe: Recipe; className?: string; big?: boolean }) {
  const [a, b, emoji] = COVERS[recipe.category_id] ?? COVERS.homestyle;
  const [failed, setFailed] = useState(false);
  if (recipe.image_url && !failed) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={recipe.image_url} alt={recipe.tr.uk.title} loading="lazy" onError={() => setFailed(true)} className={clsx('h-full w-full object-cover', className)} style={{ background: b }} />;
  }
  return (
    <div className={clsx('relative h-full w-full overflow-hidden', className)} style={{ background: `radial-gradient(120% 90% at 20% 10%, ${a} 0%, ${b} 100%)` }}>
      <div className="absolute inset-0 opacity-[0.18]" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,.9) 1px, transparent 1px)', backgroundSize: '14px 14px' }} />
      <span className={clsx('absolute select-none drop-shadow-xl', big ? '-bottom-6 -right-4 text-[180px]' : '-bottom-3 -right-2 text-[96px]')} style={{ filter: 'saturate(0.9)' }}>{emoji}</span>
    </div>
  );
}

export function Meta({ recipe }: { recipe: Recipe }) {
  const { lang, t } = useApp();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] muted">
      <span className="inline-flex items-center gap-1"><Clock size={14} />{fmtDuration(totalMinutes(recipe), lang)}</span>
      <span>·</span><span>{eur(perPortion(recipe))} {t('perPortion')}</span>
      <span>·</span><span>{t(`diff${recipe.difficulty}` as 'diff1')}</span>
    </div>
  );
}

export function RecipeCard({ recipe, wide }: { recipe: Recipe; wide?: boolean }) {
  const { lang, myFavoriteIds, actions, avgRating, t } = useApp();
  const fav = myFavoriteIds.has(recipe.id); const avg = avgRating(recipe.id);
  return (
    <Link href={`/recipe?r=${recipe.slug}`} className={clsx('group block shrink-0', wide ? 'w-full' : 'w-[260px]')}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-soft">
        <RecipeCover recipe={recipe} className="transition duration-500 group-active:scale-[1.02]" />
        <button aria-label="favorite" onClick={(e) => { e.preventDefault(); actions.toggleFavorite(recipe.id); }}
          className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-black/25 text-white backdrop-blur-md">
          <Heart size={18} className={clsx(fav && 'fill-white')} />
        </button>
        <span className="absolute left-3 top-3 rounded-full bg-black/25 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur-md">{t(`tier_${costTier(recipe)}`)}</span>
      </div>
      <div className="px-1 pt-3">
        <h3 className="font-display text-[17px] font-bold leading-snug">{recipe.tr[lang].title}</h3>
        <div className="mt-1 flex items-center justify-between gap-2"><Meta recipe={recipe} />{avg && <span className="text-xs font-semibold accent">★ {avg.toFixed(1)}</span>}</div>
      </div>
    </Link>
  );
}

export function Rail({ title, recipes }: { title: string; recipes: Recipe[] }) {
  if (!recipes.length) return null;
  return (
    <section className="mt-9">
      <h2 className="eyebrow mb-3 px-5">{title}</h2>
      <div className="no-scrollbar flex snap-x gap-4 overflow-x-auto px-5 pb-2">
        {recipes.map((r) => <div key={r.id} className="snap-start"><RecipeCard recipe={r} /></div>)}
      </div>
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-3xl border border-dashed hairline p-6 text-center text-sm muted">{children}</div>;
}

export function PageHeader({ title, eyebrow, right }: { title: string; eyebrow?: string; right?: ReactNode }) {
  return (
    <header className="pt-safe px-5 pb-4">
      <div className="flex items-end justify-between gap-3 pt-4">
        <div>{eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}<h1 className="h-display text-[30px] leading-tight">{title}</h1></div>
        {right}
      </div>
    </header>
  );
}
