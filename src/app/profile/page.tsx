'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bell, ChevronRight, Copy, Heart, LogOut, Refrigerator, Settings, Share, SquarePlus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Button, Chip, PageHeader, RecipeCover } from '@/components/ui';
import { useApp } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { VAPID_PUBLIC_KEY } from '@/lib/config';
import { fmtDay } from '@/lib/format';
import type { Lang } from '@/lib/types';

function b64ToUint8(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4); const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

function PushToggle() {
  const { t, me, notify } = useApp();
  const [state, setState] = useState<'idle' | 'on' | 'denied' | 'unsupported'>('idle');
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { setState('unsupported'); return; }
    if (Notification.permission === 'denied') setState('denied');
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => { if (s) setState('on'); }).catch(() => {});
  }, []);
  const enable = async () => {
    if (!VAPID_PUBLIC_KEY) { notify(t('pushNotConfigured')); return; }
    const perm = await Notification.requestPermission(); if (perm !== 'granted') { setState('denied'); return; }
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(VAPID_PUBLIC_KEY) });
    const j = sub.toJSON();
    const { error } = await supabase.from('push_subscriptions').upsert({ user_id: me, endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth }, { onConflict: 'endpoint' });
    if (error) notify(t('error')); else { setState('on'); notify(t('pushOn')); }
  };
  return (
    <div className="card p-5">
      <div className="flex items-center gap-3"><Bell size={20} /><span className="flex-1 font-semibold">{t('notifications')}</span>
        {state === 'on' ? <span className="text-sm font-semibold text-sage">✓ {t('pushOn')}</span> : <Button size="sm" disabled={state === 'unsupported'} onClick={enable}>{t('enablePush').split(' ').slice(0, 1).join(' ')}</Button>}</div>
      <p className="mt-2 text-sm muted">{state === 'denied' ? t('pushDenied') : state === 'on' ? '' : t('enablePush')}. {t('pushNeedsInstall')}</p>
    </div>
  );
}

export default function ProfilePage() {
  const { t, lang, profile, partner, household, actions, history, recipeById, favorites, me, notify } = useApp();
  const [name, setName] = useState(profile?.display_name ?? '');
  const myFavs = favorites.filter((f) => f.user_id === me).map((f) => recipeById.get(f.recipe_id)).filter(Boolean);
  return (
    <AppShell>
      <PageHeader eyebrow="OUR TABLE" title={t('profile')} />
      <div className="space-y-5 px-5">
        <div className="card p-5">
          <label className="eyebrow">{t('yourName')}</label>
          <div className="mt-2 flex gap-2"><input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
            <Button onClick={() => { actions.setProfileField({ display_name: name.trim() }); notify(t('saved')); }} disabled={!name.trim() || name === profile?.display_name}>{t('save')}</Button></div>
          <p className="eyebrow mt-5">{t('language')}</p>
          <div className="mt-2 flex gap-2">{(['uk', 'ru'] as Lang[]).map((l) => <Chip key={l} active={lang === l} onClick={() => actions.setProfileField({ language: l })}>{l === 'uk' ? 'Українська' : 'Русский'}</Chip>)}</div>
          <p className="eyebrow mt-5">{t('theme')}</p>
          <div className="mt-2 flex gap-2">{(['light', 'dark', 'system'] as const).map((th) => <Chip key={th} active={(profile?.theme ?? 'system') === th} onClick={() => actions.setProfileField({ theme: th })}>{t(th === 'light' ? 'themeLight' : th === 'dark' ? 'themeDark' : 'themeSystem')}</Chip>)}</div>
        </div>

        <div className="card p-5">
          <p className="eyebrow">{t('household')}</p>
          <div className="mt-3 flex items-center justify-between"><span className="muted">{t('partner')}</span><span className="font-semibold">{partner?.display_name ?? t('waitingPartner')}</span></div>
          {!partner && household && (
            <div className="mt-4 rounded-2xl surface-2 p-4 text-center">
              <p className="text-sm muted">{t('inviteCode')}</p>
              <button onClick={() => { navigator.clipboard?.writeText(household.invite_code); notify(t('saved')); }} className="mt-1 inline-flex items-center gap-2 font-display text-3xl font-extrabold tracking-[0.3em]">{household.invite_code}<Copy size={18} /></button>
              <p className="mt-2 text-xs muted">{t('inviteHint')}</p>
            </div>
          )}
        </div>

        <PushToggle />

        <div className="card divide-y hairline overflow-hidden">
          <Link href="/pantry" className="flex items-center gap-3 px-5 py-4"><Refrigerator size={20} /><span className="flex-1 font-medium">{t('pantry')}</span><ChevronRight size={18} className="muted" /></Link>
          <Link href="/admin" className="flex items-center gap-3 px-5 py-4"><Settings size={20} /><span className="flex-1 font-medium">{t('admin')}</span><ChevronRight size={18} className="muted" /></Link>
        </div>

        {myFavs.length > 0 && (
          <section><h2 className="eyebrow mb-2 flex items-center gap-2"><Heart size={14} />{t('favorites')}</h2>
            <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5">{myFavs.map((r) => r && (
              <Link key={r.id} href={`/recipe?r=${r.slug}`} className="w-32 shrink-0"><div className="aspect-square overflow-hidden rounded-2xl"><RecipeCover recipe={r} /></div><p className="mt-1.5 line-clamp-2 text-sm font-medium">{r.tr[lang].title}</p></Link>))}</div></section>
        )}

        <section><h2 className="eyebrow mb-2">{t('history')}</h2>
          {history.length ? <ul className="card divide-y hairline overflow-hidden">{history.slice(0, 15).map((h) => { const r = recipeById.get(h.recipe_id); return r && (
            <li key={h.id}><Link href={`/recipe?r=${r.slug}`} className="flex items-center justify-between px-5 py-3"><span className="font-medium">{r.tr[lang].title}</span><span className="text-xs muted">{fmtDay(h.cooked_on, lang, { day: 'numeric', month: 'short' })}</span></Link></li>); })}</ul>
            : <p className="text-sm muted">—</p>}
        </section>

        <div className="card p-5">
          <p className="flex items-center gap-2 font-semibold"><SquarePlus size={18} />{t('installApp')}</p>
          <p className="mt-2 flex items-start gap-2 text-sm muted"><Share size={16} className="mt-0.5 shrink-0" />{t('installSteps')}</p>
        </div>

        <Button variant="ghost" className="w-full" onClick={actions.signOut}><LogOut size={16} />{t('signOut')}</Button>
        <p className="pb-4 text-center text-xs muted">OUR TABLE · {t('appTagline')}</p>
      </div>
    </AppShell>
  );
}
