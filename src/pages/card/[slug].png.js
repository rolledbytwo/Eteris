import { card } from '../../build/card.js';
import { named } from '../../build/named.js';
export const getStaticPaths = async () => (await named()).filter((s) => s.pic).map((s) => ({ params: { slug: s.slug }, props: s }));
export const GET = async ({ props }) => new Response(await card(props), { headers: { 'Content-Type': 'image/png' } });
