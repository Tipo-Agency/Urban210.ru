// Общая модель клуба для сайта и мобильного приложения.
// Источник правды по клиентам, абонементам, расписанию и продажам — 1С клуба.
// Сайт и приложение ходят только в наш API /api/v1/*, а он через адаптер (ClubProvider) — в 1С.

export type PriceGroup = 'fresh' | 'former' | 'member'; // новый клиент, бывший член клуба, действующий

export type Product = {
  id: string; // id тарифа на сайте (unlim12, full …), в 1С ему соответствует externalId
  externalId?: string; // GUID вида услуги / членства в 1С, заполняет адаптер
  kind: 'month' | 'term' | 'personal';
  name: string;
  hours: string;
  days: number; // срок действия
  groups: boolean; // даёт ли доступ к групповым
  freezeDays: number;
  price: Record<PriceGroup, number>;
  fee: number; // стартовый взнос (только месячные карты)
  features: string[];
};

export type Slot = {
  id: string;
  start: string; // ISO с часовым поясом клуба (+10:00)
  date: string; // YYYY-MM-DD по Хабаровску
  time: string; // HH:MM
  minutes: number;
  name: string;
  group: string; // Силовые, Функциональные …
  room: string;
  trainer: string;
  capacity: number;
  booked: number;
};

export type Client = {
  id: string;
  phone: string; // 7XXXXXXXXXX
  name: string;
  email?: string;
  priceGroup: PriceGroup;
};

export type Membership = {
  id: string;
  productId: string;
  name: string;
  from: string; // YYYY-MM-DD
  to: string;
  status: 'active' | 'frozen' | 'ended' | 'pending';
  groups: boolean;
  freezeLeft: number; // дней заморозки осталось
  frozenTill?: string;
};

export type Booking = { id: string; slot: Slot; status: 'booked' | 'cancelled' | 'visited' };

export type Payment = { id: string; date: string; title: string; amount: number; status: 'paid' | 'refunded' };

export type Order = {
  id: string;
  createdAt: string;
  productId: string;
  title: string;
  amount: number;
  priceGroup: PriceGroup;
  phone: string;
  name: string;
  email: string;
  birthDate?: string; // для карточки клиента в 1С
  clientId?: string;
  // created → (оплата) → paid → (продажа проведена в 1С) → done. failed/cancelled при отказе банка.
  status: 'created' | 'paid' | 'done' | 'failed' | 'cancelled';
  paymentId?: string;
  payUrl?: string;
  saleId?: string; // документ «Продажа» в 1С
  error?: string;
};

export interface ClubProvider {
  readonly name: string;
  catalog(): Promise<Product[]>;
  schedule(from: string, days: number): Promise<Slot[]>;
  findClient(phone: string): Promise<Client | null>;
  ensureClient(input: { phone: string; name?: string; email?: string }): Promise<Client>;
  memberships(clientId: string): Promise<Membership[]>;
  bookings(clientId: string): Promise<Booking[]>;
  payments(clientId: string): Promise<Payment[]>;
  book(clientId: string, slotId: string): Promise<Booking>;
  cancelBooking(clientId: string, bookingId: string): Promise<void>;
  freeze(clientId: string, membershipId: string, days: number): Promise<Membership>;
  // Провести оплаченную продажу в 1С: создать документ продажи и членство. Должно быть идемпотентно по order.id.
  registerSale(order: Order): Promise<{ saleId: string }>;
}

export class ClubError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}
