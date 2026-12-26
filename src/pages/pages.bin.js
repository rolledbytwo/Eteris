import { named } from '../build/named.js';
import { mark } from '../scripts/names.js';
export const GET = async () => new Response(Uint32Array.from((await named()).map((s) => mark(s.id, s.slug))).buffer, { headers: { 'Content-Type': 'application/octet-stream' } });
