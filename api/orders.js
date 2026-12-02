import { neon } from '@neondatabase/serverless';
const schema = `CREATE TABLE IF NOT EXISTS orders (id text primary key, customer text not null, email text not null, address text not null, items jsonb not null, total integer not null, payment_method text not null default 'cod', created_at timestamptz not null default now())`;
export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({error:'Endpoint unavailable.'});
  const body = request.body || {};
  const valid = body.payment_method === 'cod' && typeof body.customer === 'string' && body.customer.trim() && typeof body.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email) && typeof body.address === 'string' && body.address.trim().length >= 8 && Array.isArray(body.items) && body.items.length;
  if (!valid) return response.status(400).json({error:'Enter valid delivery details and select a product.'});
  const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING;
  const sql = databaseUrl ? neon(databaseUrl) : null;
  if (!sql) return response.status(503).json({error:'Database is not configured yet.'});
  try {
    await sql(schema);
    const id = body.id || crypto.randomUUID();
    const total = body.items.reduce((sum,item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0);
    await sql`INSERT INTO orders (id,customer,email,address,items,total,payment_method) VALUES (${id},${body.customer.trim()},${body.email.trim()},${body.address.trim()},${JSON.stringify(body.items)},${total},'cod') ON CONFLICT (id) DO NOTHING`;
    return response.status(201).json({id,payment_method:'cod'});
  } catch (error) { console.error(error); return response.status(503).json({error:'Your order could not be saved right now.'}); }
}
