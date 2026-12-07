// Builds src/data/catalog.json from the seed modules and validates it:
// - unique slugs and no duplicate titles
// - every ingredient id exists
// - STRICT NO-PORK check (same patterns as the database trigger)
// - both languages present for titles, descriptions and every step
import { writeFileSync, mkdirSync } from 'node:fs';
import { INGREDIENTS } from './ingredients.mjs';
import { PASTA } from './recipes-pasta.mjs';
import { POTATOES } from './recipes-potatoes.mjs';
import { MEAT } from './recipes-meat.mjs';
import { HOMESTYLE } from './recipes-homestyle.mjs';
import { OTHER } from './recipes-other.mjs';
import { findProhibited } from '../src/lib/noPork.mjs';
import { existsSync, readFileSync } from 'node:fs';
const MEDIA = existsSync(new URL('./media.json', import.meta.url)) ? JSON.parse(readFileSync(new URL('./media.json', import.meta.url), 'utf8')) : {};

export const CATEGORIES = [
  { id: 'pasta', uk: 'Паста', ru: 'Паста', emoji: '🍝', sort: 1 },
  { id: 'potatoes', uk: 'Картопля', ru: 'Картофель', emoji: '🥔', sort: 2 },
  { id: 'meat', uk: 'М’ясо та птиця', ru: 'Мясо и птица', emoji: '🍗', sort: 3 },
  { id: 'homestyle', uk: 'Домашня кухня', ru: 'Домашняя кухня', emoji: '🏡', sort: 4 },
  { id: 'soups', uk: 'Супи', ru: 'Супы', emoji: '🍲', sort: 5 },
  { id: 'fish', uk: 'Риба й морепродукти', ru: 'Рыба и морепродукты', emoji: '🐟', sort: 6 },
  { id: 'breakfast', uk: 'Сніданки', ru: 'Завтраки', emoji: '🍳', sort: 7 },
  { id: 'desserts', uk: 'Десерти', ru: 'Десерты', emoji: '🍰', sort: 8 },
];

const recipes = [...PASTA, ...POTATOES, ...MEAT, ...HOMESTYLE, ...OTHER].map((r) => ({ ...r, ...(MEDIA[r.slug] ?? {}) }));
const ingredients = INGREDIENTS.map(([id, uk, ru, aisle, price, per, gpu, flags = '']) => ({
  id, uk, ru, aisle, price, per, gpu: gpu ?? null, staple: flags.includes('s'), processed: flags.includes('p'),
}));
const ingIds = new Set(ingredients.map((i) => i.id));
const catIds = new Set(CATEGORIES.map((c) => c.id));
const errors = [];
const seen = new Set(); const titles = new Set();

for (const g of ingredients) {
  const hit = findProhibited(`${g.id} ${g.uk} ${g.ru}`);
  if (hit) errors.push(`ingredient ${g.id}: prohibited "${hit}"`);
}
for (const r of recipes) {
  if (seen.has(r.slug)) errors.push(`duplicate slug ${r.slug}`); seen.add(r.slug);
  if (titles.has(r.uk.t)) errors.push(`duplicate title ${r.uk.t}`); titles.add(r.uk.t);
  if (!catIds.has(r.cat)) errors.push(`${r.slug}: unknown category ${r.cat}`);
  for (const lang of ['uk', 'ru']) for (const k of ['t', 'd', 's']) if (!r[lang]?.[k]) errors.push(`${r.slug}: missing ${lang}.${k}`);
  for (const i of r.ing) if (!ingIds.has(i[0])) errors.push(`${r.slug}: unknown ingredient ${i[0]}`);
  r.steps.forEach((s, idx) => { if (s.length !== 8 || !s[2] || !s[3] || !s[5] || !s[6]) errors.push(`${r.slug}: step ${idx + 1} malformed`); });
  const text = [r.uk.t, r.uk.d, r.ru.t, r.ru.d, ...r.ing.map((i) => `${i[0]} ${i[3]?.uk ?? ''} ${i[3]?.ru ?? ''}`), ...r.steps.flatMap((s) => [s[2], s[3], s[5], s[6]])].join(' \n ');
  const hit = findProhibited(text);
  if (hit) errors.push(`${r.slug}: NO-PORK violation "${hit}"`);
}

if (errors.length) { console.error('Catalog validation FAILED:\n' + errors.join('\n')); process.exit(1); }

const { createHash } = await import('node:crypto');
const version = `v1-${recipes.length}-${createHash('sha1').update(JSON.stringify({ ingredients, recipes })).digest('hex').slice(0, 8)}`;
mkdirSync(new URL('../src/data/', import.meta.url), { recursive: true });
writeFileSync(new URL('../src/data/catalog.json', import.meta.url), JSON.stringify({ version, categories: CATEGORIES, ingredients, recipes }));
writeFileSync(new URL('../src/data/catalog-version.json', import.meta.url), JSON.stringify({ version, count: recipes.length }));
const byCat = Object.fromEntries(CATEGORIES.map((c) => [c.id, recipes.filter((r) => r.cat === c.id).length]));
console.log(`OK: ${recipes.length} recipes, ${ingredients.length} ingredients, version ${version}`, byCat);
