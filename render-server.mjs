import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { Pool } from 'pg';
import { products as seedProducts } from './catalog.mjs';

const port = Number(process.env.PORT || 10000);
const databaseUrl = process.env.DATABASE_URL || '';
const usePostgres = Boolean(databaseUrl);
let sqlite;
let pool;
if (usePostgres) {
  pool = new Pool({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false }, max: 3 });
  await pool.query('CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, name TEXT, category TEXT, shade TEXT, tone TEXT, finish TEXT, price INTEGER, color TEXT, description TEXT)');
  await pool.query('CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, customer TEXT, email TEXT, address TEXT, items JSONB, total INTEGER, payment_method TEXT DEFAULT $$cod$$, created_at TIMESTAMPTZ DEFAULT NOW())');
  for (const p of seedProducts) await pool.query('INSERT INTO products (id,name,category,shade,tone,finish,price,color,description) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (id) DO NOTHING', p);
} else {
  const dbPath = process.env.MYMY_DB || '.data/shop.sqlite';
  if (dbPath !== ':memory:') await mkdir('.data', { recursive: true });
  sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
  sqlite.exec('CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, name TEXT, category TEXT, shade TEXT, tone TEXT, finish TEXT, price INTEGER, color TEXT, description TEXT)');
  sqlite.exec('CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, customer TEXT, email TEXT, address TEXT, items TEXT, total INTEGER, payment_method TEXT DEFAULT "cod", created_at TEXT DEFAULT CURRENT_TIMESTAMP)');
  const insert = sqlite.prepare('INSERT OR IGNORE INTO products VALUES (?,?,?,?,?,?,?,?,?)');
  for (const p of seedProducts) insert.run(...p);
}

const json = (res, status, body) => { const text = JSON.stringify(body); res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}); res.end(text); };
const readBody = async req => { let raw=''; for await (const chunk of req) { raw += chunk; if (raw.length > 20000) throw new Error('too large'); } return JSON.parse(raw || '{}'); };
const mime = {html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',svg:'image/svg+xml',json:'application/json'};
const productsQuery = async () => usePostgres ? (await pool.query('SELECT * FROM products ORDER BY id')).rows : sqlite.prepare('SELECT * FROM products ORDER BY id').all();
const adminPassword = process.env.ADMIN_PASSWORD || '';
const ordersQuery = async () => usePostgres ? (await pool.query('SELECT id, customer, email, address, items, total, payment_method, created_at FROM orders ORDER BY created_at DESC')).rows : sqlite.prepare('SELECT id, customer, email, address, items, total, payment_method, created_at FROM orders ORDER BY created_at DESC').all();

createServer(async (req,res) => {
  try {
    const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
    if (url.pathname === '/api/products' && req.method === 'GET') return json(res, 200, {products: await productsQuery()});
    if (url.pathname === '/api/orders' && req.method === 'POST') {
      const body = await readBody(req);
      const customer = typeof body.customer === 'string' ? body.customer.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const address = typeof body.address === 'string' ? body.address.trim() : '';
      if (!customer || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || address.length < 8 || body.payment_method !== 'cod' || !Array.isArray(body.items) || !body.items.length) return json(res, 400, {error:'Enter valid delivery details and select a product.'});
      const id = typeof body.id === 'string' ? body.id : crypto.randomUUID();
      const ids = body.items.map(item => item?.id).filter(Boolean);
      const catalogRows = usePostgres
        ? (await pool.query('SELECT id, name, price FROM products WHERE id = ANY($1::text[])', [ids])).rows
        : sqlite.prepare('SELECT id, name, price FROM products WHERE id IN (' + ids.map(() => '?').join(',') + ')').all(...ids);
      const catalogMap = new Map(catalogRows.map(product => [product.id, product]));
      const lines = body.items.map(item => { const product = catalogMap.get(item?.id); const quantity = Number(item?.quantity); if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) throw new Error('invalid item'); return {id: product.id, name: product.name, price: Number(product.price), quantity}; });
      const total = lines.reduce((sum, item) => sum + item.price * item.quantity, 0);
      if (usePostgres) await pool.query('INSERT INTO orders (id,customer,email,address,items,total,payment_method) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7) ON CONFLICT (id) DO NOTHING',[id,customer,email,address,JSON.stringify(lines),total,'cod']);
      else sqlite.prepare('INSERT OR IGNORE INTO orders (id,customer,email,address,items,total,payment_method) VALUES (?,?,?,?,?,?,?)').run(id, customer, email, address, JSON.stringify(lines), total, 'cod');
      return json(res, 201, {id, total, payment_method:'cod'});
    }
    if (url.pathname === '/api/admin/orders' && req.method === 'GET') {
      if (!adminPassword || req.headers['x-admin-password'] !== adminPassword) return json(res, 401, {error:'Unauthorized.'});
      const orders = await ordersQuery();
      return json(res, 200, {orders: orders.map(order => ({...order, items: typeof order.items === 'string' ? JSON.parse(order.items || '[]') : (order.items || [])}))});
    }
    if (url.pathname.startsWith('/api/')) return json(res, 404, {error:'Endpoint unavailable.'});
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!path.startsWith('/') || path.includes('..')) return json(res, 404, {error:'Not found'});
    const file = new URL('.' + path, import.meta.url);
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) return json(res, 404, {error:'Not found'});
    const ext = path.split('.').pop();
    res.writeHead(200, {'Content-Type': mime[ext] || 'application/octet-stream','Cache-Control':'public, max-age=300'});
    res.end(req.method === 'HEAD' ? undefined : await readFile(file));
  } catch (error) { console.error(error); json(res, 500, {error:'The store is temporarily unavailable.'}); }
}).listen(port, '0.0.0.0', () => console.log('MYMYMAKEUP listening on ' + port + ' using ' + (usePostgres ? 'Postgres' : 'SQLite')));