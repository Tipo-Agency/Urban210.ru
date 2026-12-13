import type { APIRoute } from 'astro';
import { getOrder, finalizePaid, updateOrder } from '../../../../lib/orders';
import { pay } from '../../../../lib/pay';
import { json, fail } from '../../../../lib/http';

export const prerender = false;

// Статус заказа для страницы «Готово». id — случайный UUID, наружу отдаём только то, что нужно странице.
export const GET: APIRoute = async ({ params }) => {
  try {
    let o = getOrder(String(params.id));
    if (!o) return json({ error: 'order', message: 'Заказ не найден' }, 404);
    // Вебхук мог не дойти: спрашиваем банк сами
    if (o.status === 'created' && o.paymentId && pay().name !== 'demo') {
      const s = await pay().status(o.paymentId);
      if (s.status === 'succeeded') o = await finalizePaid(o.id);
      else if (s.status === 'canceled') o = updateOrder(o.id, { status: 'failed' });
    } else if (o.status === 'paid') {
      o = await finalizePaid(o.id);
    }
    return json({ id: o.id, status: o.status, title: o.title, amount: o.amount, payUrl: o.status === 'created' ? o.payUrl : undefined });
  } catch (e) {
    return fail(e);
  }
};
