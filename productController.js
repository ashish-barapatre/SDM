const db = require('../db');
const { asyncHandler, safeJsonParse } = require('../utils/helpers');

function formatProduct(row) {
  if (!row) return null;
  return {
    ...row,
    gallery_images: safeJsonParse(row.gallery_images, [row.image_url]),
    is_featured: Boolean(row.is_featured),
    is_bestseller: Boolean(row.is_bestseller),
  };
}

exports.listProducts = asyncHandler(async (req, res) => {
  const {
    q,
    brand,
    category,
    minPrice,
    maxPrice,
    ram,
    storage,
    os,
    featured,
    bestseller,
    sort = 'newest',
    limit = 50,
    offset = 0,
  } = req.query;

  const where = [];
  const params = [];

  if (q) {
    where.push('(LOWER(p.name) LIKE ? OR LOWER(p.processor) LIKE ? OR LOWER(p.graphics) LIKE ? OR LOWER(b.name) LIKE ? OR LOWER(c.name) LIKE ?)');
    const term = `%${String(q).toLowerCase().trim()}%`;
    params.push(term, term, term, term, term);
  }

  if (brand) {
    where.push('(b.slug = ? OR LOWER(b.name) = ?)');
    params.push(String(brand).toLowerCase(), String(brand).toLowerCase());
  }

  if (category) {
    where.push('(c.slug = ? OR LOWER(c.name) = ?)');
    params.push(String(category).toLowerCase(), String(category).toLowerCase());
  }

  if (minPrice !== undefined && minPrice !== '') {
    where.push('p.price >= ?');
    params.push(Number(minPrice));
  }

  if (maxPrice !== undefined && maxPrice !== '') {
    where.push('p.price <= ?');
    params.push(Number(maxPrice));
  }

  if (ram) {
    where.push('LOWER(p.ram) LIKE ?');
    params.push(`%${String(ram).toLowerCase()}%`);
  }

  if (storage) {
    where.push('LOWER(p.storage) LIKE ?');
    params.push(`%${String(storage).toLowerCase()}%`);
  }

  if (os) {
    where.push('LOWER(p.os) LIKE ?');
    params.push(`%${String(os).toLowerCase()}%`);
  }

  if (featured === 'true' || featured === '1') {
    where.push('p.is_featured = 1');
  }

  if (bestseller === 'true' || bestseller === '1') {
    where.push('p.is_bestseller = 1');
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  let orderBy = 'p.created_at DESC, p.id DESC';
  if (sort === 'price_asc') orderBy = 'p.price ASC';
  else if (sort === 'price_desc') orderBy = 'p.price DESC';
  else if (sort === 'rating') orderBy = 'p.rating_avg DESC, p.review_count DESC';
  else if (sort === 'discount') orderBy = 'p.discount_percent DESC';

  const sql = `
    SELECT p.*, b.name AS brand_name, b.slug AS brand_slug, c.name AS category_name, c.slug AS category_slug
    FROM products p
    JOIN brands b ON p.brand_id = b.id
    JOIN categories c ON p.category_id = c.id
    ${whereClause}
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?
  `;

  const rows = await db.all(sql, [...params, Math.min(Number(limit) || 50, 100), Number(offset) || 0]);
  return res.json({ products: rows.map(formatProduct) });
});

exports.getProduct = asyncHandler(async (req, res) => {
  const { idOrSlug } = req.params;
  const isNumeric = /^\d+$/.test(idOrSlug);
  const sql = `
    SELECT p.*, b.name AS brand_name, b.slug AS brand_slug, c.name AS category_name, c.slug AS category_slug
    FROM products p
    JOIN brands b ON p.brand_id = b.id
    JOIN categories c ON p.category_id = c.id
    WHERE ${isNumeric ? 'p.id = ?' : 'p.slug = ?'}
  `;
  const row = await db.get(sql, [isNumeric ? Number(idOrSlug) : idOrSlug]);
  if (!row) {
    return res.status(404).json({ error: 'Laptop not found.' });
  }

  const reviews = await db.all(
    'SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC',
    [row.id]
  );

  const relatedRows = await db.all(
    `SELECT p.*, b.name AS brand_name, c.name AS category_name
     FROM products p
     JOIN brands b ON p.brand_id = b.id
     JOIN categories c ON p.category_id = c.id
     WHERE p.category_id = ? AND p.id != ?
     ORDER BY p.is_bestseller DESC, p.rating_avg DESC
     LIMIT 4`,
    [row.category_id, row.id]
  );

  return res.json({
    product: formatProduct(row),
    reviews,
    related: relatedRows.map(formatProduct),
  });
});

exports.compareProducts = asyncHandler(async (req, res) => {
  const idsParam = String(req.query.ids || '');
  const ids = idsParam
    .split(',')
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 4);

  if (ids.length === 0) {
    return res.json({ products: [] });
  }

  const placeholders = ids.map(() => '?').join(',');
  const rows = await db.all(
    `SELECT p.*, b.name AS brand_name, c.name AS category_name
     FROM products p
     JOIN brands b ON p.brand_id = b.id
     JOIN categories c ON p.category_id = c.id
     WHERE p.id IN (${placeholders})`,
    ids
  );

  return res.json({ products: rows.map(formatProduct) });
});

exports.listCategories = asyncHandler(async (req, res) => {
  const categories = await db.all(
    `SELECT c.*, COUNT(p.id) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.id ASC`
  );
  return res.json({ categories });
});

exports.listBrands = asyncHandler(async (req, res) => {
  const brands = await db.all(
    `SELECT b.*, COUNT(p.id) AS product_count
     FROM brands b
     LEFT JOIN products p ON p.brand_id = b.id
     GROUP BY b.id
     ORDER BY b.name ASC`
  );
  return res.json({ brands });
});

exports.addReview = asyncHandler(async (req, res) => {
  const productId = Number(req.params.id);
  const { rating, title = '', comment } = req.body;
  const numRating = Number(rating);

  if (!numRating || numRating < 1 || numRating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
  }
  if (!comment || String(comment).trim().length < 3) {
    return res.status(400).json({ error: 'Please write a short review comment.' });
  }

  const product = await db.get('SELECT id FROM products WHERE id = ?', [productId]);
  if (!product) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  await db.run(
    'INSERT INTO reviews (product_id, user_id, user_name, rating, title, comment) VALUES (?, ?, ?, ?, ?, ?)',
    [productId, req.user.id, req.user.name, numRating, String(title).trim(), String(comment).trim()]
  );

  const stats = await db.get(
    'SELECT AVG(rating) AS avg_rating, COUNT(*) AS cnt FROM reviews WHERE product_id = ?',
    [productId]
  );

  await db.run(
    'UPDATE products SET rating_avg = ?, review_count = ? WHERE id = ?',
    [Number(Number(stats.avg_rating || 5).toFixed(1)), Number(stats.cnt || 0), productId]
  );

  const reviews = await db.all('SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC', [productId]);
  return res.status(201).json({ reviews, message: 'Review submitted successfully.' });
});
