import type { APIRoute } from 'astro';
import { cookieHeader } from '../../../../lib/auth';
import { json } from '../../../../lib/http';

export const prerender = false;
export const POST: APIRoute = async ({ url }) => json({ ok: true }, 200, { 'set-cookie': cookieHeader('', url.protocol === 'https:') });
