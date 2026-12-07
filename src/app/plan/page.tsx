'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Plus, ShoppingBasket } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RecipePicker } from '@/components/RecipePicker';
import { Button, Chip, PageHeader, RecipeCover, Sheet, Stepper } from '@/components/ui';
import { useApp } from '@/lib/store';
import { addDays, fmtDay, fmtDuration, totalMinutes, weekStart } from '@/lib/format';
import type { MealType, PlanEntry } from '@/lib/types';

const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner'];

export default function PlanPage() {
  const { t, lang, today, plan, recipeById, nameOf, actions, notify } = useApp();
  const router = useRouter();
  const [ws, setWs] = useState(weekStart(today));
  const [slot, setSlot] = useState<{ date: string; meal: MealType } | null>(null);
  const [entry, setEntry] = useState<PlanEntry | null>(null);
  const [moving, setMoving] = useState(false); const [replacing, setReplacing] = useState(false);
  const [moveDate, setMoveDate] = useState(today); const [moveMeal, setMoveMeal] = useState<MealType>('dinner');
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const weekEntries = plan.filter((p) => p.date >= ws && p.date <= addDays(ws, 6));

  const generate = async () => {
    const n = await actions.generateShopping(ws, addDays(ws, 6));
    notify(t('listGenerated', { n })); router.push('/shopping');
  };

  return (
    <AppShell>
      <PageHeader eyebrow={`${fmtDay(ws, lang, { day: 'numeric', month: 'short' })} – ${fmtDay(addDays(ws, 6), lang, { day: 'numeric', month: 'short' })}`} title={t('weeklyMenu')}
        right={<div className="flex gap-1">
          <button aria-label="prev" onClick={() => setWs(addDays(ws, -7))} className="grid h-10 w-10 place-items-center rounded-full surface shadow-soft"><ChevronLeft size={18} /></button>
          <button onClick={() => setWs(weekStart(today))} className="h-10 rounded-full px-3 text-sm font-semibold surface shadow-soft">{t('today')}</button>
          <button aria-label="next" onClick={() => setWs(addDays(ws, 7))} className="grid h-10 w-10 place-items-center rounded-full surface shadow-soft"><ChevronRight size={18} /></button>
        </div>} />

      <div className="space-y-4 px-5">
        {days.map((d) => (
          <section key={d} className={clsx('card p-4', d === today && 'ring-2 ring-accent/50')}>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="font-display text-lg font-bold first-letter:uppercase">{fmtDay(d, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
              {d === today && <span className="text-xs font-semibold accent">{t('today')}</span>}
            </div>
            <div className="divide-y hairline">
              {MEALS.map((m) => {
                const items = weekEntries.filter((p) => p.date === d && p.meal === m);
                return (
                  <div key={m} className="flex items-start gap-3 py-2.5">
                    <span className="w-[70px] shrink-0 pt-2 text-xs font-semibold uppercase tracking-wider muted">{t(m)}</span>
                    <div className="min-w-0 flex-1 space-y-2">
                      {items.map((p) => {
                        const r = recipeById.get(p.recipe_id); if (!r) return null;
                        return (
                          <button key={p.id} onClick={() => { setEntry(p); setMoveDate(p.date); setMoveMeal(p.meal); }} className="flex w-full items-center gap-3 rounded-2xl surface-2 p-2 text-left">
                            <span className="h-11 w-11 shrink-0 overflow-hidden rounded-xl"><RecipeCover recipe={r} /></span>
                            <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{r.tr[lang].title}</span>
                              <span className="block text-xs muted">{fmtDuration(totalMinutes(r), lang)} · {t('portionsN', { n: p.servings })} · {t('addedBy', { name: nameOf(p.added_by) })}</span></span>
                          </button>
                        );
                      })}
                      <button onClick={() => setSlot({ date: d, meal: m })} className={clsx('flex items-center gap-1 rounded-full text-sm font-medium muted', items.length ? 'px-1' : 'h-11 w-full justify-center border border-dashed hairline')}>
                        <Plus size={16} />{t('addDish')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        <Button size="lg" className="w-full" disabled={!weekEntries.length} onClick={generate}><ShoppingBasket size={18} />{t('generateList')}</Button>
      </div>

      <RecipePicker open={!!slot} onClose={() => setSlot(null)} onPick={(r) => slot && actions.addPlan(slot.date, slot.meal, r.id)} />

      <Sheet open={!!entry && !moving && !replacing} onClose={() => setEntry(null)} title={entry ? recipeById.get(entry.recipe_id)?.tr[lang].title : ''}>
        {entry && (
          <div className="space-y-4">
            <div className="flex items-center justify-between"><span className="font-medium">{t('portions')}</span>
              <Stepper value={entry.servings} onChange={(n) => { actions.updatePlan(entry.id, { servings: n }); setEntry({ ...entry, servings: n }); }} /></div>
            <Link href={`/recipe?r=${recipeById.get(entry.recipe_id)?.slug}`} className="contents"><Button variant="soft" className="w-full">{t('viewRecipe')}</Button></Link>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="ghost" onClick={() => setMoving(true)}>{t('moveTo')}</Button>
              <Button variant="ghost" onClick={() => setReplacing(true)}>{t('change')}</Button>
            </div>
            <Button variant="danger" className="w-full" onClick={() => { actions.removePlan(entry.id); setEntry(null); }}>{t('remove')}</Button>
          </div>
        )}
      </Sheet>

      <Sheet open={moving} onClose={() => { setMoving(false); setEntry(null); }} title={t('chooseDay')}>
        <div className="flex flex-wrap gap-2">{Array.from({ length: 14 }, (_, i) => addDays(ws, i)).map((d) => (
          <Chip key={d} active={d === moveDate} onClick={() => setMoveDate(d)}>{fmtDay(d, lang, { weekday: 'short', day: 'numeric' })}</Chip>))}</div>
        <div className="mt-4 flex gap-2">{MEALS.map((m) => <Chip key={m} active={m === moveMeal} onClick={() => setMoveMeal(m)}>{t(m)}</Chip>)}</div>
        <Button className="mt-6 w-full" size="lg" onClick={() => { if (entry) actions.updatePlan(entry.id, { date: moveDate, meal: moveMeal }); setMoving(false); setEntry(null); }}>{t('save')}</Button>
      </Sheet>

      <RecipePicker open={replacing} onClose={() => { setReplacing(false); setEntry(null); }} onPick={async (r) => {
        if (!entry) return; await actions.removePlan(entry.id); await actions.addPlan(entry.date, entry.meal, r.id, entry.servings);
      }} />
    </AppShell>
  );
}
