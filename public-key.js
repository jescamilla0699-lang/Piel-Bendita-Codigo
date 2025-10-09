export default function handler(req, res) {
  // Cachea 1 hora en el edge (mejor performance)
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=60');
  res.status(200).json({ publicKey: process.env.MP_PUBLIC_KEY || '' });
}
