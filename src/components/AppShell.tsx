'use client';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BookOpen, CalendarDays, Home, Loader2, ShoppingBasket, User, WifiOff } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { parseDbError, useApp, useToastTimer } from '@/lib/store';
import { Button } from './ui';

const NAV = [
  { href: '/', icon: Home, key: 'navHome' }, { href: '/recipes', icon: BookOpen, key: 'navRecipes' }, { href: '/plan', icon: CalendarDays, key: 'navPlan' },
  { href: '/shopping', icon: ShoppingBasket, key: 'navShopping' }, { href: '/profile', icon: User, key: 'navProfile' },
] as const;

export function BottomNav() {
  const path = usePathname(); const { t, shopping, me } = useApp();
  const mine = shopping.filter((s) => !s.checked && s.assigned_to === me).length;
  const open = mine || shopping.filter((s) => !s.checked).length;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t hairline bg-[color:var(--bg)]/85 pb-[var(--safe-bottom)] backdrop-blur-xl">
      <div className="mx-auto grid max-w-xl grid-cols-5">
        {NAV.map(({ href, icon: Icon, key }) => {
          const active = href === '/' ? path === '/' : path.startsWith(href) || (href === '/recipes' && (path.startsWith('/recipe') || path.startsWith('/cook')));
          return (
            <Link key={href} href={href} className="relative flex h-[62px] flex-col items-center justify-center gap-1">
              {active && <motion.span layoutId="navdot" className="absolute top-0 h-[3px] w-8 rounded-full bg-accent" />}
              <span className="relative">
                <Icon size={22} strokeWidth={active ? 2.3 : 1.8} className={clsx(!active && 'muted')} />
                {href === '/shopping' && open > 0 && <span className="absolute -right-2.5 -top-1.5 min-w-[18px] rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-[18px] text-white">{open}</span>}
              </span>
              <span className={clsx('text-[10.5px] font-medium', !active && 'muted')}>{t(key)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function Toast() {
  const toast = useToastTimer();
  return (
    <AnimatePresence>
      {toast && (
        <motion.div key={toast.id} initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -30, opacity: 0 }}
          className="fixed inset-x-0 top-[calc(var(--safe-top)+10px)] z-[60] mx-auto w-fit max-w-[90%] rounded-full bg-ink-900 px-5 py-3 text-center text-sm font-medium text-cream-50 shadow-lift dark:bg-cream-100 dark:text-ink-900">
          {toast.text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Splash({ text }: { text?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-ink-900 text-cream-100">
      <div className="text-center">
        <div className="h-display text-3xl tracking-[0.2em]">OUR TABLE</div>
        <div className="mt-6 flex items-center justify-center gap-2 text-sm text-cream-300"><Loader2 className="animate-spin" size={16} />{text}</div>
      </div>
    </div>
  );
}

function Onboarding() {
  const { t, actions, notify, profile } = useApp();
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e) { const pe = parseDbError(e); notify(t(pe.key)); } finally { setBusy(false); }
  };
  return (
    <div className="pt-safe mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <p className="eyebrow">OUR TABLE</p>
      <h1 className="h-display mt-2 text-3xl">{t('onboardingTitle')}{profile?.display_name ? `, ${profile.display_name}` : ''}</h1>
      <p className="mt-3 muted">{t('onboardingText')}</p>
      <Button className="mt-8 w-full" size="lg" disabled={busy} onClick={() => run(actions.createHousehold)}>{t('createKitchen')}</Button>
      <div className="my-6 flex items-center gap-3 text-xs muted"><span className="h-px flex-1 bg-[color:var(--line)]" />{t('joinKitchen')}<span className="h-px flex-1 bg-[color:var(--line)]" /></div>
      <input className="field text-center font-display text-xl uppercase tracking-[0.3em]" maxLength={6} placeholder={t('enterCode')} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      <Button className="mt-3 w-full" variant="ghost" size="lg" disabled={busy || code.length < 6} onClick={() => run(() => actions.joinHousehold(code))}>{t('joinKitchen')}</Button>
      <button className="mt-10 text-sm muted underline" onClick={actions.signOut}>{t('signOut')}</button>
    </div>
  );
}

export function AppShell({ children, noNav }: { children: ReactNode; noNav?: boolean }) {
  const { status, t, online, catalogBusy, recipes } = useApp();
  const router = useRouter();
  useEffect(() => { if (status === 'signedOut') router.replace('/login'); }, [status, router]);
  if (status === 'loading' || status === 'signedOut') return <Splash text={t('loading')} />;
  if (status === 'onboarding') return <><Onboarding /><Toast /></>;
  if (catalogBusy && !recipes.length) return <Splash text={t('preparingCatalog')} />;
  return (
    <div className={clsx('mx-auto min-h-dvh max-w-xl', !noNav && 'pb-nav')}>
      {!online && (
        <div className="sticky top-0 z-30 flex items-center gap-2 bg-ink-900 px-5 pb-2 pt-[calc(var(--safe-top)+8px)] text-xs text-cream-100"><WifiOff size={14} />{t('offline')}</div>
      )}
      <motion.main initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>{children}</motion.main>
      {!noNav && <BottomNav />}
      <Toast />
    </div>
  );
}
