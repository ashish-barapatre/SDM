const bcrypt = require('bcryptjs');
const db = require('../db');
const { signToken } = require('../middleware/auth');
const { persistUploadedImage } = require('../middleware/upload');
const { asyncHandler, slugify, safeJsonParse } = require('../utils/helpers');

const ADMIN_COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 24 * 60 * 60 * 1000,
};

exports.adminLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  const admin = await db.get('SELECT * FROM admins WHERE email = ?', [cleanEmail]);
  if (!admin) {
    return res.status(401).json({ error: 'Invalid admin credentials.' });
  }

  const valid = await bcrypt.compare(String(password), admin.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid admin credentials.' });
  }

  const safeAdmin = { id: admin.id, name: admin.name, email: admin.email, role: admin.role };
  const token = signToken({ id: admin.id, email: admin.email, role: admin.role, type: 'admin' });
  res.cookie('ab_admin_token', token, ADMIN_COOKIE_OPTS);
  return res.json({ token, admin: safeAdmin });
});

exports.adminLogout = asyncHandler(async (req, res) => {
  res.clearCookie('ab_admin_token');
  return res.json({ message: 'Admin logged out.' });
});

exports.adminMe = asyncHandler(async (req, res) => {
  const admin = await db.get('SELECT id, name, email, role, created_at FROM admins WHERE id = ?', [req.admin.id]);
  if (!admin) return res.status(404).json({ error: 'Admin not found.' });
  return res.json({ admin });
});

exports.getDashboardStats = asyncHandler(async (req, res) => {
  const usersRow = await db.get('SELECT COUNT(*) AS count FROM users');
  const productsRow = await db.get('SELECT COUNT(*) AS count FROM products');
  const ordersRow = await db.get('SELECT COUNT(*) AS count FROM orders');
  const revenueRow = await db.get(
    "SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE order_status != 'cancelled'"
  );
  const recentOrders = await db.all(
    'SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 8'
  );
  const lowStockProducts = await db.all(
    `SELECT p.id, p.name, p.model_number, p.stock, p.price, b.name AS brand_name
     FROM products p JOIN brands b ON p.brand_id = b.id
     WHERE p.stock <= 10 ORDER BY p.stock ASC LIMIT 6`
  );

  return res.json({
    stats: {
      totalUsers: Number(usersRow.count),
      totalProducts: Number(productsRow.count),
      totalOrders: Number(ordersRow.count),
      totalRevenue: Number(Number(revenueRow.total || 0).toFixed(2)),
    },
    recentOrders,
    lowStockProducts,
  });
});

exports.uploadProductImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image file provided.' });
  }
  const url = await persistUploadedImage(req.file);
  return res.status(201).json({ url });
});

