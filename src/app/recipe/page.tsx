'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import clsx from 'clsx';
import { CalendarDays, Check, ChefHat, ChevronLeft, Flame, Heart, Lightbulb, ShieldCheck, Thermometer, Timer } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { AddToPlan } from '@/components/AddToPlan';
import { Videos } from '@/components/Videos';
import { Button, Chip, Empty, RecipeCover, Stars, Stepper } from '@/components/ui';
import { useApp } from '@/lib/store';
import { eur, fmtDuration, fmtQty, ingName, riNote, scaleAmount, timeAgo, totalMinutes } from '@/lib/format';
import type { Comment, Recipe } from '@/lib/types';

function Ingredients({ recipe }: { recipe: Recipe }) {
  const { t, lang, ingredientById } = useApp();
  const [servings, setServings] = useState(recipe.servings);
  const key = `ot.check.${recipe.id}`;
  const [checked, setChecked] = useState<Set<string>>(new Set());
  useEffect(() => { try { setChecked(new Set(JSON.parse(localStorage.getItem(key) || '[]'))); } catch { /* ignore */ } }, [key]);
  const toggle = (id: string) => { const n = new Set(checked); if (n.has(id)) n.delete(id); else n.add(id); setChecked(n); localStorage.setItem(key, JSON.stringify([...n])); };
  const factor = servings / recipe.servings;
  const processed = recipe.ingredients.some((ri) => ingredientById.get(ri.ingredient_id)?.processed_check);
  return (
    <section>
      <div className="mb-3 flex items-center justify-between"><h2 className="eyebrow">{t('ingredients')}</h2><Stepper value={servings} onChange={setServings} /></div>
      <p className="-mt-1 mb-3 text-right text-xs muted">{t('portionsN', { n: servings })} · ≈ {eur(recipe.cost * factor)}</p>
      <ul className="card divide-y hairline overflow-hidden">
        {recipe.ingredients.map((ri) => {
          const ing = ingredientById.get(ri.ingredient_id); const on = checked.has(ri.id);
          const amt = ri.amount == null ? null : scaleAmount(ri.amount, factor, ri.unit);
          return (
            <li key={ri.id}>
              <button onClick={() => toggle(ri.id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <span className={clsx('grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition', on ? 'border-accent bg-accent text-white' : 'hairline')}>{on && <Check size={14} strokeWidth={3} />}</span>
                <span className={clsx('flex-1', on && 'muted line-through')}>
                  {ingName(ing, lang)}{ri.optional && <span className="text-xs muted"> · {t('optional')}</span>}
                  {riNote(ri, lang) && <span className="block text-xs muted">{riNote(ri, lang)}</span>}
                  {ing?.processed_check && <span className="block text-[11px] text-accent">⚠︎ {t('checkLabel')}</span>}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{fmtQty(amt, ri.unit, lang)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {processed && <p className="mt-2 text-xs muted">{t('noPorkBadge')}: {t('checkLabel')}</p>}
    </section>
  );
}

function Steps({ recipe }: { recipe: Recipe }) {
  const { t, lang } = useApp();
  return (
    <section>
      <h2 className="eyebrow mb-3">{t('steps')}</h2>
      <ol className="space-y-4">
        {recipe.steps.map((s, i) => (
          <li key={s.id} className="card p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink-900 font-display text-sm font-bold text-cream-50 dark:bg-cream-100 dark:text-ink-900">{i + 1}</span>
              <div className="flex-1">
                <h3 className="font-display text-[17px] font-bold leading-snug">{lang === 'ru' ? s.title_ru : s.title_uk}</h3>
                <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
                  {s.minutes ? <span className="inline-flex items-center gap-1 rounded-full surface-2 px-2.5 py-1"><Timer size={12} />{fmtDuration(s.minutes, lang)}</span> : null}
                  {s.temperature_c ? <span className="inline-flex items-center gap-1 rounded-full surface-2 px-2.5 py-1"><Thermometer size={12} />{s.temperature_c} °C</span> : null}
                </div>
              </div>
            </div>
            <p className="mt-3 text-[15.5px] leading-relaxed">{lang === 'ru' ? s.body_ru : s.body_uk}</p>
            {(lang === 'ru' ? s.tip_ru : s.tip_uk) && (
              <p className="mt-3 flex gap-2 rounded-2xl surface-2 p-3 text-sm"><Lightbulb size={16} className="mt-0.5 shrink-0 accent" /><span><b>{t('tip')}:</b> {lang === 'ru' ? s.tip_ru : s.tip_uk}</span></p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Feedback({ recipe }: { recipe: Recipe }) {
  const { t, lang, me, ratings, actions, nameOf, notify } = useApp();
  const [items, setItems] = useState<Comment[]>([]); const [kind, setKind] = useState<'comment' | 'note'>('comment'); const [text, setText] = useState('');
  useEffect(() => { actions.loadComments(recipe.id).then(setItems); }, [recipe.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = ratings.find((r) => r.user_id === me && r.recipe_id === recipe.id)?.stars ?? null;
  const shown = items.filter((c) => c.kind === kind && (kind === 'comment' || c.user_id === me));
  const send = async () => {
    const body = text.trim(); if (!body) return;
    await actions.addComment(recipe.id, kind, body); setText('');
    setItems(await actions.loadComments(recipe.id)); notify(t('saved'));
  };
  return (
    <section>
      <h2 className="eyebrow mb-3">{t('yourRating')}</h2>
      <div className="card flex items-center justify-between p-4"><Stars value={mine} onChange={(n) => actions.rate(recipe.id, n)} size={26} />
        <Button size="sm" variant="soft" onClick={async () => { await actions.markCooked(recipe.id); notify(t('cookedOk')); }}><Check size={16} />{t('markCooked')}</Button></div>
      <div className="mt-6 flex gap-2"><Chip active={kind === 'comment'} onClick={() => setKind('comment')}>{t('comments')}</Chip><Chip active={kind === 'note'} onClick={() => setKind('note')}>{t('notes')}</Chip></div>
      <div className="mt-3 flex gap-2">
        <textarea rows={2} className="field resize-none" placeholder={kind === 'note' ? t('writeNote') : t('writeComment')} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
        <Button onClick={send} disabled={!text.trim()} className="self-end">{t('send')}</Button>
      </div>
      <ul className="mt-4 space-y-3">
        {shown.map((c) => (
          <li key={c.id} className="rounded-2xl surface-2 p-4"><div className="flex justify-between text-xs muted"><span className="font-semibold">{nameOf(c.user_id)}</span><span>{timeAgo(c.created_at, lang)}</span></div>
            <p className="mt-1 whitespace-pre-wrap text-[15px]">{c.body}</p></li>
        ))}
      </ul>
    </section>
  );
}

function RecipeView({ recipe }: { recipe: Recipe }) {
  const { t, lang, actions, myFavoriteIds, avgRating, categories, todaySelection } = useApp();
  const router = useRouter();
  const [planOpen, setPlanOpen] = useState(false);
  const tr = recipe.tr[lang]; const cat = categories.find((c) => c.id === recipe.category_id);
  const fav = myFavoriteIds.has(recipe.id); const avg = avgRating(recipe.id);
  const isTonight = todaySelection?.recipe_id === recipe.id;
  useEffect(() => { if (location.hash === '#videos') setTimeout(() => document.getElementById('videos')?.scrollIntoView({ behavior: 'smooth' }), 300); }, []);
  return (
    <>
      <div className="relative aspect-[4/3.6] overflow-hidden rounded-b-4xl shadow-soft">
        <RecipeCover recipe={recipe} big />
        {recipe.image_url && recipe.image_credit && <span className="absolute bottom-3 right-4 rounded-full bg-black/35 px-2.5 py-1 text-[10px] text-white/90 backdrop-blur">{recipe.image_credit}</span>}
        <div className="pt-safe absolute inset-x-0 top-0 flex justify-between px-4">
          <button aria-label="back" onClick={() => (history.length > 1 ? router.back() : router.push('/recipes'))} className="mt-2 grid h-11 w-11 place-items-center rounded-full bg-black/30 text-white backdrop-blur-md"><ChevronLeft /></button>
          <button aria-label="favorite" onClick={() => actions.toggleFavorite(recipe.id)} className="mt-2 grid h-11 w-11 place-items-center rounded-full bg-black/30 text-white backdrop-blur-md"><Heart className={clsx(fav && 'fill-white')} size={20} /></button>
        </div>
      </div>
      <div className="px-5 pt-6">
        <p className="eyebrow">{cat?.emoji} {cat ? (lang === 'ru' ? cat.name_ru : cat.name_uk) : ''}</p>
        <h1 className="h-display mt-2 text-[30px] leading-[1.1]">{tr.title}</h1>
        <div className="mt-2 flex items-center gap-3"><Stars value={avg} size={16} /><span className="text-sm muted">{avg ? avg.toFixed(1) : t('noRatingsYet')}</span>
          <span className="ml-auto inline-flex items-center gap-1 rounded-full surface-2 px-2.5 py-1 text-[11px] font-semibold"><ShieldCheck size={12} className="text-sage" />{t('noPorkBadge')}</span></div>
        <p className="mt-4 text-[16px] leading-relaxed muted">{tr.description}</p>
        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          {[[t('prep'), fmtDuration(recipe.prep_minutes, lang)], [t('cook'), fmtDuration(recipe.cook_minutes, lang)], [t('total'), fmtDuration(totalMinutes(recipe), lang)],
            [t('difficulty'), t(`diff${recipe.difficulty}` as 'diff1')], [t('portions'), String(recipe.servings)], [t('price'), eur(recipe.cost)]].map(([k, v]) => (
            <div key={k} className="rounded-2xl surface px-1 py-3 shadow-soft"><div className="text-[10px] uppercase tracking-wider muted">{k}</div><div className="mt-0.5 font-semibold">{v}</div></div>
          ))}
        </div>
        <p className="mt-2 text-xs muted">{eur(recipe.cost / recipe.servings)} {t('perPortion')} · {t('priceEstimateNote')}</p>

        <div className="mt-6 grid grid-cols-2 gap-2">
          <Button variant="accent" size="lg" className="col-span-2" disabled={isTonight} onClick={() => actions.selectDinner(recipe.id)}>{isTonight ? `✓ ${t('todaysDinner')}` : t('selectTonight')}</Button>
          <Link href={`/cook?r=${recipe.slug}`} className="contents"><Button variant="soft"><ChefHat size={18} />{t('openCooking')}</Button></Link>
          <Button variant="soft" onClick={() => setPlanOpen(true)}><CalendarDays size={18} />{t('addToPlan')}</Button>
        </div>

        <div className="mt-10 space-y-10">
          <Videos recipe={recipe} />
          <Ingredients recipe={recipe} />
          <Steps recipe={recipe} />
          {recipe.calories != null && (
            <section>
              <h2 className="eyebrow mb-3">{t('nutrition')}</h2>
              <div className="grid grid-cols-4 gap-2 text-center">
                {[[<Flame key="f" size={14} className="mx-auto accent" />, `${recipe.calories}`, t('kcal')], [null, `${recipe.protein_g} ${t('g')}`, t('protein')], [null, `${recipe.carbs_g} ${t('g')}`, t('carbs')], [null, `${recipe.fat_g} ${t('g')}`, t('fat')]].map(([icon, v, k], i) => (
                  <div key={i} className="rounded-2xl surface p-3 shadow-soft">{icon}<div className="font-display text-lg font-bold">{v}</div><div className="text-[11px] muted">{k}</div></div>
                ))}
              </div>
            </section>
          )}
          <section><h2 className="eyebrow mb-3">{t('storage')}</h2><p className="card p-5 text-[15px] leading-relaxed">{tr.storage}</p></section>
          <Feedback recipe={recipe} />
        </div>
      </div>
      <AddToPlan recipe={recipe} open={planOpen} onClose={() => setPlanOpen(false)} />
    </>
  );
}

function RecipeRoute() {
  const params = useSearchParams(); const { recipeBySlug, t } = useApp();
  const recipe = recipeBySlug.get(params.get('r') ?? '');
  return recipe ? <RecipeView recipe={recipe} /> : <div className="p-5 pt-20"><Empty>{t('nothingFound')}</Empty></div>;
}

export default function RecipePage() {
  return <AppShell><Suspense><RecipeRoute /></Suspense></AppShell>;
}
