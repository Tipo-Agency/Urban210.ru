// Общие помощники API /api/v1: ответы, разбор тела, телефон, лимиты.
import { ClubError } from './club/types';

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

export const fail = (e: unknown) => {
  if (e instanceof ClubError) return json({ error: e.code, message: e.message }, e.status);
  console.error('[api]', e);
  return json({ error: 'server', message: 'Что-то пошло не так. Попробуйте ещё раз или позвоните в клуб.' }, 500);
};

export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    return b && typeof b === 'object' ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function normPhone(v: unknown) {
  let d = String(v ?? '').replace(/\D/g, '');
  if (d.length === 10) d = '7' + d;
  if (d.length === 11 && d.startsWith('8')) d = '7' + d.slice(1);
  return d.length === 11 && d.startsWith('7') ? d : '';
}
export const fmtPhone = (d: string) => `+7 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7, 9)}-${d.slice(9, 11)}`;

const hits = new Map<string, number[]>();
// Простой лимит в памяти: не больше limit запросов за windowMs на ключ
export function limited(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 10000) hits.clear();
  return list.length > limit;
}

export const ip = (req: Request, clientAddress?: string) => req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || clientAddress || 'local';
