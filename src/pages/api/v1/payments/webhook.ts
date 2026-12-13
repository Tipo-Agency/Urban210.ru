import type { APIRoute } from 'astro';
import { finalizePaid, getOrder, updateOrder } from '../../../../lib/orders';
import { pay } from '../../../../lib/pay';
import { body, json, str } from '../../../../lib/http';

export const prerender = false;

// Уведомление банка (ЮKassa: событие payment.succeeded / payment.canceled).
// Телу не верим: берём id платежа и спрашиваем статус у банка.
export const POST: APIRoute = async ({ request }) => {
  const b = await body(request);
  const obj = (b.object ?? {}) as Record<string, unknown>;
  const paymentId = str(obj.id, 80);
  if (!paymentId) return json({ ok: false }, 400);
  try {
    const s = await pay().status(paymentId);
    const o = s.orderId ? getOrder(s.orderId) : undefined;
    if (!o || o.paymentId !== paymentId) return json({ ok: true });
    if (s.status === 'succeeded') await finalizePaid(o.id);
    else if (s.status === 'canceled' && o.status === 'created') updateOrder(o.id, { status: 'failed' });
    return json({ ok: true });
  } catch (e) {
    console.error('[webhook]', e);
    return json({ ok: false }, 500); // банк повторит
  }
};
