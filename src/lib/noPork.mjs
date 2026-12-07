// STRICT NO-PORK POLICY — client-side mirror of the database trigger (public.prohibited_terms).
// Used for: catalog build validation, admin recipe editor, recommendation/AI suggestions.
// The database trigger is the final authority: nothing prohibited can be saved even if this check is bypassed.
const L = '[^\\p{L}]';
const PATTERNS = [
  ['свин', 'свинина'], ['бекон', 'бекон'], [`(^|${L})шинк(а|и|у|ою|ці|ой)(${L}|$)`, 'шинка'], ['ветчин', 'ветчина'],
  ['панчет', 'панчета'], ['прошут', 'прошуто'], ['гуанчал', 'гуанчале'], ['хамон', 'хамон'], ['чоріз', 'чорізо'], ['чориз', 'чоризо'],
  ['саля', 'салямі'], ['пеперон', 'пепероні'], ['пепперон', 'пепперони'], [`(^|${L})сал(о|а|ом|і|е)(${L}|$)`, 'сало'],
  ['смал(ец|ець|ьц|ьцю|ьцем)', 'смалець'], ['желатин', 'желатин'], ['ковбас', 'ковбаса'], ['колбас', 'колбаса'], ['сосиск', 'сосиски'],
  ['сардельк', 'сардельки'], ['грудинк', 'грудинка'], ['шпик', 'шпик'], ['pork', 'pork'], ['bacon', 'bacon'], [`(^|${L})ham(${L}|$)`, 'ham'],
  ['lard', 'lard'], ['pancetta', 'pancetta'], ['prosciutto', 'prosciutto'], ['guanciale', 'guanciale'], ['chorizo', 'chorizo'],
  ['salami', 'salami'], ['pepperoni', 'pepperoni'], ['gelatin', 'gelatin'], ['speck', 'speck'], ['schwein', 'Schwein'],
  ['schinken', 'Schinken'], [`(^|${L})wurst`, 'Wurst'],
].map(([p, label]) => ({ re: new RegExp(p, 'iu'), label: String(label) }));

/**
 * Returns the label of the first prohibited term found, or null when the text is pork-free.
 * @param {unknown} text
 * @returns {string | null}
 */
export function findProhibited(text) {
  const t = String(text ?? '');
  for (const { re, label } of PATTERNS) if (re.test(t)) return label;
  return null;
}
/** @param {unknown} text */
export const isPorkFree = (text) => findProhibited(text) === null;
