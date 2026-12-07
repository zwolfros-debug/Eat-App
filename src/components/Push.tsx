'use client';
import { useCallback, useEffect, useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { useApp } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { VAPID_PUBLIC_KEY } from '@/lib/config';
import { Button } from './ui';

type PushState = 'loading' | 'on' | 'off' | 'denied' | 'needInstall' | 'unsupported';

function b64ToUint8(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

async function saveSubscription(userId: string, sub: PushSubscription) {
  const j = sub.toJSON();
  await supabase.from('push_subscriptions').upsert({ user_id: userId, endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth }, { onConflict: 'endpoint' });
}

export function usePush() {
  const { me } = useApp();
  const [state, setState] = useState<PushState>('loading');

  const refresh = useCallback(async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setState(isIOS() && !isStandalone() ? 'needInstall' : 'unsupported'); return;
    }
    if (Notification.permission === 'denied') { setState('denied'); return; }
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub && Notification.permission === 'granted') {
        if (me) await saveSubscription(me, sub); // re-sync on every launch (survives reinstalls & DB cleanups)
        setState('on');
      } else setState('off');
    } catch { setState('off'); }
  }, [me]);

  useEffect(() => { refresh(); }, [refresh]);

  const enable = useCallback(async () => {
    if (!me) return false;
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { setState('denied'); return false; }
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(VAPID_PUBLIC_KEY) }));
    await saveSubscription(me, sub);
    setState('on');
    return true;
  }, [me]);

  return { state, enable };
}

/** Card on Home (only shown when push is not on yet) and in Profile (always). */
export function PushCard({ always }: { always?: boolean }) {
  const { t, actions, notify } = useApp();
  const { state, enable } = usePush();
  const [busy, setBusy] = useState(false);
  if (state === 'loading' || (!always && (state === 'on' || state === 'unsupported'))) return null;
  return (
    <div className="card p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent/15 accent">{state === 'on' ? <BellRing size={20} /> : <Bell size={20} />}</span>
        <div className="flex-1">
          <p className="font-display text-[17px] font-bold">{state === 'on' ? t('pushOn') : t('pushTitle')}</p>
          <p className="mt-1 text-sm muted">
            {state === 'needInstall' ? t('pushInstallFirst') : state === 'denied' ? t('pushDenied') : state === 'unsupported' ? t('pushUnsupported') : t('pushText')}
          </p>
        </div>
      </div>
      {state === 'off' && (
        <Button variant="accent" className="mt-4 w-full" disabled={busy} onClick={async () => {
          setBusy(true);
          try { if (await enable()) { await actions.sendTestPush(); notify(t('pushTestSent')); } } catch { notify(t('error')); } finally { setBusy(false); }
        }}>{t('pushEnable')}</Button>
      )}
      {state === 'on' && (
        <Button variant="ghost" className="mt-4 w-full" size="sm" onClick={async () => { try { await actions.sendTestPush(); notify(t('pushTestSent')); } catch { notify(t('error')); } }}>{t('pushTest')}</Button>
      )}
    </div>
  );
}
