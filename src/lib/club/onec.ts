// Адаптер к 1С клуба. Заготовка: методы и маршруты заполним, когда клуб даст доступ.
// Варианты, которые встречаются у клубов на 1С (какой у Urban210, уточняем, см. docs/shop/QUESTIONS.md):
//  1) «1С:Фитнес клуб» с облачным API (v2/v3 у fitness1c.ru): расписание, клиенты, членства, продажи, онлайн-оплата;
//  2) коробочная 1С с HTTP-сервисом обмена с сайтом (раздел 12.2 «Обмен с сайтом» в документации ИТС);
//  3) Мобифитнес поверх 1С (приложение клуба сейчас на Мобифитнесе): берём данные из API Мобифитнеса.
// Сайт и приложение от этого выбора не зависят: меняется только этот файл.
import { ClubError, type ClubProvider } from './types';

const env = (k: string) => process.env[k] || '';

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const base = env('ONEC_API_URL');
  if (!base) throw new ClubError('not_configured', 'Интеграция с 1С ещё не настроена', 503);
  const res = await fetch(base.replace(/\/$/, '') + path, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env('ONEC_API_KEY')}` },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new ClubError('onec_http', `1С ответила ${res.status}`, 502);
  return res.json() as Promise<T>;
}

const todo = (what: string): never => {
  throw new ClubError('not_implemented', `1С: ${what} — подключим после доступа к API клуба`, 501);
};

export const onecClub: ClubProvider = {
  name: '1c',
  catalog: async () => todo('каталог услуг и цены'),
  schedule: async () => todo('расписание групповых'),
  findClient: async () => todo('поиск клиента по телефону'),
  ensureClient: async () => todo('создание клиента'),
  memberships: async () => todo('членства клиента'),
  bookings: async () => todo('записи клиента'),
  payments: async () => todo('история оплат'),
  book: async () => todo('запись на занятие'),
  cancelBooking: async () => todo('отмена записи'),
  freeze: async () => todo('заморозка'),
  registerSale: async () => todo('проведение продажи'),
};

export { call as onecCall };
