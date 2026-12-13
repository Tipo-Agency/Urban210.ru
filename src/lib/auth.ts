// Вход по номеру телефона и коду из SMS. Одна учётка для сайта и приложения:
// сайт хранит сессию в cookie, приложение получает тот же токен и шлёт его в Authorization: Bearer.
import { createHmac, randomInt, timingSafeEqual, randomBytes } from 'node:crypto';
import { club, isDemo, ClubError, type Client } from './club';

const SECRET = process.env.SESSION_SECRET || ((globalThis as any).__u210secret ??= randomBytes(32).toString('hex'));
const TTL = 60 * 60 * 24 * 30; // 30 дней
export const COOKIE = 'u210s';
export const DEMO_CODE = '1111';

type Pending = { code: string; exp: number; tries: number };
const codes: Map<string, Pending> = ((globalThis as any).__u210codes ??= new Map());

async function sendSms(phone: string, text: string) {
  // SMS-шлюз выберем с клубом (SMS.ru, SMSC, МТС Exolve…). Пока без ключа код пишется в лог сервера.
  const key = process.env.SMSRU_API_ID;
  if (!key) {
    console.log(`[sms] ${phone}: ${text}`);
    return;
  }
  const url = `https://sms.ru/sms/send?api_id=${encodeURIComponent(key)}&to=${phone}&msg=${encodeURIComponent(text)}&json=1`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new ClubError('sms', 'Не удалось отправить SMS', 502);
}

export async function requestCode(phone: string) {
  const prev = codes.get(phone);
  if (prev && prev.exp - Date.now() > 4 * 60_000) throw new ClubError('too_soon', 'Код уже отправлен, подождите минуту', 429);
  const code = isDemo() ? DEMO_CODE : String(randomInt(1000, 10000));
  codes.set(phone, { code, exp: Date.now() + 5 * 60_000, tries: 0 });
  if (!isDemo()) await sendSms(phone, `Urban210: код для входа ${code}`);
}

export async function verifyCode(phone: string, code: string): Promise<Client> {
  const p = codes.get(phone);
  if (!p || p.exp < Date.now()) throw new ClubError('expired', 'Код устарел, запросите новый');
  if (++p.tries > 5) {
    codes.delete(phone);
    throw new ClubError('tries', 'Слишком много попыток, запросите новый код', 429);
  }
  const a = Buffer.from(p.code), b = Buffer.from(code.padEnd(p.code.length).slice(0, p.code.length));
  if (!timingSafeEqual(a, b) || code.length !== p.code.length) throw new ClubError('bad_code', 'Неверный код');
  codes.delete(phone);
  return club().ensureClient({ phone });
}

const b64 = (s: string) => Buffer.from(s).toString('base64url');
const sign = (s: string) => createHmac('sha256', SECRET).update(s).digest('base64url');

export function issueToken(c: Client) {
  const payload = b64(JSON.stringify({ cid: c.id, ph: c.phone, exp: Math.floor(Date.now() / 1000) + TTL }));
  return `${payload}.${sign(payload)}`;
}

export function readToken(token: string | undefined | null): { cid: string; ph: string } | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const good = sign(payload);
  if (good.length !== sig.length || !timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return d.exp > Date.now() / 1000 ? { cid: d.cid, ph: d.ph } : null;
  } catch {
    return null;
  }
}

export const cookieHeader = (token: string, secure: boolean) =>
  `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? TTL : 0}${secure ? '; Secure' : ''}`;

function tokenFrom(req: Request) {
  const h = req.headers.get('authorization');
  if (h?.startsWith('Bearer ')) return h.slice(7);
  const m = (req.headers.get('cookie') || '').match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
  return m?.[1];
}

// Текущий клиент или ошибка 401
export async function requireClient(req: Request): Promise<Client> {
  const t = readToken(tokenFrom(req));
  if (!t) throw new ClubError('auth', 'Войдите по номеру телефона', 401);
  const c = await club().findClient(t.ph);
  if (!c || c.id !== t.cid) throw new ClubError('auth', 'Войдите по номеру телефона', 401);
  return c;
}

export async function optionalClient(req: Request) {
  try {
    return await requireClient(req);
  } catch {
    return null;
  }
}
