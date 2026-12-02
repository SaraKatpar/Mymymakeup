import { neon } from '@neondatabase/serverless';
import { products as seedProducts } from '../catalog.mjs';
const schema = `CREATE TABLE IF NOT EXISTS products (id text primary key, name text not null, category text not null, shade text not null, tone text not null, finish text not null, price integer not null, color text not null, description text not null)`;
export default async function handler(_request, response) {
  const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING;
  const sql = databaseUrl ? neon(databaseUrl) : null;
  if (!sql) return response.status(503).json({error:'Database is not configured yet.'});
  try {
    await sql(schema);
    for (const [id,name,category,shade,tone,finish,price,color,description] of seedProducts) {
      await sql`INSERT INTO products (id,name,category,shade,tone,finish,price,color,description) VALUES (${id},${name},${category},${shade},${tone},${finish},${price},${color},${description}) ON CONFLICT (id) DO NOTHING`;
    }
    const rows = await sql`SELECT * FROM products ORDER BY id`;
    response.setHeader('Cache-Control', 'public, max-age=300');
    return response.status(200).json({products:rows});
  } catch (error) { console.error(error); return response.status(503).json({error:'The collection is temporarily unavailable.'}); }
}
