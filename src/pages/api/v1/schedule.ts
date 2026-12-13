import type { APIRoute } from 'astro';
import { club } from '../../../lib/club';
import { clubToday, isDate } from '../../../lib/club/time';
import { optionalClient } from '../../../lib/auth';
import { json, fail } from '../../../lib/http';

export const prerender = false;

// Расписание групповых на 1–14 дней. Для вошедшего клиента отмечает его записи.
export const GET: APIRoute = async ({ url, request }) => {
  try {
    const from = isDate(url.searchParams.get('from')) ? url.searchParams.get('from')! : clubToday();
    const days = Math.min(14, Math.max(1, Number(url.searchParams.get('days')) || 7));
    const [slots, c] = await Promise.all([club().schedule(from, days), optionalClient(request)]);
    const mine = c ? new Map((await club().bookings(c.id)).map((b) => [b.slot.id, b.id])) : new Map();
    const now = Date.now();
    return json({
      from, days, today: clubToday(),
      slots: slots.map((s) => ({ ...s, left: Math.max(0, s.capacity - s.booked), past: new Date(s.start).getTime() < now, bookingId: mine.get(s.id) ?? null })),
    });
  } catch (e) {
    return fail(e);
  }
};
