import type { APIRoute } from 'astro';
import { verifyCode, issueToken, cookieHeader } from '../../../../lib/auth';
import { body, json, fail, normPhone, str } from '../../../../lib/http';

export const prerender = false;

// Сайт получает cookie, приложение берёт token из ответа и шлёт его в Authorization: Bearer
export const POST: APIRoute = async ({ request, url }) => {
  try {
    const b = await body(request);
    const phone = normPhone(b.phone);
    const code = str(b.code, 8);
    if (!phone || !/^\d{4}$/.test(code)) return json({ error: 'bad_code', message: 'Введите 4 цифры из SMS' }, 400);
    const c = await verifyCode(phone, code);
    const token = issueToken(c);
    return json({ ok: true, token, client: { name: c.name, phone: c.phone } }, 200, { 'set-cookie': cookieHeader(token, url.protocol === 'https:') });
  } catch (e) {
    return fail(e);
  }
};
