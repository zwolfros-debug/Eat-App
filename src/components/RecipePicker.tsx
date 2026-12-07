'use client';
import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '@/lib/store';
import { Chip, Meta, RecipeCover, Sheet } from './ui';
import type { Recipe } from '@/lib/types';

export function matchesQuery(r: Recipe, q: string, ingName: (id: string) => string) {
  if (!q) return true;
  const s = q.toLowerCase();
  return [r.tr.uk.title, r.tr.ru.title, r.tr.uk.description, r.tr.ru.description, ...r.ingredients.map((i) => ingName(i.ingredient_id))].some((x) => x.toLowerCase().includes(s));
}

export function RecipePicker({ open, onClose, onPick, title }: { open: boolean; onClose: () => void; onPick: (r: Recipe) => void; title?: string }) {
  const { recipes, categories, lang, t, ingredientById } = useApp();
  const [q, setQ] = useState(''); const [cat, setCat] = useState<string | null>(null);
  const ingName = (id: string) => { const i = ingredientById.get(id); return i ? `${i.name_uk} ${i.name_ru}` : ''; };
  const list = useMemo(() => recipes.filter((r) => r.published && (!cat || r.category_id === cat) && matchesQuery(r, q, ingName))
    .sort((a, b) => a.tr[lang].title.localeCompare(b.tr[lang].title)), [recipes, cat, q, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title={title ?? t('chooseRecipe')}>
      <div className="relative"><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 muted" />
        <input className="field pl-11" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
        <Chip active={!cat} onClick={() => setCat(null)}>{t('all')}</Chip>
        {categories.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>{c.emoji} {lang === 'ru' ? c.name_ru : c.name_uk}</Chip>)}
      </div>
      <ul className="mt-4 space-y-2">
        {list.map((r) => (
          <li key={r.id}>
            <button onClick={() => { onPick(r); onClose(); }} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left active:surface-2">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl"><RecipeCover recipe={r} /></div>
              <div className="min-w-0"><div className="truncate font-semibold">{r.tr[lang].title}</div><Meta recipe={r} /></div>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
