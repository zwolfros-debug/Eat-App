'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { ChevronLeft, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { Button, Chip, Empty, RecipeCover, Sheet } from '@/components/ui';
import { useApp } from '@/lib/store';
import { addDays, fmtDay, ingName } from '@/lib/format';
import { pantryMatches } from '@/lib/recommend';

const QUICK = ['potatoes', 'chicken-breast', 'eggs', 'cream', 'hard-cheese', 'mushrooms', 'rice-long', 'pasta', 'onion', 'carrot', 'beef-mince', 'tomatoes', 'butter', 'milk'];

export default function PantryPage() {
  const { t, lang, pantry, ingredients, ingredientById, recipes, actions, today } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false); const [q, setQ] = useState(''); const [expires, setExpires] = useState('');
  const ignore = useMemo(() => new Set(ingredients.filter((i) => i.is_staple || i.aisle === 'spices').map((i) => i.id).concat(['sunflower-oil', 'olive-oil', 'sugar', 'flour'])), [ingredients]);
  const matches = useMemo(() => pantryMatches(recipes.filter((r) => r.published), pantry, ignore), [recipes, pantry, ignore]);
  const ready = matches.filter((m) => m.missing.length === 0); const almost = matches.filter((m) => m.missing.length > 0 && m.missing.length <= 3).slice(0, 8);
  const soon = pantry.filter((p) => p.expires_on && p.expires_on <= addDays(today, 3)).sort((a, b) => (a.expires_on! < b.expires_on! ? -1 : 1));
  const found = q.trim().length >= 2 ? ingredients.filter((i) => !i.is_staple && (i.name_uk.toLowerCase().includes(q.toLowerCase()) || i.name_ru.toLowerCase().includes(q.toLowerCase()))).slice(0, 8) : [];
  const has = new Set(pantry.map((p) => p.ingredient_id));
  const addIng = async (id: string) => { const ing = ingredientById.get(id); if (!ing || has.has(id)) return; await actions.addPantry(ingName(ing, lang), id, null, null, expires || null); setQ(''); };
  const name = (p: typeof pantry[0]) => (p.ingredient_id ? ingName(ingredientById.get(p.ingredient_id), lang) || p.name : p.name);

  return (
    <AppShell>
      <header className="pt-safe px-5 pb-4">
        <button aria-label="back" onClick={() => router.back()} className="mt-2 grid h-10 w-10 place-items-center rounded-full surface shadow-soft"><ChevronLeft size={18} /></button>
        <div className="mt-4 flex items-end justify-between"><div><p className="eyebrow">{t('pantryShort')}</p><h1 className="h-display text-[30px]">{t('pantry')}</h1></div>
          <Button size="sm" onClick={() => setOpen(true)}><Plus size={16} />{t('addToPantry')}</Button></div>
      </header>
      <div className="space-y-8 px-5">
        {soon.length > 0 && (
          <section><h2 className="eyebrow mb-2">{t('expiringSoon')}</h2>
            <div className="flex flex-wrap gap-2">{soon.map((p) => <span key={p.id} className={clsx('rounded-full px-3 py-1.5 text-sm font-medium', p.expires_on! < today ? 'bg-red-600/15 text-red-700 dark:text-red-300' : 'bg-accent/15 accent')}>{name(p)} · {fmtDay(p.expires_on!, lang, { day: 'numeric', month: 'short' })}</span>)}</div></section>
        )}
        <section>
          {!pantry.length ? <Empty>{t('pantryEmpty')}</Empty> : (
            <ul className="card divide-y hairline overflow-hidden">
              {pantry.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex-1"><span className="block">{name(p)}</span>{p.expires_on && <span className="text-xs muted">{t('expiresOn')}: {fmtDay(p.expires_on, lang, { day: 'numeric', month: 'long' })}</span>}</span>
                  <button aria-label={t('remove')} onClick={() => actions.removePantry(p.id)} className="grid h-9 w-9 place-items-center rounded-full surface-2"><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {[[t('canCookNow'), ready], [t('needFewMore'), almost]].map(([title, list]) => (list as typeof matches).length > 0 && (
          <section key={title as string}><h2 className="eyebrow mb-2">{title as string}</h2>
            <ul className="space-y-2">{(list as typeof matches).map((m) => (
              <li key={m.recipe.id}><Link href={`/recipe?r=${m.recipe.slug}`} className="card flex items-center gap-3 p-2.5">
                <span className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl"><RecipeCover recipe={m.recipe} /></span>
                <span className="min-w-0 flex-1"><span className="block font-semibold">{m.recipe.tr[lang].title}</span>
                  {m.missing.length > 0 && <span className="block truncate text-xs muted">{t('missing', { list: m.missing.map((id) => ingName(ingredientById.get(id), lang)).join(', ') })}</span>}</span>
              </Link></li>))}</ul></section>
        ))}
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title={t('addToPantry')}>
        <input className="field" placeholder={t('productName')} value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="mt-3 flex items-center gap-3 text-sm"><span className="muted">{t('expiresOn')}</span><input type="date" className="field flex-1" value={expires} onChange={(e) => setExpires(e.target.value)} /></label>
        <div className="mt-4 flex flex-wrap gap-2">
          {(found.length ? found.map((f) => f.id) : QUICK).map((id) => { const ing = ingredientById.get(id); if (!ing) return null;
            return <Chip key={id} active={has.has(id)} onClick={() => addIng(id)}>{has.has(id) ? '✓ ' : '+ '}{ingName(ing, lang)}</Chip>; })}
        </div>
        {q.trim().length >= 2 && !found.length && <Button className="mt-4 w-full" onClick={async () => { await actions.addPantry(q.trim(), null, null, null, expires || null); setQ(''); }}>+ {q.trim()}</Button>}
      </Sheet>
    </AppShell>
  );
}
