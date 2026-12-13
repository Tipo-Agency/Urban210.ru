// Приём оплаты картой и через СБП. PAY_PROVIDER=demo (по умолчанию) | yookassa.
// Эквайринг выбирает клуб (договор на ООО «Альянс»); ЮKassa написана целиком как пример,
// Т-Банк, Сбер, Альфа, CloudPayments подключаются таким же адаптером на два метода.
import { ClubError, type Order } from './club';

export type PayStatus = 'pending' | 'succeeded' | 'canceled';

export interface PayProvider {
  name: string;
  // Создать платёж и получить ссылку на страницу оплаты банка
  create(order: Order, returnUrl: string): Promise<{ paymentId: string; url: string }>;
  // Узнать статус платежа у банка (вебхуку на слово не верим, всегда перепроверяем)
  status(paymentId: string): Promise<{ status: PayStatus; orderId?: string }>;
}

const env = (k: string) => process.env[k] || '';

const demo: PayProvider = {
  name: 'demo',
  async create(order) {
    return { paymentId: `demo_${order.id}`, url: `/oplata/demo/?order=${order.id}` };
  },
  async status(paymentId) {
    // Статус демо-платежа задаёт страница /oplata/demo/ через /api/v1/payments/demo
    return { status: 'pending', orderId: paymentId.replace(/^demo_/, '') };
  },
};

// ЮKassa: https://yookassa.ru/developers/api — платёж с чеком по 54-ФЗ (по умолчанию без НДС, vat_code 1: уточнить у бухгалтерии клуба)
const yookassa: PayProvider = {
  name: 'yookassa',
  async create(order, returnUrl) {
    const shop = env('YOOKASSA_SHOP_ID');
    const key = env('YOOKASSA_SECRET_KEY');
    if (!shop || !key) throw new ClubError('pay_config', 'Оплата картой ещё не подключена', 503);
    const value = order.amount.toFixed(2);
    const res = await fetch('https://api.yookassa.ru/v3/payments', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'idempotence-key': order.id,
        authorization: 'Basic ' + Buffer.from(`${shop}:${key}`).toString('base64'),
      },
      body: JSON.stringify({
        amount: { value, currency: 'RUB' },
        capture: true,
        confirmation: { type: 'redirect', return_url: returnUrl },
        description: `Urban210: ${order.title}`.slice(0, 128),
        metadata: { orderId: order.id },
        receipt: {
          customer: { phone: order.phone, ...(order.email ? { email: order.email } : {}) },
          items: [{ description: order.title.slice(0, 128), quantity: '1.00', amount: { value, currency: 'RUB' }, vat_code: Number(env('YOOKASSA_VAT_CODE') || 1), payment_mode: 'full_payment', payment_subject: 'service' }],
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new ClubError('pay', `Банк не принял платёж (${res.status})`, 502);
    const p = (await res.json()) as { id: string; confirmation: { confirmation_url: string } };
    return { paymentId: p.id, url: p.confirmation.confirmation_url };
  },
  async status(paymentId) {
    const shop = env('YOOKASSA_SHOP_ID');
    const key = env('YOOKASSA_SECRET_KEY');
    const res = await fetch(`https://api.yookassa.ru/v3/payments/${encodeURIComponent(paymentId)}`, {
      headers: { authorization: 'Basic ' + Buffer.from(`${shop}:${key}`).toString('base64') },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new ClubError('pay', `Банк не ответил (${res.status})`, 502);
    const p = (await res.json()) as { status: string; metadata?: { orderId?: string } };
    const status: PayStatus = p.status === 'succeeded' ? 'succeeded' : p.status === 'canceled' ? 'canceled' : 'pending';
    return { status, orderId: p.metadata?.orderId };
  },
};

export const pay = (): PayProvider => (env('PAY_PROVIDER') === 'yookassa' ? yookassa : demo);
export const isDemoPay = () => pay().name === 'demo';
