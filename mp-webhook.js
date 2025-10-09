// /api/mp-webhook.js
import { MercadoPagoConfig, Payment } from 'mercadopago';

const client = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN,
});

export default async function handler(req, res) {
  try {
    const topic = req.query.type || req.body?.type || req.query.topic;
    const paymentId = req.query['data.id'] || req.body?.data?.id || req.query?.id;

    if ((topic === 'payment' || req.query?.topic === 'payment') && paymentId) {
      const payment = new Payment(client);
      const info = await payment.get({ id: paymentId });
      console.log('🔔 Webhook payment:', info.id, info.status, info.status_detail);
    } else {
      console.log('ℹ️ Webhook ping:', { topic, paymentId, query: req.query });
    }

    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('Webhook error:', e?.message || e);
    return res.status(200).json({ ok: true });
  }
}
