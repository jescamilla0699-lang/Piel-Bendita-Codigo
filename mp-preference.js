// api/mp-preference.js
const fetch = require('node-fetch'); // si estás usando node 18+, puedes eliminar esta línea

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const accessToken = process.env.MP_ACCESS_TOKEN;
    if (!accessToken) return res.status(500).json({ error: 'MP_ACCESS_TOKEN no configurada' });

    const { items = [], buyer = {} } = req.body || {};

    const mpItems = items.map(it => ({
      title: it.title || 'Producto',
      quantity: Number(it.quantity || 1),
      currency_id: 'MXN',
      unit_price: Number(it.unit_price || 0)
    }));

    const body = {
      items: mpItems,
      payer: { name: buyer.name || '', email: buyer.email || '' },
      back_urls: {
        success: `${process.env.SITE_URL || ''}/success.html`,
        pending: `${process.env.SITE_URL || ''}/pending.html`,
        failure: `${process.env.SITE_URL || ''}/failure.html`
      },
      auto_return: 'approved'
    };

    const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const data = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: data });

    return res.status(200).json({ init_point: data.init_point, preference_id: data.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno' });
  }
};

