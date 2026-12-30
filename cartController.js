const db = require('../db');
const { asyncHandler } = require('../utils/helpers');

async function buildCartResponse(userId) {
  const items = await db.all(
    `SELECT ci.id, ci.product_id, ci.quantity,
            p.name, p.slug, p.model_number, p.price, p.original_price, p.discount_percent,
            p.processor, p.ram, p.storage, p.image_url, p.stock,
            b.name AS brand_name
     FROM cart_items ci
     JOIN products p ON ci.product_id = p.id
     JOIN brands b ON p.brand_id = b.id
     WHERE ci.user_id = ?
     ORDER BY ci.created_at DESC`,
    [userId]
  );

  let subtotal = 0;
  let originalSubtotal = 0;
  for (const item of items) {
    subtotal += Number(item.price) * Number(item.quantity);
    originalSubtotal += Number(item.original_price) * Number(item.quantity);
  }
  const discountTotal = Math.max(0, originalSubtotal - subtotal);
  const shippingFee = 0; // Free express insured shipping on all laptops
  const total = subtotal + shippingFee;

  return {
    items,
    summary: {
      itemCount: items.reduce((acc, i) => acc + Number(i.quantity), 0),
      subtotal: Number(subtotal.toFixed(2)),
      originalSubtotal: Number(originalSubtotal.toFixed(2)),
      discountTotal: Number(discountTotal.toFixed(2)),
      shippingFee,
      total: Number(total.toFixed(2)),
    },
  };
}

exports.getCart = asyncHandler(async (req, res) => {
  const cart = await buildCartResponse(req.user.id);
  return res.json(cart);
});

exports.addToCart = asyncHandler(async (req, res) => {
  const { product_id, quantity = 1 } = req.body;
  const qty = Math.max(1, Number(quantity) || 1);
  const product = await db.get('SELECT id, stock, name FROM products WHERE id = ?', [product_id]);
  if (!product) {
    return res.status(404).json({ error: 'Laptop not found.' });
  }
  if (product.stock < 1) {
    return res.status(400).json({ error: 'This laptop is currently out of stock.' });
  }

  const existing = await db.get(
    'SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?',
    [req.user.id, product_id]
  );

  if (existing) {
    const newQty = Math.min(product.stock, Number(existing.quantity) + qty);
    await db.run(
      'UPDATE cart_items SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [newQty, existing.id]
    );
  } else {
    const clampedQty = Math.min(product.stock, qty);
    await db.run(
      'INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)',
      [req.user.id, product_id, clampedQty]
    );
  }

  const cart = await buildCartResponse(req.user.id);
  return res.json({ ...cart, message: `${product.name} added to cart.` });
});

exports.updateCartItem = asyncHandler(async (req, res) => {
  const productId = Number(req.params.productId);
  const { quantity } = req.body;
  const qty = Number(quantity);

  if (qty <= 0) {
    await db.run('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?', [req.user.id, productId]);
  } else {
    const product = await db.get('SELECT stock FROM products WHERE id = ?', [productId]);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const clampedQty = Math.min(product.stock, qty);
    await db.run(
      'UPDATE cart_items SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND product_id = ?',
      [clampedQty, req.user.id, productId]
    );
  }

  const cart = await buildCartResponse(req.user.id);
  return res.json(cart);
});

exports.removeCartItem = asyncHandler(async (req, res) => {
  const productId = Number(req.params.productId);
  await db.run('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?', [req.user.id, productId]);
  const cart = await buildCartResponse(req.user.id);
  return res.json(cart);
});

exports.clearCart = asyncHandler(async (req, res) => {
  await db.run('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
  const cart = await buildCartResponse(req.user.id);
  return res.json(cart);
});

exports.syncCart = asyncHandler(async (req, res) => {
  const { items = [] } = req.body;
  if (Array.isArray(items)) {
    for (const item of items) {
      const productId = Number(item.product_id);
      const qty = Math.max(1, Number(item.quantity) || 1);
      const product = await db.get('SELECT id, stock FROM products WHERE id = ?', [productId]);
      if (!product || product.stock < 1) continue;

      const existing = await db.get(
        'SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?',
        [req.user.id, productId]
      );
      if (existing) {
        const merged = Math.min(product.stock, Math.max(Number(existing.quantity), qty));
        await db.run('UPDATE cart_items SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [merged, existing.id]);
      } else {
        await db.run('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)', [
          req.user.id,
          productId,
          Math.min(product.stock, qty),
        ]);
      }
    }
  }
  const cart = await buildCartResponse(req.user.id);
  return res.json(cart);
});
