import type { Ingredient, PlanEntry, Recipe } from './types';

export interface ListLine { ingredient_id: string; name_uk: string; name_ru: string; amount: number | null; unit: string | null; aisle: string }

/**
 * Combines all ingredients of the planned dishes into one list.
 * Scales by planned servings, merges identical ingredients (g+g, ml+ml, tbsp→ml, tsp→ml for liquids/fats),
 * skips staples (salt, pepper, water) and optional garnish.
 */
export function buildShoppingLines(plan: PlanEntry[], recipes: Map<string, Recipe>, ingredients: Map<string, Ingredient>): ListLine[] {
  const acc = new Map<string, ListLine>();
  for (const p of plan) {
    const r = recipes.get(p.recipe_id); if (!r) continue;
    const f = p.servings / Math.max(1, r.servings);
    for (const ri of r.ingredients) {
      const ing = ingredients.get(ri.ingredient_id); if (!ing || ing.is_staple || ri.optional) continue;
      let unit: string | null = ri.unit; let amount = ri.amount == null ? null : ri.amount * f;
      if (amount != null && (unit === 'tbsp' || unit === 'tsp') && (ing.price_per === 'l' || ing.price_per === 'kg')) {
        amount = amount * (unit === 'tbsp' ? 15 : 5); unit = ing.price_per === 'l' ? 'ml' : 'g';
      }
      if (unit === 'can' || unit === 'clove' || unit === 'sprig' || unit === 'bunch') { /* keep */ }
      if (unit === 'pinch' || unit === 'to_taste') { amount = null; unit = null; }
      const key = `${ri.ingredient_id}|${unit ?? ''}`;
      const cur = acc.get(key);
      if (cur) { if (cur.amount != null && amount != null) cur.amount += amount; }
      else acc.set(key, { ingredient_id: ri.ingredient_id, name_uk: ing.name_uk, name_ru: ing.name_ru, amount, unit, aisle: ing.aisle });
    }
  }
  // round to shoppable amounts
  for (const l of acc.values()) {
    if (l.amount == null) continue;
    if (l.unit === 'g' || l.unit === 'ml') l.amount = l.amount >= 100 ? Math.ceil(l.amount / 50) * 50 : Math.ceil(l.amount / 10) * 10;
    else l.amount = Math.ceil(l.amount * 2) / 2;
  }
  const order = ['meat', 'fish', 'produce', 'dairy', 'grocery', 'frozen', 'bakery', 'spices', 'other'];
  return [...acc.values()].sort((a, b) => order.indexOf(a.aisle) - order.indexOf(b.aisle) || a.name_uk.localeCompare(b.name_uk));
}
