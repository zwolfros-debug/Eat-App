'use client';
import { AnimatePresence, motion } from 'framer-motion';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Check, ChevronLeft, ChevronRight, ListChecks, Pause, Play, RotateCcw, Thermometer, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Button, Empty, Sheet } from '@/components/ui';
import { useApp } from '@/lib/store';
import { fmtQty, ingName } from '@/lib/format';
import type { Recipe } from '@/lib/types';

function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const req = async () => { try { lock = await (navigator as unknown as { wakeLock: { request: (t: string) => Promise<typeof lock> } }).wakeLock.request('screen'); } catch { /* unsupported */ } };
    req(); const vis = () => { if (document.visibilityState === 'visible') req(); };
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); lock?.release().catch(() => {}); };
  }, []);
}

function beep() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; const ctx = new AC();
    [0, 0.35, 0.7].forEach((d) => { const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d + 0.3); o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.3); });
    navigator.vibrate?.([300, 120, 300]);
  } catch { /* ignore */ }
}

function StepTimer({ minutes, label }: { minutes: number; label: string }) {
  const { t } = useApp();
  const [left, setLeft] = useState(minutes * 60); const [running, setRunning] = useState(false); const endRef = useRef(0);
  useEffect(() => { setLeft(minutes * 60); setRunning(false); }, [minutes, label]);
  useEffect(() => {
    if (!running) return;
    endRef.current = Date.now() + left * 1000;
    const i = setInterval(() => {
      const l = Math.max(0, Math.round((endRef.current - Date.now()) / 1000)); setLeft(l);
      if (l === 0) { setRunning(false); beep(); }
    }, 250);
    return () => clearInterval(i);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  const mm = String(Math.floor(left / 60)).padStart(2, '0'); const ss = String(left % 60).padStart(2, '0');
  return (
    <div className={clsx('flex items-center gap-3 rounded-3xl p-3 pl-5', left === 0 ? 'bg-accent text-white' : 'surface-2')}>
      <div className="flex-1"><div className="text-xs font-semibold uppercase tracking-wider opacity-70">{left === 0 ? t('timerDone') : t('startTimer', { m: minutes })}</div>
        <div className="font-display text-4xl font-extrabold tabular-nums">{mm}:{ss}</div></div>
      <button aria-label="reset" onClick={() => { setRunning(false); setLeft(minutes * 60); }} className="grid h-12 w-12 place-items-center rounded-full surface"><RotateCcw size={20} /></button>
      <button aria-label="timer" onClick={() => setRunning(!running)} className="grid h-14 w-14 place-items-center rounded-full bg-ink-900 text-cream-50 dark:bg-cream-100 dark:text-ink-900">{running ? <Pause /> : <Play />}</button>
    </div>
  );
}

function Cooking({ recipe }: { recipe: Recipe }) {
  const { t, lang, ingredientById, todaySelection, actions, notify } = useApp();
  const router = useRouter();
  useWakeLock();
  const [i, setI] = useState(0); const [dir, setDir] = useState(1); const [listOpen, setListOpen] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const steps = recipe.steps; const s = steps[i]; const last = i === steps.length - 1;
  useEffect(() => { if (todaySelection?.recipe_id === recipe.id && ['selected', 'accepted', 'preparing'].includes(todaySelection.status)) actions.setDinnerStatus('cooking'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (d: number) => { setDir(d); setI((x) => Math.min(steps.length - 1, Math.max(0, x + d))); };
  const finish = async () => {
    if (todaySelection?.recipe_id === recipe.id) await actions.setDinnerStatus('completed'); else await actions.markCooked(recipe.id);
    notify(t('notif_dinner_completed')); router.replace(`/recipe?r=${recipe.slug}`);
  };
  if (!s) return <div className="p-6"><Empty>{t('nothingFound')}</Empty></div>;
  return (
    <div className="pt-safe flex min-h-dvh flex-col px-5 pb-[calc(var(--safe-bottom)+16px)]">
      <div className="flex items-center gap-3 pt-2">
        <button aria-label={t('close')} onClick={() => router.back()} className="grid h-11 w-11 place-items-center rounded-full surface shadow-soft"><X size={20} /></button>
        <div className="min-w-0 flex-1"><p className="eyebrow">{t('cookingMode')}</p><p className="truncate font-semibold">{recipe.tr[lang].title}</p></div>
        <button aria-label={t('ingredients')} onClick={() => setListOpen(true)} className="grid h-11 w-11 place-items-center rounded-full surface shadow-soft"><ListChecks size={20} /></button>
      </div>
      <div className="mt-4 flex gap-1.5">{steps.map((_, k) => <span key={k} className={clsx('h-1.5 flex-1 rounded-full transition', k <= i ? 'bg-accent' : 'surface-2')} />)}</div>
      <p className="mt-3 text-sm font-semibold muted">{t('stepOf', { a: i + 1, b: steps.length })}</p>

      <div className="relative flex-1">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div key={s.id} custom={dir} initial={{ x: dir * 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -dir * 40, opacity: 0 }} transition={{ duration: 0.22 }}
            drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.2} onDragEnd={(_, info) => { if (info.offset.x < -80) go(1); if (info.offset.x > 80) go(-1); }}>
            <h2 className="h-display mt-2 text-[30px] leading-tight">{lang === 'ru' ? s.title_ru : s.title_uk}</h2>
            {s.temperature_c ? <p className="mt-2 inline-flex items-center gap-1 rounded-full surface-2 px-3 py-1 text-sm font-semibold"><Thermometer size={14} />{s.temperature_c} °C</p> : null}
            <p className="mt-4 text-[21px] leading-[1.5]">{lang === 'ru' ? s.body_ru : s.body_uk}</p>
            {(lang === 'ru' ? s.tip_ru : s.tip_uk) && <p className="mt-5 rounded-3xl surface-2 p-4 text-[17px] leading-relaxed"><b>{t('tip')}:</b> {lang === 'ru' ? s.tip_ru : s.tip_uk}</p>}
            {s.minutes ? <div className="mt-6"><StepTimer minutes={s.minutes} label={s.id} /></div> : null}
          </motion.div>
        </AnimatePresence>
      </div>
      <p className="mb-3 mt-4 text-center text-xs muted">{t('screenAwake')}</p>
      <div className="grid grid-cols-2 gap-3">
        <Button size="lg" variant="ghost" disabled={i === 0} onClick={() => go(-1)}><ChevronLeft />{t('prev')}</Button>
        {last ? <Button size="lg" variant="accent" onClick={finish}><Check />{t('finish')}</Button> : <Button size="lg" onClick={() => go(1)}>{t('next')}<ChevronRight /></Button>}
      </div>

      <Sheet open={listOpen} onClose={() => setListOpen(false)} title={t('ingredients')}>
        <ul className="space-y-1">
          {recipe.ingredients.map((ri) => {
            const on = checked.has(ri.id);
            return (
              <li key={ri.id}><button onClick={() => { const n = new Set(checked); if (on) n.delete(ri.id); else n.add(ri.id); setChecked(n); }} className="flex w-full items-center gap-3 py-3 text-left text-lg">
                <span className={clsx('grid h-7 w-7 place-items-center rounded-full border-2', on ? 'border-accent bg-accent text-white' : 'hairline')}>{on && <Check size={16} />}</span>
                <span className={clsx('flex-1', on && 'muted line-through')}>{ingName(ingredientById.get(ri.ingredient_id), lang)}</span>
                <span className="font-semibold">{fmtQty(ri.amount, ri.unit, lang)}</span></button></li>
            );
          })}
        </ul>
      </Sheet>
    </div>
  );
}

function CookRoute() {
  const params = useSearchParams(); const { recipeBySlug, t } = useApp();
  const recipe = recipeBySlug.get(params.get('r') ?? '');
  return recipe ? <Cooking recipe={recipe} /> : <div className="p-5 pt-20"><Empty>{t('nothingFound')}</Empty></div>;
}
export default function CookPage() { return <AppShell noNav><Suspense><CookRoute /></Suspense></AppShell>; }
