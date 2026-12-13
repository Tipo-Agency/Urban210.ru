import type { APIRoute } from 'astro';
import { club } from '../../../lib/club';
import { requireClient } from '../../../lib/auth';
import { json, fail, body, str } from '../../../lib/http';

export const prerender = false;

// Личный кабинет: клиент, абонементы, ближайшие записи, оплаты
export const GET: APIRoute = async ({ request }) => {
  try {
    const c = await requireClient(request);
    const [memberships, bookings, payments] = await Promise.all([club().memberships(c.id), club().bookings(c.id), club().payments(c.id)]);
    bookings.sort((a, b) => a.slot.start.localeCompare(b.slot.start));
    return json({ client: c, memberships, bookings, payments });
  } catch (e) {
    return fail(e);
  }
};

// Имя и почта для чеков
export const PATCH: APIRoute = async ({ request }) => {
  try {
    const c = await requireClient(request);
    const b = await body(request);
    const email = str(b.email, 120);
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'email', message: 'Проверьте почту' }, 400);
    const next = await club().ensureClient({ phone: c.phone, name: str(b.name, 80) || undefined, email: email || undefined });
    return json({ client: next });
  } catch (e) {
    return fail(e);
  }
};
