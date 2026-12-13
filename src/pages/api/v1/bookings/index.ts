import type { APIRoute } from 'astro';
import { club } from '../../../../lib/club';
import { requireClient } from '../../../../lib/auth';
import { json, fail, body, str } from '../../../../lib/http';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const c = await requireClient(request);
    const b = await body(request);
    const booking = await club().book(c.id, str(b.slotId, 60));
    return json({ booking }, 201);
  } catch (e) {
    return fail(e);
  }
};
