'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { translate, type DictKey } from './i18n';
import { addDays, todayISO, weekStart } from './format';
import { buildShoppingLines } from './shopping';
import catalogVersion from '@/data/catalog-version.json';
import type {
  AppNotification, Category, Comment, DinnerStatus, Favorite, HistoryEntry, Household, Ingredient, Lang, MealSelection, MealType,
  PantryItem, PlanEntry, Profile, Rating, Recipe, RecipeVideo, ShoppingItem,
} from './types';

type Status = 'loading' | 'signedOut' | 'onboarding' | 'ready';
type Op = { table: string; action: 'insert' | 'update' | 'delete' | 'upsert'; values?: Record<string, unknown>; match?: Record<string, unknown>; onConflict?: string };

const LS = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or unavailable */ } },
};
const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

const RECIPE_SELECT = 'id,slug,category_id,image_url,image_credit,prep_minutes,cook_minutes,difficulty,servings,calories,protein_g,carbs_g,fat_g,tags,featured,published,' +
  'recipe_translations(lang,title,description,storage),recipe_ingredients(*),recipe_steps(*),recipe_videos(*)';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toRecipe(row: any, costs: Map<string, number>): Recipe {
  const tr = { uk: { title: '', description: '', storage: '' }, ru: { title: '', description: '', storage: '' } } as Recipe['tr'];
  for (const t of row.recipe_translations ?? []) tr[t.lang as Lang] = { title: t.title, description: t.description, storage: t.storage };
  return {
    id: row.id, slug: row.slug, category_id: row.category_id, image_url: row.image_url, image_credit: row.image_credit ?? null, prep_minutes: row.prep_minutes, cook_minutes: row.cook_minutes,
    difficulty: row.difficulty, servings: row.servings, calories: row.calories, protein_g: row.protein_g, carbs_g: row.carbs_g, fat_g: row.fat_g,
    tags: row.tags ?? [], featured: row.featured, published: row.published, tr,
    ingredients: [...(row.recipe_ingredients ?? [])].sort((a, b) => a.sort - b.sort),
    steps: [...(row.recipe_steps ?? [])].sort((a, b) => a.position - b.position),
    videos: [...(row.recipe_videos ?? [])].sort((a: RecipeVideo, b: RecipeVideo) => platformRank(a.platform) - platformRank(b.platform) || Number(b.verified) - Number(a.verified)),
    cost: costs.get(row.id) ?? 0,
  };
}
// TikTok first, then YouTube, YouTube Shorts, other
export const platformRank = (p: string) => ({ tiktok: 0, youtube: 1, youtube_shorts: 2, other: 3 } as Record<string, number>)[p] ?? 4;

export function parseDbError(e: unknown): { key: DictKey; term?: string } {
  const msg = String((e as { message?: string })?.message ?? e ?? '');
  const m = msg.match(/NO_PORK_POLICY: prohibited ingredient "([^"]+)"/);
  if (m || msg.includes('NO_PORK_POLICY')) return { key: 'err_NO_PORK', term: m?.[1] ?? '' };
  for (const k of ['INVALID_CODE', 'HOUSEHOLD_FULL', 'HOUSEHOLD_ALREADY_EXISTS'] as const) if (msg.includes(k)) return { key: `err_${k}` as DictKey };
  if (/invalid login|invalid credentials/i.test(msg)) return { key: 'err_auth' };
  return { key: 'error' };
}

