import type { APIRoute } from 'astro';
import { club } from '../../../lib/club';
import { priceFor } from '../../../lib/club/catalog';
import { optionalClient } from '../../../lib/auth';
import { json, fail } from '../../../lib/http';

export const prerender = false;

// Тарифы с ценой для текущего клиента: новым, бывшим или действующим членам клуба
export const GET: APIRoute = async ({ request }) => {
  try {
    const c = await optionalClient(request);
    const group = c?.priceGroup ?? 'fresh';
    const items = (await club().catalog()).map((p) => ({ ...p, pay: priceFor(p, group) }));
    return json({ priceGroup: group, items });
  } catch (e) {
    return fail(e);
  }
};
