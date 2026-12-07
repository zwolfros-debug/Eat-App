import { costTier, totalMinutes } from './format';
import { isPorkFree } from './noPork.mjs';
import type { HistoryEntry, PantryItem, Rating, Recipe } from './types';

export type RecMode = 'surprise' | 'quick' | 'pasta' | 'potatoes' | 'sauce' | 'restaurant' | 'budget' | 'forYou';

// Household preferences from the brief: pasta, potatoes, creamy/mushroom/tomato sauces, gravies, juicy meat,
// chicken, beef, turkey, fish, seafood.
const PREF_TAGS = ['pasta', 'potatoes', 'creamy', 'mushroom', 'tomato', 'gravy', 'sauce', 'juicy', 'chicken', 'beef', 'turkey', 'fish', 'seafood'];
const DINNER_CATS = new Set(['pasta', 'potatoes', 'meat', 'homestyle', 'soups', 'fish']);

export interface RecContext {
  recipes: Recipe[]; favorites: Set<string>; ratings: Rating[]; history: HistoryEntry[]; pantry: PantryItem[]; today: string;
  exclude?: Set<string>;
}

function daysBetween(a: string, b: string) { return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000); }

export function scoreRecipe(r: Recipe, ctx: RecContext, mode: RecMode): number {
  let s = 1;
  if (ctx.favorites.has(r.id)) s += 3;
  const rs = ctx.ratings.filter((x) => x.recipe_id === r.id);
  if (rs.length) s += (rs.reduce((a, b) => a + b.stars, 0) / rs.length - 3) * 1.5;
  s += r.tags.filter((t) => PREF_TAGS.includes(t)).length * 0.6;
  if (r.featured) s += 0.8;
  const last = ctx.history.filter((h) => h.recipe_id === r.id).map((h) => h.cooked_on).sort().pop();
  if (last) { const d = daysBetween(last, ctx.today); if (d <= 3) s -= 8; else if (d <= 7) s -= 5; else if (d <= 14) s -= 2; }
  const pantryIds = new Set(ctx.pantry.map((p) => p.ingredient_id).filter(Boolean));
  if (pantryIds.size) s += r.ingredients.filter((i) => pantryIds.has(i.ingredient_id)).length * 0.7;
  if (mode === 'quick') s += Math.max(0, 45 - totalMinutes(r)) / 10;
  if (mode === 'budget') s += costTier(r) === 'economical' ? 2 : 0;
  return s + Math.random() * 1.5; // gentle variety so suggestions don't repeat
}

export function filterByMode(r: Recipe, mode: RecMode): boolean {
  if (!isPorkFree(`${r.tr.uk.title} ${r.tr.ru.title} ${r.ingredients.map((i) => i.ingredient_id).join(' ')}`)) return false;
  switch (mode) {
    case 'quick': return DINNER_CATS.has(r.category_id) && totalMinutes(r) <= 35;
    case 'pasta': return r.category_id === 'pasta';
    case 'potatoes': return r.tags.includes('potatoes') || r.category_id === 'potatoes';
    case 'sauce': return DINNER_CATS.has(r.category_id) && ['creamy', 'sauce', 'gravy', 'tomato'].some((t) => r.tags.includes(t));
    case 'restaurant': return r.tags.includes('restaurant');
    case 'budget': return DINNER_CATS.has(r.category_id) && costTier(r) !== 'premium';
    default: return DINNER_CATS.has(r.category_id);
  }
}

export function recommend(ctx: RecContext, mode: RecMode, count = 3): Recipe[] {
  const pool = ctx.recipes.filter((r) => r.published && filterByMode(r, mode) && !ctx.exclude?.has(r.id));
  const scored = pool.map((r) => ({ r, s: scoreRecipe(r, ctx, mode) })).sort((a, b) => b.s - a.s);
  // diversity: avoid three dishes from one category when possible
  const out: Recipe[] = []; const cats = new Map<string, number>();
  for (const { r } of scored) {
    if (out.length >= count) break;
    if ((cats.get(r.category_id) ?? 0) >= (mode === 'pasta' || mode === 'potatoes' ? count : 1) && scored.length > count * 2) continue;
    out.push(r); cats.set(r.category_id, (cats.get(r.category_id) ?? 0) + 1);
  }
  for (const { r } of scored) { if (out.length >= count) break; if (!out.includes(r)) out.push(r); }
  return out;
}

/** Pantry matching: which recipes can be cooked with what's at home (staples & spices ignored). */
export function pantryMatches(recipes: Recipe[], pantry: PantryItem[], ignore: Set<string>) {
  const have = new Set(pantry.map((p) => p.ingredient_id).filter(Boolean) as string[]);
  return recipes.map((r) => {
    const needed = r.ingredients.filter((i) => !i.optional && !ignore.has(i.ingredient_id));
    const missing = needed.filter((i) => !have.has(i.ingredient_id)).map((i) => i.ingredient_id);
    return { recipe: r, missing, haveCount: needed.length - missing.length };
  }).filter((m) => m.haveCount > 0).sort((a, b) => a.missing.length - b.missing.length || b.haveCount - a.haveCount);
}
