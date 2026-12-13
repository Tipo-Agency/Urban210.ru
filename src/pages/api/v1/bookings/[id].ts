import type { APIRoute } from 'astro';
import { club } from '../../../../lib/club';
import { requireClient } from '../../../../lib/auth';
import { json, fail } from '../../../../lib/http';

export const prerender = false;

export const DELETE: APIRoute = async ({ request, params }) => {
  try {
    const c = await requireClient(request);
    await club().cancelBooking(c.id, String(params.id));
    return json({ ok: true });
  } catch (e) {
    return fail(e);
  }
};