exports.createProduct = asyncHandler(async (req, res) => {
  const {
    name,
    model_number,
    brand_id,
    category_id,
    price,
    original_price,
    processor,
    ram,
    storage,
    graphics,
    display,
    battery = 'Up to 10 Hours',
    os,
    warranty = '1 Year Onsite Warranty',
    description,
    stock = 10,
    image_url,
    gallery_images,
    is_featured = false,
    is_bestseller = false,
  } = req.body;

  if (!name || !model_number || !brand_id || !category_id || !price || !processor || !ram || !storage || !graphics || !display || !os || !description) {
    return res.status(400).json({ error: 'Please fill in all required laptop specifications.' });
  }

  let finalImageUrl = image_url;
  if (req.file) {
    finalImageUrl = await persistUploadedImage(req.file);
  }
  if (!finalImageUrl) {
    finalImageUrl = 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1000&q=80';
  }

  const numPrice = Number(price);
  const numOriginal = Number(original_price) || numPrice;
  const discountPercent = numOriginal > numPrice ? Math.round(((numOriginal - numPrice) / numOriginal) * 100) : 0;

  let slug = slugify(`${name}-${model_number}`);
  const existingSlug = await db.get('SELECT id FROM products WHERE slug = ?', [slug]);
  if (existingSlug) {
    slug = `${slug}-${Date.now().toString().slice(-4)}`;
  }

  const galleryArray = Array.isArray(gallery_images)
    ? gallery_images
    : typeof gallery_images === 'string' && gallery_images.trim().startsWith('[')
      ? safeJsonParse(gallery_images, [finalImageUrl])
      : [finalImageUrl];

  const resInsert = await db.run(
    `INSERT INTO products (
      name, model_number, slug, brand_id, category_id, price, original_price, discount_percent,
      processor, ram, storage, graphics, display, battery, os, warranty, description,
      stock, image_url, gallery_images, is_featured, is_bestseller
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      String(name).trim(),
      String(model_number).trim(),
      slug,
      Number(brand_id),
      Number(category_id),
      numPrice,
      numOriginal,
      discountPercent,
      String(processor).trim(),
      String(ram).trim(),
      String(storage).trim(),
      String(graphics).trim(),
      String(display).trim(),
      String(battery).trim(),
      String(os).trim(),
      String(warranty).trim(),
      String(description).trim(),
      Number(stock) || 0,
      finalImageUrl,
      JSON.stringify(galleryArray),
      is_featured === true || is_featured === 'true' || is_featured === 1 || is_featured === '1' ? 1 : 0,
      is_bestseller === true || is_bestseller === 'true' || is_bestseller === 1 || is_bestseller === '1' ? 1 : 0,
    ]
  );

  const product = await db.get('SELECT * FROM products WHERE id = ?', [resInsert.lastInsertId]);
  return res.status(201).json({ product, message: 'Laptop added successfully.' });
});

exports.updateProduct = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.get('SELECT * FROM products WHERE id = ?', [id]);
  if (!existing) {
    return res.status(404).json({ error: 'Laptop not found.' });
  }

  let finalImageUrl = req.body.image_url !== undefined ? req.body.image_url : existing.image_url;
  if (req.file) {
    finalImageUrl = await persistUploadedImage(req.file);
  }

  const price = req.body.price !== undefined ? Number(req.body.price) : Number(existing.price);
  const originalPrice = req.body.original_price !== undefined ? Number(req.body.original_price) : Number(existing.original_price);
  const discountPercent = originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;

  await db.run(
    `UPDATE products SET
      name = ?, model_number = ?, brand_id = ?, category_id = ?,
      price = ?, original_price = ?, discount_percent = ?,
      processor = ?, ram = ?, storage = ?, graphics = ?, display = ?,
      battery = ?, os = ?, warranty = ?, description = ?,
      stock = ?, image_url = ?, is_featured = ?, is_bestseller = ?,
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      req.body.name ?? existing.name,
      req.body.model_number ?? existing.model_number,
      req.body.brand_id !== undefined ? Number(req.body.brand_id) : existing.brand_id,
      req.body.category_id !== undefined ? Number(req.body.category_id) : existing.category_id,
      price,
      originalPrice,
      discountPercent,
      req.body.processor ?? existing.processor,
      req.body.ram ?? existing.ram,
      req.body.storage ?? existing.storage,
      req.body.graphics ?? existing.graphics,
      req.body.display ?? existing.display,
      req.body.battery ?? existing.battery,
      req.body.os ?? existing.os,
      req.body.warranty ?? existing.warranty,
      req.body.description ?? existing.description,
      req.body.stock !== undefined ? Number(req.body.stock) : existing.stock,
      finalImageUrl,
      req.body.is_featured !== undefined ? (req.body.is_featured ? 1 : 0) : existing.is_featured,
      req.body.is_bestseller !== undefined ? (req.body.is_bestseller ? 1 : 0) : existing.is_bestseller,
      id,
    ]
  );

  const updated = await db.get('SELECT * FROM products WHERE id = ?', [id]);
  return res.json({ product: updated, message: 'Laptop updated successfully.' });
});

exports.deleteProduct = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const usedInOrders = await db.get('SELECT id FROM order_items WHERE product_id = ? LIMIT 1', [id]);
  if (usedInOrders) {
    return res.status(400).json({ error: 'Cannot delete laptop linked to existing customer orders. Set stock to 0 instead.' });
  }
  await db.run('DELETE FROM products WHERE id = ?', [id]);
  return res.json({ message: 'Laptop deleted successfully.' });
});

