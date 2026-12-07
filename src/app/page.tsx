'use client';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import clsx from 'clsx';
import { ChefHat, Heart, Play, Refrigerator, Shuffle, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { NotificationBell } from '@/components/Notifications';
import { PushCard } from '@/components/Push';
import { RecipePicker } from '@/components/RecipePicker';
import { Button, Chip, Rail, RecipeCover, Stars } from '@/components/ui';
import { useApp } from '@/lib/store';
import { fmtDay, fmtDuration, eur, totalMinutes, viennaHour } from '@/lib/format';
import { recommend, type RecMode } from '@/lib/recommend';
import type { DinnerStatus, Recipe } from '@/lib/types';

const MODES: [RecMode, 'quickSurprise' | 'quickFast' | 'quickPasta' | 'quickPotato' | 'quickSauce' | 'quickRestaurant' | 'quickBudget'][] = [
  ['surprise', 'quickSurprise'], ['quick', 'quickFast'], ['pasta', 'quickPasta'], ['potatoes', 'quickPotato'], ['sauce', 'quickSauce'], ['restaurant', 'quickRestaurant'], ['budget', 'quickBudget'],
];

function TodayCard() {
  const app = useApp();
  const { t, lang, todaySelection: sel, recipeById, me, nameOf, actions, myFavoriteIds, avgRating, recipes, favoriteIds, ratings, history, pantry, today } = app;
  const [picker, setPicker] = useState<null | 'change' | 'suggest'>(null);
  const fallback = useMemo(() => recommend({ recipes, favorites: favoriteIds, ratings, history, pantry, today }, 'forYou', 1)[0], [recipes.length, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const recipe: Recipe | undefined = sel ? recipeById.get(sel.recipe_id) : fallback;
  if (!recipe) return null;
  const tr = recipe.tr[lang];
  const suggested = sel?.suggested_recipe_id ? recipeById.get(sel.suggested_recipe_id) : undefined;
  const mine = sel?.selected_by === me;
  const next: Partial<Record<DinnerStatus, [DinnerStatus, 'accept' | 'startCooking' | 'markCompleted']>> = {
    selected: mine ? ['cooking', 'startCooking'] : ['accepted', 'accept'], accepted: ['cooking', 'startCooking'], preparing: ['cooking', 'startCooking'], cooking: ['completed', 'markCompleted'],
  };
  const step = sel ? next[sel.status] : undefined;
  const avg = avgRating(recipe.id);

  return (
    <section className="px-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="eyebrow">{sel ? t('todaysDinner') : t('suggestionForTonight')}</p>
        {sel && <span className="rounded-full surface-2 px-3 py-1 text-xs font-semibold">{t(`status_${sel.status}`)}</span>}
      </div>
      <motion.div layout className="card overflow-hidden">
        <Link href={`/recipe?r=${recipe.slug}`} className="relative block aspect-[4/3.2]">
          <RecipeCover recipe={recipe} big />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent p-5 pt-16 text-white">
            {sel && <p className="mb-1 text-sm font-medium text-white/90">{t('choseDinner', { name: nameOf(sel.selected_by) })}</p>}
            <h2 className="h-display text-[26px] leading-tight">{tr.title}</h2>
          </div>
        </Link>
        <div className="p-5">
          <p className="text-[15px] leading-relaxed muted">{tr.description}</p>
          <div className="mt-4 grid grid-cols-4 gap-2 text-center">
            {[[t('prep'), fmtDuration(recipe.prep_minutes, lang)], [t('cook'), fmtDuration(recipe.cook_minutes, lang)], [t('difficulty'), t(`diff${recipe.difficulty}` as 'diff1')], [t('price'), eur(recipe.cost)]].map(([k, v]) => (
              <div key={k} className="rounded-2xl surface-2 px-1 py-2.5"><div className="text-[10px] uppercase tracking-wider muted">{k}</div><div className="mt-0.5 text-[13px] font-semibold">{v}</div></div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <Stars value={avg} size={16} />
            {sel && <span className="text-xs muted">{t('selectedBy', { name: nameOf(sel.selected_by) })}</span>}
          </div>

          {suggested && sel?.suggested_by !== me && (
            <div className="mt-4 rounded-2xl border hairline p-4">
              <p className="text-sm">{t('suggestsInstead', { name: nameOf(sel?.suggested_by), dish: suggested.tr[lang].title })}</p>
              <div className="mt-3 flex gap-2"><Button size="sm" onClick={actions.acceptSuggestion}>{t('accept')}</Button>
                <Button size="sm" variant="ghost" onClick={() => actions.suggestDinner(recipe.id)}>{t('cancel')}</Button></div>
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-2">
            {!sel ? (
              <Button variant="accent" className="col-span-2" size="lg" onClick={() => actions.selectDinner(recipe.id)}>{t('selectTonight')}</Button>
            ) : step ? (
              <Button variant="accent" className="col-span-2" size="lg" onClick={() => actions.setDinnerStatus(step[0])}>{t(step[1])}</Button>
            ) : null}
            <Link href={`/recipe?r=${recipe.slug}`} className="contents"><Button variant="soft" className="whitespace-nowrap !px-3 text-sm">{t('viewRecipe')}</Button></Link>
            <Link href={`/cook?r=${recipe.slug}`} className="contents"><Button variant="soft" className="whitespace-nowrap !px-3 text-sm"><ChefHat size={18} />{t('openCooking')}</Button></Link>
            <Link href={`/recipe?r=${recipe.slug}#videos`} className="contents"><Button variant="ghost" className="whitespace-nowrap !px-3 text-sm"><Play size={16} />{t('watchVideo')}</Button></Link>
            <Button variant="ghost" className="whitespace-nowrap !px-3 text-sm" onClick={() => actions.toggleFavorite(recipe.id)}><Heart size={16} className={clsx(myFavoriteIds.has(recipe.id) && 'fill-accent text-accent')} />{myFavoriteIds.has(recipe.id) ? t('inFavorites') : t('addFavorite')}</Button>
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-medium">
            {!sel && <span className="muted">{t('nothingSelected')}</span>}
            {sel && <button className="muted underline-offset-4 hover:underline" onClick={() => setPicker('change')}>{t('change')}</button>}
            {sel && !mine && <button className="muted underline-offset-4 hover:underline" onClick={() => setPicker('suggest')}>{t('suggestAnother')}</button>}
            {sel && sel.status !== 'completed' && <button className="muted underline-offset-4 hover:underline" onClick={() => actions.setDinnerStatus('cancelled')}>{t('cancelDinner')}</button>}
          </div>
        </div>
      </motion.div>
      <RecipePicker open={!!picker} onClose={() => setPicker(null)} title={picker === 'suggest' ? t('suggestAnother') : t('change')}
        onPick={(r) => (picker === 'suggest' ? actions.suggestDinner(r.id) : actions.selectDinner(r.id))} />
    </section>
  );
}

function Generator() {
  const { t, recipes, favoriteIds, ratings, history, pantry, today, lang, actions } = useApp();
  const [mode, setMode] = useState<RecMode | null>(null);
  const [ideas, setIdeas] = useState<Recipe[]>([]);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const run = (m: RecMode, fresh = true) => {
    const exclude = fresh ? new Set<string>() : seen;
    let out = recommend({ recipes, favorites: favoriteIds, ratings, history, pantry, today, exclude }, m, 3);
    if (out.length < 3) out = recommend({ recipes, favorites: favoriteIds, ratings, history, pantry, today }, m, 3);
    setMode(m); setIdeas(out); setSeen(new Set([...(fresh ? [] : seen), ...out.map((r) => r.id)]));
  };
  return (
    <section className="mt-9 px-5">
      <motion.button whileTap={{ scale: 0.98 }} onClick={() => run('surprise')} className="relative w-full overflow-hidden rounded-4xl bg-ink-900 px-6 py-7 text-left text-cream-50 shadow-lift dark:bg-night-800">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full border-[10px] border-cream-100/10" />
        <Sparkles className="text-accent-soft" />
        <div className="h-display mt-3 text-2xl tracking-wide">{t('whatShouldWeCook')}</div>
        <div className="mt-1 text-sm text-cream-300">{t('threeIdeas')}</div>
      </motion.button>
      <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5">
        {MODES.map(([m, k]) => <Chip key={m} active={mode === m} onClick={() => run(m)}>{t(k)}</Chip>)}
      </div>
      <AnimatePresence mode="popLayout">
        {ideas.length > 0 && (
          <motion.div key={ideas.map((i) => i.id).join()} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 space-y-3">
            {ideas.map((r) => (
              <div key={r.id} className="card flex items-center gap-3 p-2.5 pr-3">
                <Link href={`/recipe?r=${r.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl"><RecipeCover recipe={r} /></Link>
                <Link href={`/recipe?r=${r.slug}`} className="min-w-0 flex-1"><div className="font-display font-bold leading-snug">{r.tr[lang].title}</div>
                  <div className="text-xs muted">{fmtDuration(totalMinutes(r), lang)} · {eur(r.cost)}</div></Link>
                <button aria-label={t('selectTonight')} onClick={() => actions.selectDinner(r.id)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-white"><Heart size={18} /></button>
              </div>
            ))}
            <Button variant="ghost" className="w-full" onClick={() => mode && run(mode, false)}><Shuffle size={16} />{t('shuffleAgain')}</Button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function MyShopping() {
  const { t, shopping, me } = useApp();
  const mine = shopping.filter((s) => !s.checked && s.assigned_to === me);
  if (!mine.length) return null;
  return (
    <div className="mt-6 px-5">
      <Link href="/shopping?who=me" className="card flex items-center gap-3 p-4">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-sage/15 text-xl">🛒</span>
        <span className="flex-1"><span className="block font-display font-bold">{t('shopMineCount', { n: mine.length })}</span>
          <span className="block truncate text-sm muted">{mine.slice(0, 4).map((s) => s.name).join(' · ')}</span></span>
      </Link>
    </div>
  );
}

export default function HomePage() {
  const { t, lang, profile, recipes, favoriteIds, ratings, history, pantry, today, recipeById, avgRating } = useApp();
  const h = viennaHour();
  const greet = h < 11 ? t('goodMorning') : h < 18 ? t('goodDay') : t('goodEvening');
  const ctx = { recipes, favorites: favoriteIds, ratings, history, pantry, today };
  const rails = useMemo(() => {
    const pub = recipes.filter((r) => r.published);
    const dinner = pub.filter((r) => !['breakfast', 'desserts'].includes(r.category_id));
    const recent = [...new Set(history.map((h) => h.recipe_id))].map((id) => recipeById.get(id)).filter(Boolean) as Recipe[];
    return {
      forYou: recommend(ctx, 'forYou', 8),
      popular: [...pub].sort((a, b) => (avgRating(b.id) ?? (b.featured ? 4.5 : 3)) - (avgRating(a.id) ?? (a.featured ? 4.5 : 3))).slice(0, 8),
      quick: dinner.filter((r) => totalMinutes(r) <= 35),
      creamyPasta: pub.filter((r) => r.category_id === 'pasta' && r.tags.includes('creamy')),
      potato: pub.filter((r) => r.tags.includes('potatoes')),
      juicy: pub.filter((r) => r.tags.includes('juicy') || (['meat', 'homestyle'].includes(r.category_id) && r.tags.some((x) => ['beef', 'chicken', 'turkey'].includes(x)))),
      favs: pub.filter((r) => favoriteIds.has(r.id)),
      recent: recent.slice(0, 8),
    };
  }, [recipes, favoriteIds, ratings, history.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AppShell>
      <header className="pt-safe px-5">
        <div className="flex items-center justify-between pt-3">
          <div><p className="text-sm muted">{fmtDay(today, lang)}</p><p className="font-display text-lg font-bold">{greet}{profile?.display_name ? `, ${profile.display_name}` : ''}</p></div>
          <div className="flex gap-2">
            <Link href="/pantry" aria-label={t('pantry')} className="grid h-11 w-11 place-items-center rounded-full surface shadow-soft"><Refrigerator size={20} /></Link>
            <NotificationBell />
          </div>
        </div>
        <h1 className="h-display mb-6 mt-7 text-[34px] leading-[1.05]">{t('heroQuestion')}</h1>
      </header>
      <TodayCard />
      <MyShopping />
      <div className="mt-6 px-5"><PushCard /></div>
      <Generator />
      <Rail title={t('recommendedForYou')} recipes={rails.forYou} />
      <Rail title={t('ourFavorites')} recipes={rails.favs} />
      <Rail title={t('quickDinners')} recipes={rails.quick} />
      <Rail title={t('creamyPasta')} recipes={rails.creamyPasta} />
      <Rail title={t('potatoDishes')} recipes={rails.potato} />
      <Rail title={t('juicyMeat')} recipes={rails.juicy} />
      <Rail title={t('popularMeals')} recipes={rails.popular} />
      <Rail title={t('recentlyCooked')} recipes={rails.recent} />
      <div className="mt-10 px-5 text-center text-xs muted">OUR TABLE — {t('appTagline')}</div>
    </AppShell>
  );
}
