import type { APIRoute } from 'astro';
import { requestCode, DEMO_CODE } from '../../../../lib/auth';
import { isDemo } from '../../../../lib/club';
import { body, json, fail, normPhone, limited, ip } from '../../../../lib/http';

export const prerender = false;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  try {
    const b = await body(request);
    const phone = normPhone(b.phone);
    if (!phone) return json({ error: 'phone', message: 'Проверьте номер телефона' }, 400);
    if (limited(`code:${ip(request, clientAddress)}`, 8, 60 * 60_000) || limited(`code:${phone}`, 4, 60 * 60_000))
      return json({ error: 'limit', message: 'Слишком много попыток. Попробуйте через час или позвоните в клуб.' }, 429);
    await requestCode(phone);
    return json({ ok: true, ...(isDemo() ? { demoCode: DEMO_CODE } : {}) });
  } catch (e) {
    return fail(e);
  }
};
