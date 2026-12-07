'use client';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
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
type Who = 'all' | 'me' | 'partner';

function Avatar({ name, mine, size = 28 }: { name: string; mine: boolean; size?: number }) {
  return (
    <span style={{ width: size, height: size }} className={clsx('grid shrink-0 place-items-center rounded-full text-[12px] font-bold text-white', mine ? 'bg-accent' : 'bg-sage')}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Shopping() {
  const { t, lang, shopping, ingredients, ingredientById, pantry, actions, today, nameOf, notify, me, partner, profile } = useApp();
  const params = useSearchParams(); const router = useRouter();
  const [who, setWho] = useState<Who>('all');
  useEffect(() => { const w = params.get('who'); if (w === 'me' || w === 'partner' || w === 'all') setWho(w); }, [params]);
  const go = (w: Who) => { setWho(w); router.replace(w === 'all' ? '/shopping' : `/shopping?who=${w}`, { scroll: false }); };

  const [text, setText] = useState(''); const [edit, setEdit] = useState<ShoppingItem | null>(null); const [assignFor, setAssignFor] = useState<ShoppingItem | null>(null);
  const myName = profile?.display_name || '—'; const partnerName = partner?.display_name || '—';
  const targetId = who === 'me' ? me : who === 'partner' ? partner?.id ?? null : null;
  const pantryIds = new Set(pantry.map((p) => p.ingredient_id).filter(Boolean));
  const display = (s: ShoppingItem) => (s.ingredient_id ? ingName(ingredientById.get(s.ingredient_id), lang) || s.name : s.name);
  const suggestions = useMemo(() => {
    const q = text.trim().toLowerCase(); if (q.length < 2) return [];
    return ingredients.filter((i) => !i.is_staple && (i.name_uk.toLowerCase().includes(q) || i.name_ru.toLowerCase().includes(q))).slice(0, 5);
  }, [text, ingredients]);

  const visible = shopping.filter((s) => (who === 'all' ? true : s.assigned_to === targetId));
  const count = (id: string | null | undefined) => shopping.filter((s) => !s.checked && s.assigned_to === id).length;
  const groups = AISLES.map((a) => ({ aisle: a, items: visible.filter((s) => (AISLES.includes(s.aisle as typeof AISLES[number]) ? s.aisle : 'other') === a)
    .sort((x, y) => Number(x.checked) - Number(y.checked) || display(x).localeCompare(display(y))) })).filter((g) => g.items.length);
  const left = visible.filter((s) => !s.checked).length;

  const add = async (ingredientId?: string) => {
    const ing = ingredientId ? ingredientById.get(ingredientId) : undefined;
    const name = ing ? ingName(ing, lang) : text.trim(); if (!name) return;
    await actions.addShopping(name, null, null, ing?.id ?? null, ing?.aisle ?? 'other', targetId);
    if (targetId && targetId !== me) notify(t('shopAssignedToast', { name: partnerName }));
    setText('');
  };
  const assign = async (item: ShoppingItem, userId: string | null) => {
    await actions.assignShopping(item.id, userId);
    if (userId && userId !== me) notify(t('shopAssignedToast', { name: partnerName }));
    setAssignFor(null);
  };

  const tabs: { key: Who; label: string; n: number; id?: string | null }[] = [
    { key: 'all', label: t('shopAll'), n: shopping.filter((s) => !s.checked).length },
    { key: 'me', label: myName, n: count(me), id: me },
    ...(partner ? [{ key: 'partner' as Who, label: partnerName, n: count(partner.id), id: partner.id }] : []),
  ];

  return (
    <AppShell>
      <PageHeader eyebrow={`${left} / ${visible.length}`} title={who === 'me' ? t('shopForMe') : who === 'partner' ? t('shopFor', { name: partnerName }) : t('shoppingList')}
        right={<button aria-label={t('generateList')} onClick={async () => { const ws = weekStart(today); const n = await actions.generateShopping(ws, addDays(ws, 6)); notify(t('listGenerated', { n })); }} className="grid h-11 w-11 place-items-center rounded-full surface shadow-soft"><RefreshCw size={18} /></button>} />

      {/* person tabs */}
      <div className="px-5">
        <div className="grid grid-flow-col gap-1 rounded-2xl p-1 surface-2">
          {tabs.map((tb) => (
            <button key={tb.key} onClick={() => go(tb.key)} className={clsx('relative flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition', who === tb.key ? 'surface shadow-soft' : 'muted')}>
              {tb.key !== 'all' && <Avatar name={tb.label} mine={tb.key === 'me'} size={22} />}
              <span className="truncate">{tb.label}</span>
              {tb.n > 0 && <span className={clsx('min-w-[20px] rounded-full px-1.5 text-[11px] leading-5', who === tb.key ? 'bg-accent text-white' : 'bg-ink-400/20')}>{tb.n}</span>}
            </button>
          ))}
        </div>

        <form className="relative mt-4" onSubmit={(e) => { e.preventDefault(); const q = text.trim().toLowerCase(); const exact = suggestions.find((x) => x.name_uk.toLowerCase() === q || x.name_ru.toLowerCase() === q); add(exact?.id); }}>
          <input className="field pr-14" placeholder={who === 'all' ? t('addProduct') : `${t('addProduct')} → ${who === 'me' ? myName : partnerName}`} value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" aria-label={t('addProduct')} className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl bg-ink-900 text-cream-50 dark:bg-cream-100 dark:text-ink-900"><Plus size={18} /></button>
        </form>
        {suggestions.length > 0 && <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">{suggestions.map((s) => <Chip key={s.id} onClick={() => add(s.id)}>{ingName(s, lang)}</Chip>)}</div>}

        {!visible.length && <div className="mt-6"><Empty>{who === 'all' ? t('shoppingEmpty') : `${t('shopFor', { name: who === 'me' ? myName : partnerName })} — 0`}</Empty></div>}
        <div className="mt-6 space-y-6">
          {groups.map((g) => (
            <section key={g.aisle}>
              <h2 className="eyebrow mb-2">{t(`aisle_${g.aisle}`)}</h2>
              <ul className="card divide-y hairline overflow-hidden">
                <AnimatePresence initial={false}>
                  {g.items.map((s) => {
                    const assignee = s.assigned_to ? nameOf(s.assigned_to) : null;
                    return (
                      <motion.li key={s.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-3 px-4 py-3">
                        <button aria-label="check" onClick={() => actions.toggleShopping(s.id)} className={clsx('grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition', s.checked ? 'border-sage bg-sage text-white' : 'hairline')}>{s.checked && <Check size={15} strokeWidth={3} />}</button>
                        <button onClick={() => setEdit(s)} className="min-w-0 flex-1 text-left">
                          <span className={clsx('block text-[16px]', s.checked && 'muted line-through')}>{display(s)}</span>
                          <span className="block text-xs muted">
                            {(s.amount != null || s.unit) && <span className="font-semibold">{fmtQty(s.amount, s.unit, lang)} · </span>}
                            {s.source === 'plan' ? t('fromMenu') : nameOf(s.added_by)}
                            {s.ingredient_id && pantryIds.has(s.ingredient_id) && <span className="ml-1 font-semibold text-sage">· {t('atHome')}</span>}
                            {s.ingredient_id && ingredientById.get(s.ingredient_id)?.processed_check && <span className="ml-1 accent">· ⚠︎</span>}
                          </span>
                        </button>
                        <button aria-label={t('shopAssign')} onClick={() => setAssignFor(s)} className="shrink-0">
                          {assignee ? <Avatar name={assignee} mine={s.assigned_to === me} /> : <span className="grid h-7 w-7 place-items-center rounded-full border border-dashed hairline text-xs muted">+</span>}
                        </button>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
        {visible.some((s) => s.checked) && <Button variant="ghost" className="mt-6 w-full" onClick={actions.clearChecked}><Trash2 size={16} />{t('clearChecked')}</Button>}
      </div>

      {/* who buys it */}
      <Sheet open={!!assignFor} onClose={() => setAssignFor(null)} title={t('shopAssign')}>
        {assignFor && (
          <div className="space-y-2">
            <p className="mb-3 font-semibold">{display(assignFor)}</p>
            {[{ id: me, name: myName, mine: true }, ...(partner ? [{ id: partner.id, name: partnerName, mine: false }] : [])].map((p) => (
              <button key={p.id} onClick={() => assign(assignFor, p.id)} className={clsx('flex w-full items-center gap-3 rounded-2xl p-3 text-left', assignFor.assigned_to === p.id ? 'surface-2 ring-2 ring-accent/40' : 'surface-2')}>
                <Avatar name={p.name} mine={p.mine} size={36} /><span className="flex-1 font-semibold">{t('shopFor', { name: p.name })}</span>{assignFor.assigned_to === p.id && <Check size={18} className="accent" />}
              </button>
            ))}
            <button onClick={() => assign(assignFor, null)} className="flex w-full items-center gap-3 rounded-2xl p-3 text-left surface-2">
              <span className="grid h-9 w-9 place-items-center rounded-full border border-dashed hairline muted">?</span><span className="flex-1 font-semibold">{t('shopNobody')}</span>{!assignFor.assigned_to && <Check size={18} className="accent" />}
            </button>
          </div>
        )}
      </Sheet>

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

export default function ShoppingPage() { return <Suspense><Shopping /></Suspense>; }
