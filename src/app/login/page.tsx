'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { getRemember, setRemember, supabase } from '@/lib/supabase';
import { parseDbError, useApp } from '@/lib/store';
import { Button } from '@/components/ui';
import type { Lang } from '@/lib/types';

export default function LoginPage() {
  const { t, lang, setLocalLang, status, notify } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [name, setName] = useState('');
  const [busy, setBusy] = useState(false); const [info, setInfo] = useState(''); const [remember, setRem] = useState(true);
  useEffect(() => { setRem(getRemember()); try { const e = localStorage.getItem('ot.email'); if (e) setEmail(e); } catch { /* ignore */ } }, []);

  useEffect(() => { if (status === 'ready' || status === 'onboarding') router.replace('/'); }, [status, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setInfo(''); setRemember(remember); try { if (remember) localStorage.setItem('ot.email', email.trim()); else localStorage.removeItem('ot.email'); } catch { /* ignore */ }
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { display_name: name.trim(), language: lang }, emailRedirectTo: `${location.origin}/login` },
        });
        if (error) throw error;
        if (!data.session) { setInfo(t('checkEmail')); setMode('in'); }
      }
    } catch (err) {
      const msg = String((err as Error).message ?? '');
      notify(/password/i.test(msg) && mode === 'up' ? msg : t(parseDbError(err).key));
    } finally { setBusy(false); }
  };

  return (
    <div className="relative min-h-dvh overflow-hidden bg-ink-900 text-cream-100">
      <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full border-[18px] border-cream-100/10" />
      <div className="absolute -right-6 top-6 h-44 w-44 rounded-full border-[6px] border-cream-100/10" />
      <div className="pt-safe relative mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-10">
        <div className="mt-6 flex justify-end gap-1 text-xs">
          {(['uk', 'ru'] as Lang[]).map((l) => (
            <button key={l} onClick={() => setLocalLang(l)} className={clsx('rounded-full px-3 py-1.5 font-semibold', lang === l ? 'bg-cream-100 text-ink-900' : 'text-cream-300')}>
              {l === 'uk' ? 'Українська' : 'Русский'}
            </button>
          ))}
        </div>
        <div className="mt-auto">
          <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-accent-soft">Private kitchen</p>
          <h1 className="h-display mt-3 text-5xl tracking-[0.04em]">OUR<br />TABLE</h1>
          <p className="mt-3 text-cream-300">{t('appTagline')}</p>
        </div>
        <form onSubmit={submit} className="mt-10 space-y-3">
          {mode === 'up' && <input required className="w-full rounded-2xl bg-white/10 px-4 py-3.5 text-cream-50 placeholder:text-cream-400 outline-none focus:bg-white/15" placeholder={t('yourName')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />}
          <input required type="email" inputMode="email" autoComplete="email" className="w-full rounded-2xl bg-white/10 px-4 py-3.5 text-cream-50 placeholder:text-cream-400 outline-none focus:bg-white/15" placeholder={t('email')} value={email} onChange={(e) => setEmail(e.target.value)} />
          <input required type="password" minLength={8} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} className="w-full rounded-2xl bg-white/10 px-4 py-3.5 text-cream-50 placeholder:text-cream-400 outline-none focus:bg-white/15" placeholder={t('password')} value={password} onChange={(e) => setPassword(e.target.value)} />
          <label className="flex items-center gap-3 px-1 py-1 text-sm text-cream-200">
            <input type="checkbox" checked={remember} onChange={(e) => setRem(e.target.checked)} className="h-5 w-5 accent-[#B5652E]" />{t('rememberMe')}
          </label>
          {info && <p className="rounded-2xl bg-white/10 px-4 py-3 text-sm">{info}</p>}
          <Button type="submit" size="lg" disabled={busy} className="w-full !bg-cream-100 !text-ink-900">{mode === 'in' ? t('signIn') : t('signUp')}</Button>
          <button type="button" onClick={() => setMode(mode === 'in' ? 'up' : 'in')} className="w-full py-2 text-sm text-cream-300">{mode === 'in' ? t('noAccount') : t('haveAccount')}</button>
        </form>
      </div>
    </div>
  );
}
