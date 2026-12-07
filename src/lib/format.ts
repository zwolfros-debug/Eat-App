import type { CostTier, Ingredient, Lang, Recipe, RecipeIngredient, Unit } from './types';
import { TIMEZONE } from './config';

const UNIT: Record<string, [string, string]> = {
  g: ['г', 'г'], kg: ['кг', 'кг'], ml: ['мл', 'мл'], l: ['л', 'л'], pcs: ['шт.', 'шт.'], tbsp: ['ст. л.', 'ст. л.'], tsp: ['ч. л.', 'ч. л.'],
  clove: ['зубч.', 'зубч.'], pinch: ['дрібка', 'щепотка'], to_taste: ['за смаком', 'по вкусу'], bunch: ['пучок', 'пучок'],
  sprig: ['гілочки', 'веточки'], can: ['банка', 'банка'],
};
export const unitLabel = (u: string | null | undefined, lang: Lang) => (u ? UNIT[u]?.[lang === 'ru' ? 1 : 0] ?? u : '');

const FRACTIONS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾', '0.33': '⅓', '0.67': '⅔' };
export function fmtNumber(n: number): string {
  const whole = Math.floor(n); const frac = +(n - whole).toFixed(2);
  if (frac === 0) return String(whole);
  const f = FRACTIONS[String(frac)];
  if (f) return whole ? `${whole}${f}` : f;
  return String(+n.toFixed(1)).replace('.', ',');
}

/** Scales an amount and rounds it to something you can actually measure in a kitchen. */
export function scaleAmount(amount: number, factor: number, unit: Unit | string): number {
  const v = amount * factor;
  if (unit === 'g' || unit === 'ml') return v >= 100 ? Math.round(v / 10) * 10 : v >= 20 ? Math.round(v / 5) * 5 : Math.max(1, Math.round(v));
  if (unit === 'clove' || unit === 'sprig') return Math.max(1, Math.round(v));
  if (unit === 'pcs' || unit === 'can' || unit === 'tbsp' || unit === 'tsp' || unit === 'bunch') return Math.max(0.25, Math.round(v * 4) / 4);
  return v;
}

export function fmtQty(amount: number | null, unit: string | null, lang: Lang): string {
  if (unit === 'to_taste' || unit === 'pinch') return unitLabel(unit, lang);
  if (amount == null) return unitLabel(unit, lang);
  if ((unit === 'g' || unit === 'ml') && amount >= 1000) return `${fmtNumber(Math.round(amount / 100) / 10)} ${unitLabel(unit === 'g' ? 'kg' : 'l', lang)}`;
  return `${fmtNumber(amount)} ${unitLabel(unit, lang)}`;
}

export const ingName = (ing: Ingredient | undefined, lang: Lang) => (ing ? (lang === 'ru' ? ing.name_ru : ing.name_uk) : '');
export const riNote = (ri: RecipeIngredient, lang: Lang) => (lang === 'ru' ? ri.note_ru : ri.note_uk);

export const eur = (n: number) => new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }).format(n);
export const perPortion = (r: Recipe) => r.cost / Math.max(1, r.servings);
export function costTier(r: Recipe): CostTier {
  const p = perPortion(r);
  return p <= 3 ? 'economical' : p <= 6 ? 'medium' : 'premium';
}
export const totalMinutes = (r: Recipe) => r.prep_minutes + r.cook_minutes;
export function fmtDuration(min: number, lang: Lang) {
  if (min < 60) return `${min} ${lang === 'ru' ? 'мин' : 'хв'}`;
  const h = Math.floor(min / 60); const m = min % 60;
  return `${h} ${lang === 'ru' ? 'ч' : 'год'}${m ? ` ${m} ${lang === 'ru' ? 'мин' : 'хв'}` : ''}`;
}

// ---- Dates in Europe/Vienna ----
export function todayISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}
export function weekStart(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`); const dow = (d.getUTCDay() + 6) % 7; return addDays(iso, -dow);
}
export function fmtDay(iso: string, lang: Lang, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) {
  return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'uk-UA', { ...opts, timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
}
export function viennaHour(): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, hour: '2-digit', hour12: false }).format(new Date()));
}
export function timeAgo(iso: string, lang: Lang) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(lang === 'ru' ? 'ru' : 'uk', { numeric: 'auto' });
  if (diff < 60) return rtf.format(-Math.round(diff), 'second');
  if (diff < 3600) return rtf.format(-Math.round(diff / 60), 'minute');
  if (diff < 86400) return rtf.format(-Math.round(diff / 3600), 'hour');
  return rtf.format(-Math.round(diff / 86400), 'day');
}

/** Platform search URLs — real platform search pages, never invented video links. */
export function videoSearchUrl(platform: 'tiktok' | 'youtube', query: string) {
  const q = encodeURIComponent(query);
  return platform === 'tiktok' ? `https://www.tiktok.com/search?q=${q}` : `https://www.youtube.com/results?search_query=${q}`;
}
