'use client';
import { useState } from 'react';
import { useApp } from '@/lib/store';
import { addDays, fmtDay } from '@/lib/format';
import { Button, Chip, Sheet, Stepper } from './ui';
import type { MealType, Recipe } from '@/lib/types';

export function AddToPlan({ recipe, open, onClose }: { recipe: Recipe; open: boolean; onClose: () => void }) {
  const { t, lang, today, actions, notify } = useApp();
  const [date, setDate] = useState(today); const [meal, setMeal] = useState<MealType>(recipe.category_id === 'breakfast' ? 'breakfast' : 'dinner');
  const [servings, setServings] = useState(2);
  const days = Array.from({ length: 10 }, (_, i) => addDays(today, i));
  return (
    <Sheet open={open} onClose={onClose} title={t('addToPlan')}>
      <p className="mb-3 font-semibold">{recipe.tr[lang].title}</p>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
        {days.map((d) => <Chip key={d} active={d === date} onClick={() => setDate(d)}>{d === today ? t('today') : fmtDay(d, lang, { weekday: 'short', day: 'numeric' })}</Chip>)}
      </div>
      <div className="mt-4 flex gap-2">{(['breakfast', 'lunch', 'dinner'] as MealType[]).map((m) => <Chip key={m} active={m === meal} onClick={() => setMeal(m)}>{t(m)}</Chip>)}</div>
      <div className="mt-5 flex items-center justify-between"><span className="font-medium">{t('portions')}</span><Stepper value={servings} onChange={setServings} /></div>
      <Button className="mt-6 w-full" size="lg" onClick={async () => { await actions.addPlan(date, meal, recipe.id, servings); notify(t('planAdded')); onClose(); }}>{t('save')}</Button>
    </Sheet>
  );
}
