import { NextResponse } from 'next/server';
import * as webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/config';

export const runtime = 'nodejs';

// Sends a Web Push notification to the *partner's* devices.
// Security: the caller's own Supabase JWT is required; the partner's subscriptions are read through
// an RLS-safe SQL function scoped to the caller's household. No service-role key is used.
export async function POST(req: Request) {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY; const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return NextResponse.json({ ok: false, reason: 'push_not_configured' }, { status: 200 });
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ ok: false }, { status: 401 });

  let body: { title?: string; body?: string; url?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  const title = String(body.title ?? '').slice(0, 120);
  const text = String(body.body ?? '').slice(0, 200);
  const url = typeof body.url === 'string' && body.url.startsWith('/') ? body.url.slice(0, 200) : '/';
  if (!title) return NextResponse.json({ ok: false }, { status: 400 });

  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: user, error: uerr } = await sb.auth.getUser(token);
  if (uerr || !user.user) return NextResponse.json({ ok: false }, { status: 401 });

  const { data: subs, error } = await sb.rpc('partner_push_subscriptions');
  if (error) return NextResponse.json({ ok: false }, { status: 500 });

  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@our-table.app', pub, priv);
  const payload = JSON.stringify({ title, body: text, url });
  const results = await Promise.allSettled((subs ?? []).map((s: { endpoint: string; p256dh: string; auth: string }) =>
    webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: 'high' })));
  return NextResponse.json({ ok: true, sent: results.filter((r) => r.status === 'fulfilled').length });
}
