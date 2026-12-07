'use client';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { matchesQuery } from '@/components/RecipePicker';
import { Chip, Empty, PageHeader, RecipeCard, Sheet } from '@/components/ui';
import { useApp } from '@/lib/store';
import { costTier, totalMinutes } from '@/lib/format';
import { scoreRecipe } from '@/lib/recommend';
import type { CostTier } from '@/lib/types';

type Sort = 'sortRecommended' | 'sortCheap' | 'sortExpensive' | 'sortQuick' | 'sortRating';

export default function RecipesPage() {
  const { t, lang, recipes, categories, ingredientById, favoriteIds, ratings, history, pantry, today, avgRating } = useApp();
  const [q, setQ] = useState(''); const [cat, setCat] = useState<string | null>(null);
  const [tier, setTier] = useState<CostTier | null>(null); const [quick, setQuick] = useState(false); const [onlyFav, setOnlyFav] = useState(false);
  const [sort, setSort] = useState<Sort>('sortRecommended'); const [filtersOpen, setFiltersOpen] = useState(false);
  const ingName = (id: string) => { const i = ingredientById.get(id); return i ? `${i.name_uk} ${i.name_ru}` : ''; };

  const scores = useMemo(() => new Map(recipes.map((r) => [r.id, scoreRecipe(r, { recipes, favorites: favoriteIds, ratings, history, pantry, today }, 'forYou')])), [recipes.length, favoriteIds.size, ratings.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => {
    const l = recipes.filter((r) => r.published && (!cat || r.category_id === cat) && (!tier || costTier(r) === tier) && (!quick || totalMinutes(r) <= 30)
      && (!onlyFav || favoriteIds.has(r.id)) && matchesQuery(r, q.trim(), ingName));
    const by: Record<Sort, (a: typeof l[0], b: typeof l[0]) => number> = {
      sortRecommended: (a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0),
      sortCheap: (a, b) => a.cost / a.servings - b.cost / b.servings,
      sortExpensive: (a, b) => b.cost / b.servings - a.cost / a.servings,
      sortQuick: (a, b) => totalMinutes(a) - totalMinutes(b),
      sortRating: (a, b) => (avgRating(b.id) ?? 0) - (avgRating(a.id) ?? 0),
    };
    return l.sort(by[sort]);
  }, [recipes, cat, tier, quick, onlyFav, q, sort, favoriteIds, scores]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeFilters = Number(!!tier) + Number(quick) + Number(onlyFav) + Number(sort !== 'sortRecommended');
  return (
    <AppShell>
      <PageHeader eyebrow={t('recipesCount', { n: list.length })} title={t('allRecipes')} />
      <div className="sticky top-0 z-20 bg-[color:var(--bg)]/90 px-5 pb-3 pt-[calc(var(--safe-top)*0)] backdrop-blur-xl">
        <div className="flex gap-2">
          <div className="relative flex-1"><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 muted" />
            <input className="field pl-11" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <button aria-label={t('filters')} onClick={() => setFiltersOpen(true)} className="relative grid w-12 place-items-center rounded-2xl border hairline surface">
            <SlidersHorizontal size={18} />{activeFilters > 0 && <span className="absolute -right-1 -top-1 h-5 w-5 rounded-full bg-accent text-center text-[11px] font-bold leading-5 text-white">{activeFilters}</span>}
          </button>
        </div>
        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
          <Chip active={!cat} onClick={() => setCat(null)}>{t('all')}</Chip>
          {categories.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(cat === c.id ? null : c.id)}>{c.emoji} {lang === 'ru' ? c.name_ru : c.name_uk}</Chip>)}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-7 px-5 pt-2 sm:grid-cols-2">
        {list.map((r) => <RecipeCard key={r.id} recipe={r} wide />)}
      </div>
      {!list.length && <div className="px-5"><Empty>{t('nothingFound')}</Empty></div>}

      <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title={t('filters')}>
        <p className="eyebrow mb-2">{t('price')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip active={!tier} onClick={() => setTier(null)}>{t('tier_all')}</Chip>
          {(['economical', 'medium', 'premium'] as CostTier[]).map((x) => <Chip key={x} active={tier === x} onClick={() => setTier(x)}>{t(`tier_${x}`)}</Chip>)}
        </div>
        <p className="mt-3 text-xs muted">{t('priceEstimateNote')}</p>
        <p className="eyebrow mb-2 mt-6">{t('filters')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip active={quick} onClick={() => setQuick(!quick)}>{t('upTo30')}</Chip>
          <Chip active={onlyFav} onClick={() => setOnlyFav(!onlyFav)}>{t('onlyFavorites')}</Chip>
        </div>
        <p className="eyebrow mb-2 mt-6">{t('sortBy')}</p>
        <div className="flex flex-wrap gap-2">
          {(['sortRecommended', 'sortCheap', 'sortExpensive', 'sortQuick', 'sortRating'] as Sort[]).map((s) => <Chip key={s} active={sort === s} onClick={() => setSort(s)}>{t(s)}</Chip>)}
        </div>
      </Sheet>
    </AppShell>
  );
}
