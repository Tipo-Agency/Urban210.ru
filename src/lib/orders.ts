// Заказы: создаём до оплаты, после подтверждения банка проводим продажу в 1С.
// Хранятся в JSON-файле (ORDERS_FILE) — для одного сервера клуба этого хватает; при росте перенесём в БД.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { club, ClubError, type Order } from './club';

const FILE = process.env.ORDERS_FILE || '';
const g = globalThis as unknown as { __u210orders?: Map<string, Order> };

function load(): Map<string, Order> {
  if (FILE && existsSync(FILE)) {
    try {
      return new Map(Object.entries(JSON.parse(readFileSync(FILE, 'utf8'))));
    } catch (e) {
      console.error('[orders] не прочитал', FILE, e);
    }
  }
  return new Map();
}
const orders: Map<string, Order> = (g.__u210orders ??= load());

function save() {
  if (!FILE) return;
  mkdirSync(dirname(FILE), { recursive: true });
  writeFileSync(FILE + '.tmp', JSON.stringify(Object.fromEntries(orders)));
  renameSync(FILE + '.tmp', FILE);
}

export function createOrder(o: Omit<Order, 'id' | 'createdAt' | 'status'>): Order {
  const order: Order = { ...o, id: randomUUID(), createdAt: new Date().toISOString(), status: 'created' };
  orders.set(order.id, order);
  save();
  return order;
}

export const getOrder = (id: string) => orders.get(id);

export function updateOrder(id: string, patch: Partial<Order>) {
  const o = orders.get(id);
  if (!o) throw new ClubError('order', 'Заказ не найден', 404);
  Object.assign(o, patch);
  save();
  return o;
}

// Банк подтвердил оплату: проводим продажу в 1С. Повторный вызов безопасен.
export async function finalizePaid(id: string) {
  const o = orders.get(id);
  if (!o) throw new ClubError('order', 'Заказ не найден', 404);
  if (o.status === 'done') return o;
  if (o.status === 'created') updateOrder(id, { status: 'paid' });
  try {
    const { saleId } = await club().registerSale(o);
    return updateOrder(id, { status: 'done', saleId, error: undefined });
  } catch (e) {
    // Деньги получены, а 1С не ответила: заказ остаётся «paid», администратор видит его в отчёте,
    // повторная попытка — при следующем запросе статуса или вебхуке.
    console.error('[orders] продажа в 1С не прошла', id, e);
    return updateOrder(id, { error: e instanceof Error ? e.message : String(e) });
  }
}

export const listOrders = () => [...orders.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
