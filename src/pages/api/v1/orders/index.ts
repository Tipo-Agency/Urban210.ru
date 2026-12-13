import type { APIRoute } from 'astro';
import { club } from '../../../../lib/club';
import { priceFor } from '../../../../lib/club/catalog';
import { requireClient } from '../../../../lib/auth';
import { createOrder, updateOrder } from '../../../../lib/orders';
import { pay } from '../../../../lib/pay';
import { json, fail, body, str, limited } from '../../../../lib/http';

export const prerender = false;

// Покупка: только для вошедшего по SMS клиента, чтобы продажа в 1С легла на его карточку
// и цена (новый / бывший / действующий) считалась по его истории, а не по выбору на сайте.
export const POST: APIRoute = async ({ request, url }) => {
  try {
    const c = await requireClient(request);
    if (limited(`order:${c.id}`, 10, 60 * 60_000)) return json({ error: 'limit', message: 'Слишком много попыток, позвоните в клуб' }, 429);
    const b = await body(request);
    if (b.offer !== true) return json({ error: 'offer', message: 'Нужно согласие с офертой' }, 400);
    const product = (await club().catalog()).find((p) => p.id === str(b.productId, 40));
    if (!product) return json({ error: 'product', message: 'Тариф не найден' }, 404);
    const name = str(b.name, 80) || c.name;
    const email = str(b.email, 120) || c.email || '';
    if (!name) return json({ error: 'name', message: 'Как к вам обращаться?' }, 400);
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'email', message: 'Проверьте почту для чека' }, 400);
    await club().ensureClient({ phone: c.phone, name, email: email || undefined });
    const birth = str(b.birthDate, 10);
    if (birth && !/^\d{4}-\d{2}-\d{2}$/.test(birth)) return json({ error: 'birth', message: 'Проверьте дату рождения' }, 400);
    const { total, fee } = priceFor(product, c.priceGroup);
    const order = createOrder({
      productId: product.id,
      title: fee ? `${product.name} + стартовый взнос` : product.name,
      amount: total,
      priceGroup: c.priceGroup,
      phone: c.phone,
      name,
      email,
      birthDate: birth || undefined,
      clientId: c.id,
    });
    const back = new URL(`/kupit/gotovo/?order=${order.id}`, url).href;
    const p = await pay().create(order, back);
    updateOrder(order.id, { paymentId: p.paymentId, payUrl: p.url });
    return json({ orderId: order.id, amount: total, payUrl: p.url }, 201);
  } catch (e) {
    return fail(e);
  }
};