exports.createCategory = asyncHandler(async (req, res) => {
  const { name, description = '', image_url = '' } = req.body;
  if (!name) return res.status(400).json({ error: 'Category name is required.' });
  const slug = slugify(name);
  const resInsert = await db.run(
    'INSERT INTO categories (name, slug, description, image_url) VALUES (?, ?, ?, ?)',
    [String(name).trim(), slug, description, image_url]
  );
  const category = await db.get('SELECT * FROM categories WHERE id = ?', [resInsert.lastInsertId]);
  return res.status(201).json({ category });
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const hasProducts = await db.get('SELECT id FROM products WHERE category_id = ? LIMIT 1', [id]);
  if (hasProducts) {
    return res.status(400).json({ error: 'Cannot delete category that still has laptops.' });
  }
  await db.run('DELETE FROM categories WHERE id = ?', [id]);
  return res.json({ message: 'Category deleted.' });
});

exports.createBrand = asyncHandler(async (req, res) => {
  const { name, description = '', logo_url = '' } = req.body;
  if (!name) return res.status(400).json({ error: 'Brand name is required.' });
  const slug = slugify(name);
  const resInsert = await db.run(
    'INSERT INTO brands (name, slug, description, logo_url) VALUES (?, ?, ?, ?)',
    [String(name).trim(), slug, description, logo_url]
  );
  const brand = await db.get('SELECT * FROM brands WHERE id = ?', [resInsert.lastInsertId]);
  return res.status(201).json({ brand });
});

exports.deleteBrand = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const hasProducts = await db.get('SELECT id FROM products WHERE brand_id = ? LIMIT 1', [id]);
  if (hasProducts) {
    return res.status(400).json({ error: 'Cannot delete brand that still has laptops.' });
  }
  await db.run('DELETE FROM brands WHERE id = ?', [id]);
  return res.json({ message: 'Brand deleted.' });
});

exports.listAllOrders = asyncHandler(async (req, res) => {
  const orders = await db.all('SELECT * FROM orders ORDER BY created_at DESC, id DESC');
  for (const order of orders) {
    order.items = await db.all('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
  }
  return res.json({ orders });
});

exports.updateOrderStatus = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { order_status, payment_status } = req.body;
  const allowedStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (order_status && !allowedStatuses.includes(order_status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }

  const existing = await db.get('SELECT * FROM orders WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Order not found.' });

  await db.run(
    'UPDATE orders SET order_status = ?, payment_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [order_status || existing.order_status, payment_status || existing.payment_status, id]
  );
  const updated = await db.get('SELECT * FROM orders WHERE id = ?', [id]);
  return res.json({ order: updated, message: 'Order status updated.' });
});

exports.listUsers = asyncHandler(async (req, res) => {
  const users = await db.all(
    `SELECT u.id, u.name, u.email, u.phone, u.created_at,
            COUNT(o.id) AS order_count,
            COALESCE(SUM(CASE WHEN o.order_status != 'cancelled' THEN o.total_amount ELSE 0 END), 0) AS total_spent
     FROM users u
     LEFT JOIN orders o ON o.user_id = u.id
     GROUP BY u.id
     ORDER BY u.created_at DESC`
  );
  return res.json({ users });
});

exports.listAllReviews = asyncHandler(async (req, res) => {
  const reviews = await db.all(
    `SELECT r.*, p.name AS product_name
     FROM reviews r
     JOIN products p ON r.product_id = p.id
     ORDER BY r.created_at DESC`
  );
  return res.json({ reviews });
});

exports.deleteReview = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const review = await db.get('SELECT product_id FROM reviews WHERE id = ?', [id]);
  if (!review) return res.status(404).json({ error: 'Review not found.' });

  await db.run('DELETE FROM reviews WHERE id = ?', [id]);
  const stats = await db.get(
    'SELECT COALESCE(AVG(rating), 4.5) AS avg_rating, COUNT(*) AS cnt FROM reviews WHERE product_id = ?',
    [review.product_id]
  );
  await db.run(
    'UPDATE products SET rating_avg = ?, review_count = ? WHERE id = ?',
    [Number(Number(stats.avg_rating).toFixed(1)), Number(stats.cnt), review.product_id]
  );
  return res.json({ message: 'Review deleted.' });
});
