export default function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({error:'Endpoint unavailable.'});
  const body = request.body || {};
  const valid = body.payment_method === 'cod' && typeof body.customer === 'string' && body.customer.trim() &&
    typeof body.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email) &&
    typeof body.address === 'string' && body.address.trim().length >= 8 && Array.isArray(body.items) && body.items.length;
  if (!valid) return response.status(400).json({error:'Enter valid delivery details and select a product.'});
  response.status(201).json({id: body.id || crypto.randomUUID(), payment_method:'cod'});
}
