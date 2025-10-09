// api/env.js
module.exports = (req, res) => {
  const publicKey = process.env.MP_PUBLIC_KEY || '';

  if (!publicKey) {
    return res.status(500).json({ error: 'MP_PUBLIC_KEY no configurada' });
  }

  res.status(200).json({ publicKey });
};
