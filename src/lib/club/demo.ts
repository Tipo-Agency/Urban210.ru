// Демо-1С: клиенты, абонементы, расписание и продажи в памяти процесса.
// Нужен, чтобы сайт и приложение можно было собрать и показать до доступа к 1С клуба.
// Данные пропадают при перезапуске сервера. Расписание условное (направления с сайта, время придумано).
import { programs } from '../../data/content';
import { siteCatalog } from './catalog';
import { ClubError, type Booking, type Client, type ClubProvider, type Membership, type Order, type Payment, type Slot } from './types';
import { addDays, clubToday, clubIso } from './time';

type State = {
  clients: Map<string, Client>;
  memberships: Map<string, Membership[]>;
  bookings: Map<string, Booking[]>;
  payments: Map<string, Payment[]>;
  booked: Map<string, number>; // slotId → сколько записано сверх базового
  sales: Map<string, string>; // orderId → saleId
};

const g = globalThis as unknown as { __u210demo?: State };
const st: State = (g.__u210demo ??= seed());

const rid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`;

// Недельная сетка: [день недели 1–7, время, направление, длительность]
const WEEK: [number, string, string, number][] = [
  [1, '08:00', 'Пилатес', 55], [1, '18:00', 'Body', 55], [1, '19:00', 'TRX', 50], [1, '20:00', 'Зумба', 55],
  [2, '09:00', 'Растяжка', 55], [2, '18:30', 'Кроссфит', 50], [2, '19:30', 'Pump', 55], [2, '20:30', 'Стрип', 55],
  [3, '08:00', 'Пилатес', 55], [3, '18:00', 'ABS', 40], [3, '19:00', 'TRX', 50], [3, '20:00', 'Зумба', 55],
  [4, '09:00', 'Растяжка', 55], [4, '18:30', 'Кроссфит', 50], [4, '19:30', 'Body', 55], [4, '20:30', 'Стрип', 55],
  [5, '08:00', 'Пилатес', 55], [5, '18:00', 'Pump', 55], [5, '19:00', 'TRX', 50], [5, '20:00', 'Растяжка', 55],
  [6, '10:00', 'Кроссфит', 50], [6, '11:00', 'Зумба', 55], [6, '12:00', 'Растяжка', 55],
  [7, '10:00', 'Body', 55], [7, '11:00', 'Пилатес', 55], [7, '12:00', 'ABS', 40],
];
const groupOf = (name: string) => programs.find((p) => p.items.includes(name))?.group ?? 'Групповые';
const roomOf = (name: string) => (['TRX', 'Кроссфит'].includes(name) ? 'Функциональная зона' : 'Зал групповых программ');
const capOf = (name: string) => (['TRX', 'Кроссфит'].includes(name) ? 12 : 20);

function weekday(date: string) {
  const d = new Date(`${date}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}
// Детерминированная «заполненность», чтобы при перезагрузке картинка не прыгала
function baseBooked(id: string, cap: number) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Math.min(cap, (h % (cap + 4)));
}

function slotsFor(date: string): Slot[] {
  const wd = weekday(date);
  return WEEK.filter(([d]) => d === wd).map(([, time, name, minutes]) => {
    const id = `s_${date.replaceAll('-', '')}_${time.replace(':', '')}`;
    const capacity = capOf(name);
    return {
      id, date, time, minutes, name, capacity,
      start: clubIso(date, time),
      group: groupOf(name),
      room: roomOf(name),
      trainer: 'Инструктор групповых программ',
      booked: Math.min(capacity, baseBooked(id, capacity) + (st.booked.get(id) ?? 0)),
    };
  });
}

function slotById(id: string): Slot | undefined {
  const m = /^s_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})$/.exec(id);
  if (!m) return;
  return slotsFor(`${m[1]}-${m[2]}-${m[3]}`).find((s) => s.id === id);
}

function seed(): State {
  const s: State = { clients: new Map(), memberships: new Map(), bookings: new Map(), payments: new Map(), booked: new Map(), sales: new Map() };
  // Демо-клиент с действующим годовым абонементом: +7 999 000-02-10
  const c: Client = { id: 'c_demo', phone: '79990000210', name: 'Анна', email: 'anna@example.com', priceGroup: 'member' };
  s.clients.set(c.phone, c);
  const today = clubToday();
  s.memberships.set(c.id, [{ id: 'm_demo', productId: 'unlim12', name: 'Безлимит на 12 месяцев', from: addDays(today, -200), to: addDays(today, 165), status: 'active', groups: true, freezeLeft: 23 }]);
  s.payments.set(c.id, [
    { id: 'p_demo1', date: addDays(today, -200), title: 'Безлимит на 12 месяцев', amount: 20900, status: 'paid' },
    { id: 'p_demo0', date: addDays(today, -566), title: 'Полный день, 1 месяц', amount: 5100, status: 'paid' },
  ]);
  s.bookings.set(c.id, []);
  return s;
}
// Две записи демо-клиента на ближайшие дни (после инициализации st, потому что slotsFor читает st)
if (!st.bookings.get('c_demo')?.length) {
  const today = clubToday();
  const b: Booking[] = [];
  for (let i = 1; i < 6 && b.length < 2; i++) {
    const s = slotsFor(addDays(today, i))[1];
    if (s) {
      st.booked.set(s.id, (st.booked.get(s.id) ?? 0) + 1);
      b.push({ id: rid('b'), slot: { ...s, booked: s.booked + 1 }, status: 'booked' });
    }
  }
  st.bookings.set('c_demo', b);
}

