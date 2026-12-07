'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Plus, RefreshCw, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Button, Chip, RecipeCover, Sheet } from '@/components/ui';
import { parseDbError, useApp } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { findProhibited } from '@/lib/noPork.mjs';
import { eur } from '@/lib/format';
import type { Platform, Recipe, RecipeIngredient, RecipeStep, Unit } from '@/lib/types';

const UNITS: Unit[] = ['g', 'ml', 'pcs', 'tbsp', 'tsp', 'clove', 'pinch', 'to_taste', 'bunch', 'sprig', 'can'];
const PLATFORMS: Platform[] = ['tiktok', 'youtube', 'youtube_shorts', 'other'];
type Tab = 'recipes' | 'videos' | 'prices';

function guessPlatform(url: string): Platform {
  if (/tiktok\.com/i.test(url)) return 'tiktok';
  if (/youtube\.com\/shorts\//i.test(url)) return 'youtube_shorts';
  if (/youtube\.com|youtu\.be/i.test(url)) return 'youtube';
  return 'other';
}

function RecipeEditor({ recipe, onClose }: { recipe: Recipe | null; onClose: () => void }) {
  const { t, lang, categories, ingredients, actions, notify, me } = useApp();
  const blank = (): Recipe => ({ id: '', slug: '', category_id: 'pasta', image_url: null, image_credit: null, prep_minutes: 10, cook_minutes: 20, difficulty: 1, servings: 2, calories: null, protein_g: null, carbs_g: null, fat_g: null,
    tags: [], featured: false, published: true, tr: { uk: { title: '', description: '', storage: '' }, ru: { title: '', description: '', storage: '' } }, ingredients: [], steps: [], videos: [], cost: 0 });
  const [r, setR] = useState<Recipe>(recipe ?? blank());
  const [busy, setBusy] = useState(false);
  useEffect(() => { setR(recipe ?? blank()); }, [recipe]); // eslint-disable-line react-hooks/exhaustive-deps
  const setTr = (l: 'uk' | 'ru', k: 'title' | 'description' | 'storage', v: string) => setR({ ...r, tr: { ...r.tr, [l]: { ...r.tr[l], [k]: v } } });
  const setIng = (i: number, patch: Partial<RecipeIngredient>) => setR({ ...r, ingredients: r.ingredients.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  const setStep = (i: number, patch: Partial<RecipeStep>) => setR({ ...r, steps: r.steps.map((x, k) => (k === i ? { ...x, ...patch } : x)) });

  const upload = async (file: File) => {
    const path = `${r.slug || 'recipe'}-${Date.now()}.${file.name.split('.').pop() || 'jpg'}`;
    const { error } = await supabase.storage.from('recipe-photos').upload(path, file, { upsert: true, contentType: file.type });
    if (error) { notify(t('error')); return; }
    setR({ ...r, image_url: supabase.storage.from('recipe-photos').getPublicUrl(path).data.publicUrl, image_credit: null });
  };

  const save = async () => {
    const all = [r.tr.uk.title, r.tr.ru.title, r.tr.uk.description, r.tr.ru.description, ...r.ingredients.map((i) => `${i.ingredient_id} ${i.note_uk ?? ''} ${i.note_ru ?? ''}`), ...r.steps.flatMap((s) => [s.title_uk, s.title_ru, s.body_uk, s.body_ru])].join(' ');
    const hit = findProhibited(all); if (hit) { notify(t('err_NO_PORK', { term: hit })); return; }
    if (!r.tr.uk.title || !r.tr.ru.title) return;
    setBusy(true);
    try {
      const slug = r.slug || r.tr.uk.title.toLowerCase().replace(/[^a-zа-яіїєґ0-9]+/gi, '-').slice(0, 50) + '-' + Date.now().toString(36);
      const base = { slug, category_id: r.category_id, image_url: r.image_url, image_credit: r.image_credit, prep_minutes: r.prep_minutes, cook_minutes: r.cook_minutes, difficulty: r.difficulty, servings: r.servings,
        calories: r.calories, protein_g: r.protein_g, carbs_g: r.carbs_g, fat_g: r.fat_g, tags: r.tags, featured: r.featured, published: r.published };
      const { data, error } = r.id ? await supabase.from('recipes').update(base).eq('id', r.id).select('id').single() : await supabase.from('recipes').insert(base).select('id').single();
      if (error) throw error; const id = data.id as string;
      const e1 = await supabase.from('recipe_translations').upsert([{ recipe_id: id, lang: 'uk', ...r.tr.uk }, { recipe_id: id, lang: 'ru', ...r.tr.ru }]); if (e1.error) throw e1.error;
      await supabase.from('recipe_ingredients').delete().eq('recipe_id', id);
      if (r.ingredients.length) { const e2 = await supabase.from('recipe_ingredients').insert(r.ingredients.map((i, k) => ({ recipe_id: id, ingredient_id: i.ingredient_id, amount: i.amount, unit: i.unit, note_uk: i.note_uk, note_ru: i.note_ru, optional: i.optional, sort: k + 1 }))); if (e2.error) throw e2.error; }
      await supabase.from('recipe_steps').delete().eq('recipe_id', id);
      if (r.steps.length) { const e3 = await supabase.from('recipe_steps').insert(r.steps.map((s, k) => ({ recipe_id: id, position: k + 1, minutes: s.minutes, temperature_c: s.temperature_c, title_uk: s.title_uk, title_ru: s.title_ru, body_uk: s.body_uk, body_ru: s.body_ru, tip_uk: s.tip_uk || null, tip_ru: s.tip_ru || null }))); if (e3.error) throw e3.error; }
      await actions.reloadCatalog(); notify(t('saved')); onClose();
    } catch (e) { const pe = parseDbError(e); notify(t(pe.key, { term: pe.term ?? '' })); } finally { setBusy(false); }
    void me;
  };

  return (
    <div className="space-y-4">
      <div className="relative aspect-[16/10] overflow-hidden rounded-3xl"><RecipeCover recipe={r} />
        <label className="absolute bottom-3 right-3 flex cursor-pointer items-center gap-2 rounded-full bg-black/50 px-4 py-2 text-sm font-semibold text-white backdrop-blur"><Upload size={16} />{t('uploadPhoto')}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label></div>
      {(['uk', 'ru'] as const).map((l) => (
        <div key={l} className="space-y-2 rounded-2xl surface-2 p-3">
          <p className="eyebrow">{l === 'uk' ? 'Українська' : 'Русский'}</p>
          <input className="field" placeholder={t('title')} value={r.tr[l].title} onChange={(e) => setTr(l, 'title', e.target.value)} />
          <textarea className="field" rows={2} placeholder={t('description')} value={r.tr[l].description} onChange={(e) => setTr(l, 'description', e.target.value)} />
          <textarea className="field" rows={2} placeholder={t('storage')} value={r.tr[l].storage} onChange={(e) => setTr(l, 'storage', e.target.value)} />
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs muted">{t('category')}<select className="field mt-1" value={r.category_id} onChange={(e) => setR({ ...r, category_id: e.target.value })}>{categories.map((c) => <option key={c.id} value={c.id}>{lang === 'ru' ? c.name_ru : c.name_uk}</option>)}</select></label>
        <label className="text-xs muted">{t('portions')}<input type="number" className="field mt-1" value={r.servings} onChange={(e) => setR({ ...r, servings: Math.max(1, +e.target.value) })} /></label>
        <label className="text-xs muted">{t('prep')}, {t('min')}<input type="number" className="field mt-1" value={r.prep_minutes} onChange={(e) => setR({ ...r, prep_minutes: +e.target.value })} /></label>
        <label className="text-xs muted">{t('cook')}, {t('min')}<input type="number" className="field mt-1" value={r.cook_minutes} onChange={(e) => setR({ ...r, cook_minutes: +e.target.value })} /></label>
        <label className="text-xs muted">{t('difficulty')}<select className="field mt-1" value={r.difficulty} onChange={(e) => setR({ ...r, difficulty: +e.target.value })}>{[1, 2, 3].map((d) => <option key={d} value={d}>{t(`diff${d}` as 'diff1')}</option>)}</select></label>
        <label className="text-xs muted">{t('kcal')}<input type="number" className="field mt-1" value={r.calories ?? ''} onChange={(e) => setR({ ...r, calories: e.target.value ? +e.target.value : null })} /></label>
      </div>
      <div className="flex gap-2"><Chip active={r.featured} onClick={() => setR({ ...r, featured: !r.featured })}>{t('featured')}</Chip><Chip active={r.published} onClick={() => setR({ ...r, published: !r.published })}>{t('published')}</Chip></div>

      <p className="eyebrow">{t('ingredients')}</p>
      {r.ingredients.map((ri, i) => (
        <div key={i} className="grid grid-cols-[1fr_70px_80px_36px] gap-1.5">
          <select className="field !px-2 text-sm" value={ri.ingredient_id} onChange={(e) => setIng(i, { ingredient_id: e.target.value })}>{ingredients.map((g) => <option key={g.id} value={g.id}>{lang === 'ru' ? g.name_ru : g.name_uk}</option>)}</select>
          <input className="field !px-2 text-sm" inputMode="decimal" value={ri.amount ?? ''} onChange={(e) => setIng(i, { amount: e.target.value ? +e.target.value.replace(',', '.') : null })} />
          <select className="field !px-1 text-sm" value={ri.unit} onChange={(e) => setIng(i, { unit: e.target.value as Unit })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
          <button aria-label={t('remove')} onClick={() => setR({ ...r, ingredients: r.ingredients.filter((_, k) => k !== i) })} className="grid place-items-center"><Trash2 size={16} /></button>
        </div>
      ))}
      <Button size="sm" variant="ghost" onClick={() => setR({ ...r, ingredients: [...r.ingredients, { id: '', ingredient_id: ingredients[0]?.id ?? '', amount: 100, unit: 'g', note_uk: null, note_ru: null, optional: false, sort: r.ingredients.length + 1 }] })}><Plus size={14} />{t('addIngredient')}</Button>

      <p className="eyebrow">{t('steps')}</p>
      {r.steps.map((s, i) => (
        <div key={i} className="space-y-1.5 rounded-2xl surface-2 p-3">
          <div className="flex items-center justify-between"><b>{t('step')} {i + 1}</b><button aria-label={t('remove')} onClick={() => setR({ ...r, steps: r.steps.filter((_, k) => k !== i) })}><Trash2 size={16} /></button></div>
          <div className="grid grid-cols-2 gap-1.5"><input type="number" className="field text-sm" placeholder={t('minutes')} value={s.minutes ?? ''} onChange={(e) => setStep(i, { minutes: e.target.value ? +e.target.value : null })} />
            <input type="number" className="field text-sm" placeholder={t('temperature')} value={s.temperature_c ?? ''} onChange={(e) => setStep(i, { temperature_c: e.target.value ? +e.target.value : null })} /></div>
          <input className="field text-sm" placeholder={`UA · ${t('stepTitle')}`} value={s.title_uk} onChange={(e) => setStep(i, { title_uk: e.target.value })} />
          <textarea className="field text-sm" rows={3} placeholder={`UA · ${t('stepBody')}`} value={s.body_uk} onChange={(e) => setStep(i, { body_uk: e.target.value })} />
          <input className="field text-sm" placeholder={`UA · ${t('tip')}`} value={s.tip_uk ?? ''} onChange={(e) => setStep(i, { tip_uk: e.target.value })} />
          <input className="field text-sm" placeholder={`RU · ${t('stepTitle')}`} value={s.title_ru} onChange={(e) => setStep(i, { title_ru: e.target.value })} />
          <textarea className="field text-sm" rows={3} placeholder={`RU · ${t('stepBody')}`} value={s.body_ru} onChange={(e) => setStep(i, { body_ru: e.target.value })} />
          <input className="field text-sm" placeholder={`RU · ${t('tip')}`} value={s.tip_ru ?? ''} onChange={(e) => setStep(i, { tip_ru: e.target.value })} />
        </div>
      ))}
      <Button size="sm" variant="ghost" onClick={() => setR({ ...r, steps: [...r.steps, { id: '', position: r.steps.length + 1, minutes: null, temperature_c: null, title_uk: '', title_ru: '', body_uk: '', body_ru: '', tip_uk: null, tip_ru: null }] })}><Plus size={14} />{t('addStep')}</Button>
      <Button size="lg" className="w-full" disabled={busy || !r.tr.uk.title || !r.tr.ru.title} onClick={save}>{t('save')}</Button>
    </div>
  );
}

function VideoManager() {
  const { t, lang, recipes, me, notify, actions } = useApp();
  const [rid, setRid] = useState(recipes[0]?.id ?? '');
  const recipe = recipes.find((r) => r.id === rid);
  const [url, setUrl] = useState(''); const [title, setTitle] = useState(''); const [creator, setCreator] = useState(''); const [duration, setDuration] = useState(''); const [ok, setOk] = useState(false);
  const add = async () => {
    if (!/^https:\/\/[^\s]+$/i.test(url.trim())) { notify(t('invalidUrl')); return; }
    const { error } = await supabase.from('recipe_videos').insert({ recipe_id: rid, platform: guessPlatform(url), url: url.trim(), title: title.trim(), creator: creator.trim() || null,
      duration_seconds: duration ? +duration : null, verified: ok, checked_at: ok ? new Date().toISOString() : null, added_by: me });
    if (error) notify(t('error')); else { setUrl(''); setTitle(''); setCreator(''); setDuration(''); setOk(false); await actions.reloadCatalog(); notify(t('saved')); }
  };
  const setVerified = async (id: string, v: boolean) => { await supabase.from('recipe_videos').update({ verified: v, checked_at: new Date().toISOString() }).eq('id', id); await actions.reloadCatalog(); };
  const del = async (id: string) => { await supabase.from('recipe_videos').delete().eq('id', id); await actions.reloadCatalog(); };
  return (
    <div className="space-y-3">
      <select className="field" value={rid} onChange={(e) => setRid(e.target.value)}>{[...recipes].sort((a, b) => a.tr[lang].title.localeCompare(b.tr[lang].title)).map((r) => <option key={r.id} value={r.id}>{r.tr[lang].title} {r.videos.length ? `(${r.videos.length})` : ''}</option>)}</select>
      {recipe?.videos.map((v) => (
        <div key={v.id} className="flex items-center gap-2 rounded-2xl surface-2 p-3 text-sm">
          <span className="flex-1"><b>{v.platform}</b> · {v.title}<a href={v.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs underline muted">{v.url}</a></span>
          <Chip active={v.verified} onClick={() => setVerified(v.id, !v.verified)}><ShieldCheck size={14} className="inline" /> {v.verified ? t('verified') : t('unverified')}</Chip>
          <button aria-label={t('remove')} onClick={() => del(v.id)}><Trash2 size={16} /></button>
        </div>
      ))}
      <div className="space-y-2 rounded-2xl border hairline p-3">
        <p className="eyebrow">{t('addVideo')} · TikTok → YouTube → Shorts</p>
        <input className="field" placeholder={t('videoUrl')} value={url} onChange={(e) => setUrl(e.target.value)} />
        <input className="field" placeholder={t('videoTitle')} value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="grid grid-cols-2 gap-2"><input className="field" placeholder={t('creator')} value={creator} onChange={(e) => setCreator(e.target.value)} /><input className="field" inputMode="numeric" placeholder={t('durationSec')} value={duration} onChange={(e) => setDuration(e.target.value)} /></div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1" />{t('markVerified')}</label>
        <Button className="w-full" disabled={!url || !title} onClick={add}>{t('addVideo')}</Button>
      </div>
      <p className="text-xs muted">{PLATFORMS.join(' · ')}</p>
    </div>
  );
}

function Prices() {
  const { t, lang, ingredients, actions, notify } = useApp();
  const [q, setQ] = useState('');
  const list = useMemo(() => ingredients.filter((i) => !i.is_staple && (i.name_uk + i.name_ru).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name_uk.localeCompare(b.name_uk)), [ingredients, q]);
  const save = async (id: string, v: string) => { const n = Number(v.replace(',', '.')); if (!Number.isFinite(n) || n < 0) return;
    const { error } = await supabase.from('ingredients').update({ price_eur: n, updated_at: new Date().toISOString() }).eq('id', id); if (error) notify(t('error')); else { await actions.reloadCatalog(); notify(t('saved')); } };
  return (
    <div>
      <p className="mb-3 text-xs muted">{t('priceEstimateNote')}</p>
      <input className="field mb-3" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="card divide-y hairline overflow-hidden">
        {list.map((i) => (
          <li key={i.id} className="flex items-center gap-2 px-4 py-2.5">
            <span className="flex-1 text-sm">{lang === 'ru' ? i.name_ru : i.name_uk}</span>
            <input className="field !w-24 !py-2 text-right text-sm" inputMode="decimal" defaultValue={i.price_eur ?? ''} onBlur={(e) => e.target.value !== String(i.price_eur ?? '') && save(i.id, e.target.value)} />
            <span className="w-12 text-xs muted">€/{i.price_per === 'pcs' ? (lang === 'ru' ? 'шт' : 'шт') : i.price_per}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AdminPage() {
  const { t, lang, recipes, actions, notify, catalogBusy } = useApp();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('recipes'); const [editing, setEditing] = useState<Recipe | null | undefined>(undefined); const [q, setQ] = useState('');
  const list = recipes.filter((r) => (r.tr.uk.title + r.tr.ru.title).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.tr[lang].title.localeCompare(b.tr[lang].title));
  return (
    <AppShell>
      <header className="pt-safe px-5 pb-4">
        <button aria-label="back" onClick={() => router.back()} className="mt-2 grid h-10 w-10 place-items-center rounded-full surface shadow-soft"><ChevronLeft size={18} /></button>
        <h1 className="h-display mt-4 text-[28px]">{t('admin')}</h1>
        <div className="mt-4 flex gap-2"><Chip active={tab === 'recipes'} onClick={() => setTab('recipes')}>{t('adminRecipes')}</Chip><Chip active={tab === 'videos'} onClick={() => setTab('videos')}>{t('adminVideos')}</Chip><Chip active={tab === 'prices'} onClick={() => setTab('prices')}>{t('adminPrices')}</Chip></div>
      </header>
      <div className="px-5">
        {tab === 'recipes' && (
          <>
            <div className="flex gap-2"><input className="field" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} /><Button onClick={() => setEditing(null)}><Plus size={16} /></Button></div>
            <ul className="mt-3 space-y-2">{list.map((r) => (
              <li key={r.id}><button onClick={() => setEditing(r)} className="flex w-full items-center gap-3 rounded-2xl surface p-2 text-left shadow-soft">
                <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl"><RecipeCover recipe={r} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.tr[lang].title}</span><span className="text-xs muted">{eur(r.cost)} · {r.videos.filter((v) => v.verified).length} video · {r.published ? '✓' : '—'}</span></span></button></li>))}</ul>
            <Button variant="ghost" className="mt-6 w-full" disabled={catalogBusy} onClick={async () => { await actions.syncCatalog(true); notify(t('synced')); }}><RefreshCw size={16} />{t('adminSync')}</Button>
          </>
        )}
        {tab === 'videos' && <VideoManager />}
        {tab === 'prices' && <Prices />}
      </div>
      <Sheet open={editing !== undefined} onClose={() => setEditing(undefined)} title={editing ? t('edit') : t('newRecipe')}>
        {editing !== undefined && <RecipeEditor recipe={editing} onClose={() => setEditing(undefined)} />}
      </Sheet>
    </AppShell>
  );
}
