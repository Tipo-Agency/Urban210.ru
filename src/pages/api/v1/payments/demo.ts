import type { APIRoute } from 'astro';
import { finalizePaid, getOrder, updateOrder } from '../../../../lib/orders';
import { isDemoPay } from '../../../../lib/pay';
import { body, json, fail, str } from '../../../../lib/http';

export const prerender = false;

// Только для демо-оплаты: кнопки «Оплатить» и «Отказ банка» на /oplata/demo/
export const POST: APIRoute = async ({ request }) => {
  if (!isDemoPay()) return json({ error: 'off' }, 404);
  try {
    const b = await body(request);
    const o = getOrder(str(b.orderId, 60));
    if (!o) return json({ error: 'order', message: 'Заказ не найден' }, 404);
    if (b.result === 'ok') await finalizePaid(o.id);
    else if (o.status === 'created') updateOrder(o.id, { status: 'failed' });
    return json({ ok: true, next: `/kupit/gotovo/?order=${o.id}` });
  } catch (e) {
    return fail(e);
  }
};
