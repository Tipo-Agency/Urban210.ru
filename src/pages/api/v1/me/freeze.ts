import type { APIRoute } from 'astro';
import { club } from '../../../../lib/club';
import { requireClient } from '../../../../lib/auth';
import { json, fail, body, str } from '../../../../lib/http';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const c = await requireClient(request);
    const b = await body(request);
    const m = await club().freeze(c.id, str(b.membershipId, 60), Number(b.days));
    return json({ membership: m });
  } catch (e) {
    return fail(e);
  }
};
