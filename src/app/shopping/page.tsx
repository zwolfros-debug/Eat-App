'use client';
import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { Check, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { AppShell } from '@/components/AppShell';
import { Button, Chip, Empty, PageHeader, Sheet } from '@/components/ui';
import { useApp } from '@/lib/store';
import { addDays, fmtQty, ingName, weekStart } from '@/lib/format';
import type { ShoppingItem } from '@/lib/types';

const AISLES = ['meat', 'fish', 'produce', 'dairy', 'grocery', 'frozen', 'bakery', 'spices', 'other'] as const;
const UNITS = ['', 'g', 'ml', 'pcs', 'tbsp', 'tsp', 'can', 'bunch'];

export default function ShoppingPage() {
  const { t, lang, shopping, ingredients, ingredientById, pantry, actions, today, nameOf, notify } = useApp();
  const [text, setText] = useState(''); const [edit, setEdit] = useState<ShoppingItem | null>(null);
  const pantryIds = new Set(pantry.map((p) => p.ingredient_id).filter(Boolean));
  const display = (s: ShoppingItem) => (s.ingredient_id ? ingName(ingredientById.get(s.ingredient_id), lang) || s.name : s.name);
  const suggestions = useMemo(() => {
    const q = text.trim().toLowerCase(); if (q.length < 2) return [];
    return ingredients.filter((i) => !i.is_staple && (i.name_uk.toLowerCase().includes(q) || i.name_ru.toLowerCase().includes(q))).slice(0, 5);
  }, [text, ingredients]);
  const groups = AISLES.map((a) => ({ aisle: a, items: shopping.filter((s) => (AISLES.includes(s.aisle as typeof AISLES[number]) ? s.aisle : 'other') === a).sort((x, y) => Number(x.checked) - Number(y.checked) || display(x).localeCompare(display(y))) })).filter((g) => g.items.length);
  const left = shopping.filter((s) => !s.checked).length;

  const add = async (ingredientId?: string) => {
    const ing = ingredientId ? ingredientById.get(ingredientId) : undefined;
    const name = ing ? ingName(ing, lang) : text.trim(); if (!name) return;
    await actions.addShopping(name, null, null, ing?.id ?? null, ing?.aisle ?? 'other'); setText('');
  };

  return (
    <AppShell>
      <PageHeader eyebrow={`${left} / ${shopping.length}`} title={t('shoppingList')}
        right={<button aria-label={t('generateList')} onClick={async () => { const ws = weekStart(today); const n = await actions.generateShopping(ws, addDays(ws, 6)); notify(t('listGenerated', { n })); }} className="grid h-11 w-11 place-items-center rounded-full surface shadow-soft"><RefreshCw size={18} /></button>} />
      <div className="px-5">
        <form onSubmit={(e) => { e.preventDefault(); const q = text.trim().toLowerCase(); const exact = suggestions.find((x) => x.name_uk.toLowerCase() === q || x.name_ru.toLowerCase() === q); add(exact?.id); }} className="relative">
          <input className="field pr-14" placeholder={t('addProduct')} value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" aria-label={t('addProduct')} className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl bg-ink-900 text-cream-50 dark:bg-cream-100 dark:text-ink-900"><Plus size={18} /></button>
        </form>
        {suggestions.length > 0 && <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">{suggestions.map((s) => <Chip key={s.id} onClick={() => add(s.id)}>{ingName(s, lang)}</Chip>)}</div>}

        {!shopping.length && <div className="mt-6"><Empty>{t('shoppingEmpty')}</Empty></div>}
        <div className="mt-6 space-y-6">
          {groups.map((g) => (
            <section key={g.aisle}>
              <h2 className="eyebrow mb-2">{t(`aisle_${g.aisle}`)}</h2>
              <ul className="card divide-y hairline overflow-hidden">
                <AnimatePresence initial={false}>
                  {g.items.map((s) => (
                    <motion.li key={s.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-3 px-4 py-3">
                      <button aria-label="check" onClick={() => actions.toggleShopping(s.id)} className={clsx('grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition', s.checked ? 'border-sage bg-sage text-white' : 'hairline')}>{s.checked && <Check size={15} strokeWidth={3} />}</button>
                      <button onClick={() => setEdit(s)} className="min-w-0 flex-1 text-left">
                        <span className={clsx('block text-[16px]', s.checked && 'muted line-through')}>{display(s)}</span>
                        <span className="block text-xs muted">
                          {s.source === 'plan' ? t('fromMenu') : nameOf(s.added_by)}
                          {s.ingredient_id && pantryIds.has(s.ingredient_id) && <span className="ml-2 font-semibold text-sage">· {t('atHome')}</span>}
                          {s.ingredient_id && ingredientById.get(s.ingredient_id)?.processed_check && <span className="ml-2 accent">· ⚠︎</span>}
                        </span>
                      </button>
                      {(s.amount != null || s.unit) && <span className={clsx('shrink-0 text-sm font-semibold tabular-nums', s.checked && 'muted')}>{fmtQty(s.amount, s.unit, lang)}</span>}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
        {shopping.some((s) => s.checked) && <Button variant="ghost" className="mt-6 w-full" onClick={actions.clearChecked}><Trash2 size={16} />{t('clearChecked')}</Button>}
      </div>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={t('edit')}>
        {edit && (
          <form className="space-y-3" onSubmit={async (e) => {
            e.preventDefault(); const f = new FormData(e.currentTarget);
            const amount = f.get('amount') ? Number(String(f.get('amount')).replace(',', '.')) : null;
            await actions.updateShopping(edit.id, { name: String(f.get('name') || edit.name), amount: Number.isFinite(amount as number) ? amount : null, unit: String(f.get('unit') || '') || null, aisle: String(f.get('aisle')) });
            setEdit(null);
          }}>
            <input name="name" className="field" defaultValue={display(edit)} placeholder={t('productName')} />
            <div className="grid grid-cols-2 gap-2">
              <input name="amount" inputMode="decimal" className="field" defaultValue={edit.amount ?? ''} placeholder={t('amount')} />
              <select name="unit" className="field" defaultValue={edit.unit ?? ''}>{UNITS.map((u) => <option key={u} value={u}>{u ? fmtQty(null, u, lang) : '—'}</option>)}</select>
            </div>
            <select name="aisle" className="field" defaultValue={edit.aisle}>{AISLES.map((a) => <option key={a} value={a}>{t(`aisle_${a}`)}</option>)}</select>
            <Button type="submit" className="w-full" size="lg">{t('save')}</Button>
            <Button variant="danger" className="w-full" onClick={() => { actions.removeShopping(edit.id); setEdit(null); }}>{t('remove')}</Button>
          </form>
        )}
      </Sheet>
    </AppShell>
  );
}
