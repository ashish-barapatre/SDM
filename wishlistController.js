const db = require('../db');
const { asyncHandler } = require('../utils/helpers');

exports.getWishlist = asyncHandler(async (req, res) => {
  const items = await db.all(
    `SELECT w.id AS wishlist_id, w.created_at AS added_at,
            p.*, b.name AS brand_name, c.name AS category_name
     FROM wishlists w
     JOIN products p ON w.product_id = p.id
     JOIN brands b ON p.brand_id = b.id
     JOIN categories c ON p.category_id = c.id
     WHERE w.user_id = ?
     ORDER BY w.created_at DESC`,
    [req.user.id]
  );
  return res.json({ items });
});

exports.toggleWishlist = asyncHandler(async (req, res) => {
  const productId = Number(req.body.product_id);
  const product = await db.get('SELECT id, name FROM products WHERE id = ?', [productId]);
  if (!product) {
    return res.status(404).json({ error: 'Laptop not found.' });
  }

  const existing = await db.get(
    'SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?',
    [req.user.id, productId]
  );

  if (existing) {
    await db.run('DELETE FROM wishlists WHERE id = ?', [existing.id]);
    return res.json({ wishlisted: false, message: `${product.name} removed from wishlist.` });
  }

  await db.run('INSERT INTO wishlists (user_id, product_id) VALUES (?, ?)', [req.user.id, productId]);
  return res.status(201).json({ wishlisted: true, message: `${product.name} saved to wishlist.` });
});

exports.removeWishlistItem = asyncHandler(async (req, res) => {
  const productId = Number(req.params.productId);
  await db.run('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?', [req.user.id, productId]);
  return res.json({ message: 'Removed from wishlist.' });
});