function useAppState() {
  const [status, setStatus] = useState<Status>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [partner, setPartner] = useState<Profile | null>(null);
  const [household, setHousehold] = useState<Household | null>(null);
  const [localLang, setLocalLang] = useState<Lang>('uk');
  const [online, setOnline] = useState(true);
  const [catalogBusy, setCatalogBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);

  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [selections, setSelections] = useState<MealSelection[]>([]);
  const [plan, setPlan] = useState<PlanEntry[]>([]);
  const [shopping, setShopping] = useState<ShoppingItem[]>([]);
  const [listId, setListId] = useState<string | null>(null);
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [today, setToday] = useState(todayISO());

  const lang: Lang = profile?.language ?? localLang;
  const t = useCallback((k: DictKey, v?: Record<string, string | number>) => translate(lang, k, v), [lang]);
  const me = session?.user.id ?? null;
  const hid = household?.id ?? null;

  const notify = useCallback((text: string) => setToast({ text, id: Date.now() }), []);

  // ---------- theme ----------
  useEffect(() => {
    const theme = profile?.theme ?? LS.get<'light' | 'dark' | 'system'>('ot.theme', 'system');
    LS.set('ot.theme', theme);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && mq.matches));
    apply(); mq.addEventListener('change', apply); return () => mq.removeEventListener('change', apply);
  }, [profile?.theme]);
  useEffect(() => { setLocalLang(LS.get<Lang>('ot.lang', 'uk')); }, []);
  useEffect(() => { document.documentElement.lang = lang === 'ru' ? 'ru' : 'uk'; LS.set('ot.lang', lang); }, [lang]);
  useEffect(() => { const i = setInterval(() => setToday(todayISO()), 60_000); return () => clearInterval(i); }, []);

  // ---------- offline outbox ----------
  const runOp = useCallback(async (op: Op) => {
    let q;
    const tbl = supabase.from(op.table);
    if (op.action === 'insert') q = tbl.insert(op.values!);
    else if (op.action === 'upsert') q = tbl.upsert(op.values!, { onConflict: op.onConflict });
    else if (op.action === 'update') q = tbl.update(op.values!).match(op.match!);
    else q = tbl.delete().match(op.match!);
    const { error } = await q;
    if (error) throw error;
  }, []);
  const exec = useCallback(async (op: Op) => {
    if (!navigator.onLine) { LS.set('ot.outbox', [...LS.get<Op[]>('ot.outbox', []), op]); return; }
    try { await runOp(op); } catch (e) {
      const msg = String((e as Error)?.message ?? '');
      if (/fetch|network|Failed/i.test(msg)) LS.set('ot.outbox', [...LS.get<Op[]>('ot.outbox', []), op]);
      else { const pe = parseDbError(e); notify(translate(lang, pe.key, { term: pe.term ?? '' })); throw e; }
    }
  }, [runOp, notify, lang]);
  const flushOutbox = useCallback(async () => {
    const ops = LS.get<Op[]>('ot.outbox', []); if (!ops.length) return;
    const rest: Op[] = [];
    for (const op of ops) { try { await runOp(op); } catch { rest.push(op); } }
    LS.set('ot.outbox', rest);
  }, [runOp]);

  // ---------- catalog ----------
  const loadCatalog = useCallback(async () => {
    const [rec, ing, cat, cost] = await Promise.all([
      supabase.from('recipes').select(RECIPE_SELECT),
      supabase.from('ingredients').select('*'),
      supabase.from('recipe_categories').select('*').order('sort'),
      supabase.from('recipe_costs').select('recipe_id,total_eur'),
    ]);
    if (rec.error || ing.error || cat.error || cost.error) throw rec.error ?? ing.error ?? cat.error ?? cost.error;
    const costs = new Map((cost.data ?? []).map((c) => [c.recipe_id as string, Number(c.total_eur)]));
    const rs = (rec.data ?? []).map((r) => toRecipe(r, costs));
    setRecipes(rs); setIngredients(ing.data as Ingredient[]); setCategories(cat.data as Category[]);
    LS.set('ot.catalog', { recipes: rs, ingredients: ing.data, categories: cat.data });
    return rs.length;
  }, []);

  const syncCatalog = useCallback(async (force = false) => {
    const { data: meta } = await supabase.from('app_meta').select('value').eq('key', 'catalog_version').maybeSingle();
    if (!force && meta?.value === catalogVersion.version) return false;
    setCatalogBusy(true);
    try {
      const bundle = (await import('@/data/catalog.json')).default;
      const { error } = await supabase.rpc('import_catalog', { payload: bundle, version: bundle.version });
      if (error) throw error;
      await loadCatalog();
      return true;
    } finally { setCatalogBusy(false); }
  }, [loadCatalog]);

  // ---------- household data ----------
  const loadHousehold = useCallback(async (h: string, userId: string) => {
    const from = addDays(weekStart(todayISO()), -14); const to = addDays(weekStart(todayISO()), 28);
    const [fav, rat, sel, pl, lists, items, pan, his, noti, mem] = await Promise.all([
      supabase.from('favorites').select('user_id,recipe_id'),
      supabase.from('ratings').select('user_id,recipe_id,stars'),
      supabase.from('meal_selections').select('*').gte('date', addDays(todayISO(), -30)),
      supabase.from('weekly_plans').select('*').gte('date', from).lte('date', to),
      supabase.from('shopping_lists').select('id').eq('household_id', h).limit(1),
      supabase.from('shopping_list_items').select('*').order('created_at'),
      supabase.from('pantry_items').select('*').order('created_at'),
      supabase.from('cooking_history').select('id,recipe_id,cooked_on,cooked_by').order('cooked_on', { ascending: false }).limit(200),
      supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('household_members').select('user_id').eq('household_id', h),
    ]);
    setFavorites((fav.data ?? []) as Favorite[]); setRatings((rat.data ?? []) as Rating[]);
    setSelections((sel.data ?? []) as MealSelection[]); setPlan((pl.data ?? []) as PlanEntry[]);
    setListId(lists.data?.[0]?.id ?? null); setShopping((items.data ?? []) as ShoppingItem[]);
    setPantry((pan.data ?? []) as PantryItem[]); setHistory((his.data ?? []) as HistoryEntry[]);
    setNotifications((noti.data ?? []) as AppNotification[]);
    const partnerId = (mem.data ?? []).map((m) => m.user_id).find((u) => u !== userId);
    if (partnerId) { const { data } = await supabase.from('profiles').select('*').eq('id', partnerId).maybeSingle(); setPartner(data as Profile | null); }
    else setPartner(null);
    LS.set('ot.household', { fav: fav.data, rat: rat.data, sel: sel.data, pl: pl.data, items: items.data, pan: pan.data, his: his.data });
  }, []);

  const bootstrap = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) { setStatus('signedOut'); setProfile(null); setHousehold(null); return; }
    // offline first paint from cache
    const cached = LS.get<{ recipes: Recipe[]; ingredients: Ingredient[]; categories: Category[] } | null>('ot.catalog', null);
    if (cached) { setRecipes(cached.recipes); setIngredients(cached.ingredients); setCategories(cached.categories); }
    const cachedProfile = LS.get<Profile | null>('ot.profile', null);
    const cachedHh = LS.get<Household | null>('ot.hh', null);
    if (!navigator.onLine && cachedProfile && cachedHh) {
      setProfile(cachedProfile); setHousehold(cachedHh);
      const c = LS.get<Record<string, unknown[]> | null>('ot.household', null);
      if (c) { setFavorites(c.fav as Favorite[]); setRatings(c.rat as Rating[]); setSelections(c.sel as MealSelection[]); setPlan(c.pl as PlanEntry[]); setShopping(c.items as ShoppingItem[]); setPantry(c.pan as PantryItem[]); setHistory(c.his as HistoryEntry[]); }
      setStatus('ready'); return;
    }
    try {
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
      setProfile(prof as Profile); LS.set('ot.profile', prof);
      const { data: mem } = await supabase.from('household_members').select('household_id').eq('user_id', s.user.id).maybeSingle();
      if (!mem) { setStatus('onboarding'); return; }
      const { data: hh } = await supabase.from('households').select('*').eq('id', mem.household_id).single();
      setHousehold(hh as Household); LS.set('ot.hh', hh);
      await Promise.all([loadCatalog(), loadHousehold(mem.household_id, s.user.id)]);
      setStatus('ready');
      syncCatalog(false).catch(() => { /* retried next launch */ });
    } catch {
      if (cachedProfile && cachedHh) { setProfile(cachedProfile); setHousehold(cachedHh); setStatus('ready'); }
      else setStatus('signedOut');
    }
  }, [loadCatalog, loadHousehold, syncCatalog]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => bootstrap(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((ev, s) => {
      if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') bootstrap(s);
      else if (ev === 'TOKEN_REFRESHED') setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [bootstrap]);

  // ---------- online / reconnect ----------
  useEffect(() => {
    const on = async () => {
      setOnline(true);
      await flushOutbox();
      if (hid && me) { loadHousehold(hid, me).catch(() => {}); loadCatalog().catch(() => {}); }
    };
    const off = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    const vis = () => { if (document.visibilityState === 'visible' && navigator.onLine && hid && me) { flushOutbox(); loadHousehold(hid, me).catch(() => {}); } };
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); document.removeEventListener('visibilitychange', vis); };
  }, [hid, me, flushOutbox, loadHousehold, loadCatalog]);

  // ---------- realtime ----------
  useEffect(() => {
    if (!hid || !me) return;
    type Row = Record<string, unknown>;
    function upsertBy<T>(setter: React.Dispatch<React.SetStateAction<T[]>>, key: (x: T) => string) {
      return (p: { eventType: string; new: Row; old: Row }) => setter((prev) => {
        if (p.eventType === 'DELETE') { const k = key(p.old as T); return prev.filter((x) => key(x) !== k); }
        const row = p.new as T; const k = key(row); const i = prev.findIndex((x) => key(x) === k);
        if (i === -1) return [...prev, row]; const copy = [...prev]; copy[i] = row; return copy;
      });
    }
    const f = `household_id=eq.${hid}`;
    const ch = supabase.channel(`hh-${hid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_selections', filter: f }, upsertBy<MealSelection>(setSelections, (x) => x.date))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'weekly_plans', filter: f }, upsertBy<PlanEntry>(setPlan, (x) => x.id))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_list_items', filter: f }, upsertBy<ShoppingItem>(setShopping, (x) => x.id))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pantry_items', filter: f }, upsertBy<PantryItem>(setPantry, (x) => x.id))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'favorites', filter: f }, upsertBy<Favorite>(setFavorites, (x) => `${x.user_id}|${x.recipe_id}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ratings', filter: f }, upsertBy<Rating>(setRatings, (x) => `${x.user_id}|${x.recipe_id}`))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'cooking_history', filter: f }, upsertBy<HistoryEntry>(setHistory, (x) => x.id))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recipe_videos' }, () => { loadCatalog().catch(() => {}); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `recipient_id=eq.${me}` }, (p) => {
        setNotifications((prev) => [p.new as AppNotification, ...prev]);
      })
      .subscribe((st) => { if (st === 'SUBSCRIBED') loadHousehold(hid, me).catch(() => {}); });
    return () => { supabase.removeChannel(ch); };
  }, [hid, me, loadHousehold, loadCatalog]);

  // ---------- derived ----------
  const recipeById = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);
  const recipeBySlug = useMemo(() => new Map(recipes.map((r) => [r.slug, r])), [recipes]);
  const ingredientById = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.recipe_id)), [favorites]);
  const myFavoriteIds = useMemo(() => new Set(favorites.filter((f) => f.user_id === me).map((f) => f.recipe_id)), [favorites, me]);
  const todaySelection = useMemo(() => selections.find((s) => s.date === today && s.status !== 'cancelled') ?? null, [selections, today]);
  const nameOf = useCallback((id: string | null | undefined) => (id === me ? profile?.display_name : id === partner?.id ? partner?.display_name : '') || '—', [me, profile, partner]);
  const avgRating = useCallback((rid: string) => { const rs = ratings.filter((r) => r.recipe_id === rid); return rs.length ? rs.reduce((a, b) => a + b.stars, 0) / rs.length : null; }, [ratings]);

  // ---------- push to partner ----------
  const pushPartner = useCallback(async (key: DictKey, vars: Record<string, string>, url: string) => {
    if (!partner || !session) return;
    const pl = partner.language;
    const title = translate(pl, key, { name: profile?.display_name ?? '', ...vars });
    const body = vars.dish ?? vars.item ?? '';
    try {
      await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ title, body, url }) });
    } catch { /* in-app notification still delivered via realtime */ }
  }, [partner, session, profile]);
  const dishTitle = useCallback((rid: string, l: Lang) => recipeById.get(rid)?.tr[l].title ?? '', [recipeById]);

  // ---------- actions ----------
  const actions = {
    async setProfileField(patch: Partial<Profile>) {
      if (!profile) { if (patch.language) setLocalLang(patch.language); return; }
      const next = { ...profile, ...patch }; setProfile(next); LS.set('ot.profile', next);
      await exec({ table: 'profiles', action: 'update', values: patch, match: { id: profile.id } });
    },
    async toggleFavorite(rid: string) {
      if (!me || !hid) return;
      if (myFavoriteIds.has(rid)) {
        setFavorites((f) => f.filter((x) => !(x.user_id === me && x.recipe_id === rid)));
        await exec({ table: 'favorites', action: 'delete', match: { user_id: me, recipe_id: rid } });
      } else {
        setFavorites((f) => [...f, { user_id: me, recipe_id: rid }]);
        await exec({ table: 'favorites', action: 'upsert', values: { household_id: hid, user_id: me, recipe_id: rid }, onConflict: 'user_id,recipe_id' });
      }
    },
    async rate(rid: string, stars: number) {
      if (!me || !hid) return;
      setRatings((r) => [...r.filter((x) => !(x.user_id === me && x.recipe_id === rid)), { user_id: me, recipe_id: rid, stars }]);
      await exec({ table: 'ratings', action: 'upsert', values: { household_id: hid, user_id: me, recipe_id: rid, stars, updated_at: new Date().toISOString() }, onConflict: 'user_id,recipe_id' });
    },
    async selectDinner(rid: string) {
      if (!me || !hid) return;
      const existing = selections.find((s) => s.date === today);
      const row: MealSelection = {
        id: existing?.id ?? uid(), household_id: hid, date: today, recipe_id: rid, selected_by: me, status: 'selected',
        suggested_recipe_id: null, suggested_by: null, updated_by: me, updated_at: new Date().toISOString(),
      };
      setSelections((s) => [...s.filter((x) => x.date !== today), row]);
      await exec({ table: 'meal_selections', action: 'upsert', values: { ...row }, onConflict: 'household_id,date' });
      pushPartner('notif_dinner_selected', { dish: dishTitle(rid, partner?.language ?? lang) }, `/recipe?r=${recipeById.get(rid)?.slug}`);
    },
    async setDinnerStatus(status: DinnerStatus) {
      if (!me || !todaySelection) return;
      setSelections((s) => s.map((x) => (x.id === todaySelection.id ? { ...x, status, updated_by: me } : x)));
      await exec({ table: 'meal_selections', action: 'update', values: { status, updated_by: me }, match: { id: todaySelection.id } });
      if (status === 'completed') setHistory((h) => [{ id: uid(), recipe_id: todaySelection.recipe_id, cooked_on: today, cooked_by: me }, ...h]);
      pushPartner(`notif_dinner_${status}` as DictKey, { dish: dishTitle(todaySelection.recipe_id, partner?.language ?? lang) }, '/');
    },
    async suggestDinner(rid: string) {
      if (!me || !todaySelection) return;
      setSelections((s) => s.map((x) => (x.id === todaySelection.id ? { ...x, suggested_recipe_id: rid, suggested_by: me } : x)));
      await exec({ table: 'meal_selections', action: 'update', values: { suggested_recipe_id: rid, suggested_by: me }, match: { id: todaySelection.id } });
      pushPartner('notif_dinner_suggested', { dish: dishTitle(rid, partner?.language ?? lang) }, '/');
    },
    async acceptSuggestion() {
      if (!todaySelection?.suggested_recipe_id) return;
      await actions.selectDinner(todaySelection.suggested_recipe_id);
    },
    async addPlan(date: string, meal: MealType, rid: string, servings = 2) {
      if (!me || !hid) return;
      const row: PlanEntry = { id: uid(), household_id: hid, date, meal, recipe_id: rid, servings, added_by: me };
      setPlan((p) => [...p, row]);
      await exec({ table: 'weekly_plans', action: 'insert', values: { ...row } });
      const last = LS.get<number>('ot.lastMenuPush', 0);
      if (Date.now() - last > 10 * 60_000) { LS.set('ot.lastMenuPush', Date.now()); pushPartner('notif_menu_changed', { dish: dishTitle(rid, partner?.language ?? lang) }, '/plan'); }
    },
    async removePlan(id: string) {
      setPlan((p) => p.filter((x) => x.id !== id));
      await exec({ table: 'weekly_plans', action: 'delete', match: { id } });
    },
    async updatePlan(id: string, patch: Partial<Pick<PlanEntry, 'date' | 'meal' | 'servings'>>) {
      setPlan((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      await exec({ table: 'weekly_plans', action: 'update', values: patch, match: { id } });
    },
    async generateShopping(fromDate: string, toDate: string) {
      if (!hid || !listId || !me) return 0;
      const entries = plan.filter((p) => p.date >= fromDate && p.date <= toDate);
      const lines = buildShoppingLines(entries, recipeById, ingredientById);
      const old = shopping.filter((s) => s.source === 'plan');
      const checkedKeys = new Set(old.filter((o) => o.checked).map((o) => `${o.ingredient_id}|${o.unit ?? ''}|${o.amount ?? ''}`));
      const rows: ShoppingItem[] = lines.map((l) => ({
        id: uid(), list_id: listId, household_id: hid, ingredient_id: l.ingredient_id, name: lang === 'ru' ? l.name_ru : l.name_uk,
        amount: l.amount, unit: l.unit, aisle: l.aisle, checked: checkedKeys.has(`${l.ingredient_id}|${l.unit ?? ''}|${l.amount ?? ''}`),
        checked_by: null, source: 'plan', added_by: me, created_at: new Date().toISOString(),
      }));
      setShopping((s) => [...s.filter((x) => x.source !== 'plan'), ...rows]);
      await exec({ table: 'shopping_list_items', action: 'delete', match: { list_id: listId, source: 'plan' } });
      if (rows.length) await exec({ table: 'shopping_list_items', action: 'insert', values: rows as unknown as Record<string, unknown> });
      return rows.length;
    },
    async addShopping(name: string, amount: number | null, unit: string | null, ingredientId: string | null, aisle: string) {
      if (!hid || !listId || !me) return;
      const row: ShoppingItem = { id: uid(), list_id: listId, household_id: hid, ingredient_id: ingredientId, name, amount, unit, aisle, checked: false, checked_by: null, source: 'manual', added_by: me, created_at: new Date().toISOString() };
      setShopping((s) => [...s, row]);
      await exec({ table: 'shopping_list_items', action: 'insert', values: { ...row } });
      pushPartner('notif_shopping_added', { item: name }, '/shopping');
    },
    async toggleShopping(id: string) {
      const it = shopping.find((s) => s.id === id); if (!it) return;
      const checked = !it.checked;
      setShopping((s) => s.map((x) => (x.id === id ? { ...x, checked, checked_by: checked ? me : null } : x)));
      await exec({ table: 'shopping_list_items', action: 'update', values: { checked, checked_by: checked ? me : null }, match: { id } });
    },
    async updateShopping(id: string, patch: Partial<Pick<ShoppingItem, 'name' | 'amount' | 'unit' | 'aisle'>>) {
      setShopping((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      await exec({ table: 'shopping_list_items', action: 'update', values: patch, match: { id } });
    },
    async removeShopping(id: string) {
      setShopping((s) => s.filter((x) => x.id !== id));
      await exec({ table: 'shopping_list_items', action: 'delete', match: { id } });
    },
    async clearChecked() {
      const ids = shopping.filter((s) => s.checked).map((s) => s.id);
      setShopping((s) => s.filter((x) => !x.checked));
      for (const id of ids) await exec({ table: 'shopping_list_items', action: 'delete', match: { id } });
    },
    async addPantry(name: string, ingredientId: string | null, amount: number | null, unit: string | null, expires: string | null) {
      if (!hid || !me) return;
      const row: PantryItem = { id: uid(), household_id: hid, ingredient_id: ingredientId, name, amount, unit, expires_on: expires, added_by: me, created_at: new Date().toISOString() };
      setPantry((p) => [...p, row]);
      await exec({ table: 'pantry_items', action: 'insert', values: { ...row } });
    },
    async removePantry(id: string) {
      setPantry((p) => p.filter((x) => x.id !== id));
      await exec({ table: 'pantry_items', action: 'delete', match: { id } });
    },
    async markCooked(rid: string) {
      if (!hid || !me) return;
      const row = { id: uid(), household_id: hid, recipe_id: rid, cooked_on: today, cooked_by: me };
      setHistory((h) => [row, ...h]);
      await exec({ table: 'cooking_history', action: 'insert', values: row });
    },
    async loadComments(rid: string): Promise<Comment[]> {
      const { data } = await supabase.from('comments').select('*').eq('recipe_id', rid).order('created_at', { ascending: false });
      return (data ?? []) as Comment[];
    },
    async addComment(rid: string, kind: 'comment' | 'note', body: string) {
      if (!hid || !me) return;
      await exec({ table: 'comments', action: 'insert', values: { id: uid(), household_id: hid, recipe_id: rid, user_id: me, kind, body } });
    },
    async markAllRead() {
      const unread = notifications.filter((n) => !n.read_at).map((n) => n.id); if (!unread.length) return;
      const now = new Date().toISOString();
      setNotifications((ns) => ns.map((n) => (n.read_at ? n : { ...n, read_at: now })));
      await supabase.from('notifications').update({ read_at: now }).in('id', unread);
    },
    async createHousehold() {
      const { error } = await supabase.rpc('create_household', { p_name: 'OUR TABLE' });
      if (error) throw error;
      await bootstrap((await supabase.auth.getSession()).data.session);
    },
    async joinHousehold(code: string) {
      const { error } = await supabase.rpc('join_household', { p_code: code });
      if (error) throw error;
      await bootstrap((await supabase.auth.getSession()).data.session);
    },
    async signOut() { await supabase.auth.signOut(); localStorage.removeItem('ot.household'); localStorage.removeItem('ot.hh'); localStorage.removeItem('ot.profile'); },
    reloadCatalog: loadCatalog,
    syncCatalog,
  };

  return {
    status, session, me, profile, partner, household, lang, t, online, catalogBusy, toast, notify,
    recipes, recipeById, recipeBySlug, ingredients, ingredientById, categories, favorites, favoriteIds, myFavoriteIds, ratings, avgRating,
    selections, todaySelection, plan, shopping, pantry, history, notifications, today, nameOf, setLocalLang, actions,
  };
}

export type AppState = ReturnType<typeof useAppState>;
const Ctx = createContext<AppState | null>(null);
export function AppProvider({ children }: { children: ReactNode }) {
  const state = useAppState();
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}
export function useApp() {
  const v = useContext(Ctx); if (!v) throw new Error('useApp outside provider'); return v;
}
export function useToastTimer() {
  const { toast } = useApp(); const [visible, setVisible] = useState(false); const tRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { if (!toast) return; setVisible(true); clearTimeout(tRef.current); tRef.current = setTimeout(() => setVisible(false), 2800); }, [toast]);
  return visible ? toast : null;
}