const activeGroups = (clientId: string) => {
  const today = clubToday();
  return (st.memberships.get(clientId) ?? []).some((m) => m.status === 'active' && m.groups && m.from <= today && m.to >= today);
};

export const demoClub: ClubProvider = {
  name: 'demo',
  async catalog() {
    return siteCatalog();
  },
  async schedule(from, days) {
    const out: Slot[] = [];
    for (let i = 0; i < days; i++) out.push(...slotsFor(addDays(from, i)));
    return out;
  },
  async findClient(phone) {
    return st.clients.get(phone) ?? null;
  },
  async ensureClient({ phone, name, email }) {
    let c = st.clients.get(phone);
    if (!c) {
      c = { id: rid('c'), phone, name: name || '', email, priceGroup: 'fresh' };
      st.clients.set(phone, c);
    } else {
      if (name && !c.name) c.name = name;
      if (email) c.email = email;
    }
    return c;
  },
  async memberships(id) {
    return st.memberships.get(id) ?? [];
  },
  async bookings(id) {
    const now = new Date().toISOString();
    return (st.bookings.get(id) ?? []).filter((b) => b.status === 'booked' && new Date(b.slot.start).toISOString() > now);
  },
  async payments(id) {
    return st.payments.get(id) ?? [];
  },
  async book(clientId, slotId) {
    const s = slotById(slotId);
    if (!s) throw new ClubError('slot_not_found', 'Занятие не найдено', 404);
    if (new Date(s.start) < new Date()) throw new ClubError('slot_past', 'Занятие уже началось');
    if (!activeGroups(clientId)) throw new ClubError('no_membership', 'Для записи нужен абонемент с групповыми программами');
    const list = st.bookings.get(clientId) ?? [];
    if (list.some((b) => b.slot.id === slotId && b.status === 'booked')) throw new ClubError('already', 'Вы уже записаны');
    if (s.booked >= s.capacity) throw new ClubError('full', 'Мест нет');
    st.booked.set(slotId, (st.booked.get(slotId) ?? 0) + 1);
    const b: Booking = { id: rid('b'), slot: { ...s, booked: s.booked + 1 }, status: 'booked' };
    st.bookings.set(clientId, [...list, b]);
    return b;
  },
  async cancelBooking(clientId, bookingId) {
    const b = (st.bookings.get(clientId) ?? []).find((x) => x.id === bookingId);
    if (!b || b.status !== 'booked') throw new ClubError('not_found', 'Запись не найдена', 404);
    b.status = 'cancelled';
    st.booked.set(b.slot.id, Math.max(0, (st.booked.get(b.slot.id) ?? 0) - 1));
  },
  async freeze(clientId, membershipId, days) {
    const m = (st.memberships.get(clientId) ?? []).find((x) => x.id === membershipId);
    if (!m) throw new ClubError('not_found', 'Абонемент не найден', 404);
    if (m.status !== 'active') throw new ClubError('bad_state', 'Заморозить можно только действующий абонемент');
    if (!Number.isInteger(days) || days < 7 || days > m.freezeLeft) throw new ClubError('bad_days', `Можно заморозить на 7–${m.freezeLeft} дней`);
    const today = clubToday();
    m.status = 'frozen';
    m.frozenTill = addDays(today, days);
    m.freezeLeft -= days;
    m.to = addDays(m.to, days);
    return m;
  },
  async registerSale(order: Order) {
    const done = st.sales.get(order.id);
    if (done) return { saleId: done };
    const product = siteCatalog().find((p) => p.id === order.productId);
    if (!product) throw new ClubError('product', 'Нет такого тарифа');
    const c = await this.ensureClient({ phone: order.phone, name: order.name, email: order.email });
    const list = st.memberships.get(c.id) ?? [];
    const today = clubToday();
    // Продление: новый срок начинается после окончания действующего
    const last = list.filter((m) => m.status !== 'ended').map((m) => m.to).sort().pop();
    const from = last && last >= today ? addDays(last, 1) : today;
    list.push({ id: rid('m'), productId: product.id, name: product.name, from, to: addDays(from, product.days - 1), status: 'active', groups: product.groups, freezeLeft: product.freezeDays });
    st.memberships.set(c.id, list);
    st.payments.set(c.id, [{ id: rid('p'), date: today, title: order.title, amount: order.amount, status: 'paid' }, ...(st.payments.get(c.id) ?? [])]);
    c.priceGroup = 'member';
    const saleId = rid('sale');
    st.sales.set(order.id, saleId);
    return { saleId };
  },
};
