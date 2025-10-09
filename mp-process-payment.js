// /api/mp-process-payment.js
import { MercadoPagoConfig, Payment } from 'mercadopago';

const client = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN, // <- la pones en Vercel
});

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { payment: p = {}, order = {} } = req.body || {};
    const amount = Number(order.total) || 0;

    const body = {
      transaction_amount: amount,
      token: p.token,                       // lo genera el Brick del front
      installments: Number(p.installments) || 1,
      payment_method_id: p.paymentMethodId, // ej. "visa"
      issuer_id: p.issuerId,
      statement_descriptor: 'PIEL BENDITA',
      description: 'Compra en Piel Bendita',
      payer: {
        email: order?.buyer?.email || 'test_user@example.com',
        first_name: order?.buyer?.name || undefined
      },
      metadata: {
        items: (order.items || []).map(it => ({
          title: it.title,
          unit_price: Number(it.unit_price) || 0,
          quantity: Number(it.quantity) || 1
        })),
        buyer: order?.buyer || null
      }
      // binary_mode: true, // si lo activas devuelve solo approved o rejected (sin "pending")
    };

    const payment = new Payment(client);
    const result = await payment.create({ body });

    return res.status(200).json({
      id: result.id,
      status: result.status,               // approved | in_process | rejected
      status_detail: result.status_detail
    });
  } catch (err) {
    console.error('MP process error:', err?.message || err);
    return res.status(500).json({ error: 'payment_error' });
  }
}
