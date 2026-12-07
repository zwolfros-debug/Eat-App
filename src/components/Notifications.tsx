'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useApp } from '@/lib/store';
import { timeAgo } from '@/lib/format';
import { Empty, Sheet } from './ui';
import type { DictKey } from '@/lib/i18n';

export function NotificationBell() {
  const { notifications, t, nameOf, recipeById, lang, actions } = useApp();
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((n) => !n.read_at).length;
  const text = (type: string, p: Record<string, string>, actor: string | null) => {
    const key = `notif_${type}` as DictKey;
    return t(key, { name: nameOf(actor), item: p.name ?? '' });
  };
  return (
    <>
      <button aria-label={t('notifications')} onClick={() => { setOpen(true); }} className="relative grid h-11 w-11 place-items-center rounded-full surface shadow-soft">
        <Bell size={20} />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 min-w-[18px] rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-[18px] text-white">{unread}</span>}
      </button>
      <Sheet open={open} onClose={() => { setOpen(false); actions.markAllRead(); }} title={t('notifications')}>
        {!notifications.length && <Empty>{t('noNotifications')}</Empty>}
        <ul className="divide-y hairline">
          {notifications.slice(0, 30).map((n) => {
            const r = n.payload.recipe_id ? recipeById.get(n.payload.recipe_id) : undefined;
            return (
              <li key={n.id} className="py-3">
                <Link href={r ? `/recipe?r=${r.slug}` : n.type === 'menu_changed' ? '/plan' : n.type === 'shopping_added' ? '/shopping' : n.type === 'shopping_assigned' ? '/shopping?who=me' : '/'} onClick={() => setOpen(false)} className="flex gap-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-accent'}`} />
                  <span className="flex-1">
                    <span className="block text-[15px] font-medium">{text(n.type, n.payload, n.actor_id)}</span>
                    {r && <span className="block text-sm muted">{r.tr[lang].title}</span>}
                    <span className="block text-xs muted">{timeAgo(n.created_at, lang)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}
