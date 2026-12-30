const db = require('../db');
const { asyncHandler, generateOrderNumber } = require('../utils/helpers');

exports.createOrder = asyncHandler(async (req, res) => {
  const {
    customer_name,
    customer_email,
    customer_phone,
    shipping_address,
    city,
    state,
    postal_code,
    payment_method = 'COD',
    notes = '',
    items: directItems,
    clear_cart = true,
  } = req.body;

  if (!customer_name || !customer_email || !customer_phone || !shipping_address || !city || !state || !postal_code) {
    return res.status(400).json({ error: 'Please complete all shipping and contact fields.' });
  }

  const method = String(payment_method).toUpperCase() === 'ONLINE' ? 'ONLINE' : 'COD';

  const result = await db.transaction(async (tx) => {
    let orderItems = [];

    if (Array.isArray(directItems) && directItems.length > 0) {
      for (const item of directItems) {
        const product = await tx.get('SELECT * FROM products WHERE id = ?', [Number(item.product_id)]);
        if (!product) throw Object.assign(new Error('Selected laptop no longer exists.'), { status: 404 });
        const qty = Math.max(1, Number(item.quantity) || 1);
        if (product.stock < qty) {
          throw Object.assign(new Error(`Insufficient stock for ${product.name}. Only ${product.stock} available.`), { status: 400 });
        }
        orderItems.push({ product, quantity: qty });
      }
    } else {
      const cartRows = await tx.all(
        `SELECT ci.quantity, p.*
         FROM cart_items ci
         JOIN products p ON ci.product_id = p.id
         WHERE ci.user_id = ?`,
        [req.user.id]
      );
      if (cartRows.length === 0) {
        throw Object.assign(new Error('Your shopping cart is empty.'), { status: 400 });
      }
      for (const row of cartRows) {
        if (row.stock < row.quantity) {
          throw Object.assign(new Error(`Insufficient stock for ${row.name}. Only ${row.stock} available.`), { status: 400 });
        }
        orderItems.push({ product: row, quantity: Number(row.quantity) });
      }
    }

    let subtotal = 0;
    let originalTotal = 0;
    for (const entry of orderItems) {
      subtotal += Number(entry.product.price) * entry.quantity;
      originalTotal += Number(entry.product.original_price) * entry.quantity;
    }
    const discountTotal = Math.max(0, originalTotal - subtotal);
    const shippingFee = 0;
    const totalAmount = subtotal + shippingFee;

    const orderNumber = generateOrderNumber();
    const paymentStatus = method === 'ONLINE' ? 'pending_gateway' : 'pending';
    const orderStatus = 'confirmed';

    const orderRes = await tx.run(
      `INSERT INTO orders (
        order_number, user_id, customer_name, customer_email, customer_phone,
        shipping_address, city, state, postal_code, payment_method, payment_status,
        order_status, subtotal, discount_total, shipping_fee, total_amount, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderNumber,
        req.user.id,
        String(customer_name).trim(),
        String(customer_email).trim(),
        String(customer_phone).trim(),
        String(shipping_address).trim(),
        String(city).trim(),
        String(state).trim(),
        String(postal_code).trim(),
        method,
        paymentStatus,
        orderStatus,
        Number(subtotal.toFixed(2)),
        Number(discountTotal.toFixed(2)),
        shippingFee,
        Number(totalAmount.toFixed(2)),
        String(notes).trim(),
      ]
    );

    const orderId = orderRes.lastInsertId;

    for (const entry of orderItems) {
      const unitPrice = Number(entry.product.price);
      await tx.run(
        `INSERT INTO order_items (
          order_id, product_id, product_name, product_image, unit_price, quantity, total_price
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          entry.product.id,
          entry.product.name,
          entry.product.image_url,
          unitPrice,
          entry.quantity,
          Number((unitPrice * entry.quantity).toFixed(2)),
        ]
      );

      await tx.run(
        'UPDATE products SET stock = stock - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [entry.quantity, entry.product.id]
      );
    }

    if (clear_cart && (!Array.isArray(directItems) || directItems.length === 0)) {
      await tx.run('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
    }

    const order = await tx.get('SELECT * FROM orders WHERE id = ?', [orderId]);
    const items = await tx.all('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
    return { order, items };
  });

  return res.status(201).json({
    ...result,
    payment_gateway_ready: method === 'ONLINE',
    message: `Order ${result.order.order_number} placed successfully!`,
  });
});

exports.getUserOrders = asyncHandler(async (req, res) => {
  const orders = await db.all(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC',
    [req.user.id]
  );

  for (const order of orders) {
    order.items = await db.all('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
  }

  return res.json({ orders });
});

exports.getOrderByNumber = asyncHandler(async (req, res) => {
  const order = await db.get(
    'SELECT * FROM orders WHERE order_number = ? AND user_id = ?',
    [req.params.orderNumber, req.user.id]
  );
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }
  order.items = await db.all('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
  return res.json({ order });
});

exports.cancelOrder = asyncHandler(async (req, res) => {
  const orderId = Number(req.params.id);
  const order = await db.get('SELECT * FROM orders WHERE id = ? AND user_id = ?', [orderId, req.user.id]);
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  if (!['pending', 'confirmed'].includes(order.order_status)) {
    return res.status(400).json({ error: `Orders in '${order.order_status}' status can no longer be cancelled.` });
  }

  await db.transaction(async (tx) => {
    await tx.run(
      "UPDATE orders SET order_status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [orderId]
    );
    const items = await tx.all('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [orderId]);
    for (const item of items) {
      await tx.run(
        'UPDATE products SET stock = stock + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [item.quantity, item.product_id]
      );
    }
  });

  const updated = await db.get('SELECT * FROM orders WHERE id = ?', [orderId]);
  updated.items = await db.all('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
  return res.json({ order: updated, message: `Order ${order.order_number} has been cancelled.` });
});
