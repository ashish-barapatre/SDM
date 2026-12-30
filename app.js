const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { initDb, sha1, queryAll, queryOne, runSql, IS_VERCEL } = require('./db');

const app = express();
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const SESSION_SECRET = process.env.SESSION_SECRET || 'ab-laptops-hmac-secret-2026-vercel-key';
const COOKIE_NAME = 'ab_session';

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Ensure DB initialized for every request (safe idempotent promise)
app.use(async (req, res, next) => {
  try {
    await initDb();
    next();
  } catch (err) {
    console.error('DB init error:', err);
    res.status(500).json({ error: 'Database initialization failed' });
  }
});

// Lightweight security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// --- Cookie & Stateless Signed Session Helpers ---
function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader) return result;
  cookieHeader.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx === -1) return;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  });
  return result;
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function setSessionCookie(res, user) {
  const token = signToken({
    id: user.id,
    email: user.email,
    role: user.role,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  });
  const secureFlag = process.env.NODE_ENV === 'production' && IS_VERCEL ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 3600}${secureFlag}`
  );
}

function clearSessionCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    contact: u.contact || '',
    address: u.address || '',
    role: u.role || 'user',
    created_at: u.created_at
  };
}

function getAuthUser(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME] || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const data = verifyToken(token);
  if (!data || !data.id) return null;
  const user = queryOne('SELECT id, name, email, contact, address, role, created_at FROM users WHERE id = ?', [data.id]);
  return user || null;
}

function requireAuth(req, res, next) {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required. Please log in.' });
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });
  if (user.role !== 'admin') return res.status(403).json({ error: 'Admin access required.' });
  req.user = user;
  next();
}

function getBaseUrl(req) {
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'ab-laptops.vercel.app';
  return `${proto}://${host}`;
}

function safeJsonParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function formatProduct(p) {
  if (!p) return null;
  return {
    ...p,
    price: Number(p.price),
    original_price: Number(p.original_price || 0),
    stock: Number(p.stock || 0),
    rating: Number(p.rating || 4.8),
    reviews_count: Number(p.reviews_count || 0),
    featured: Boolean(p.featured),
    gallery: safeJsonParse(p.gallery, [p.image]),
    colors: safeJsonParse(p.colors, ['Obsidian Black'])
  };
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// --- SEO Dynamic Routes (robots.txt & sitemap.xml) ---
app.get('/robots.txt', (req, res) => {
  const base = getBaseUrl(req);
  const txt = [
    '# robots.txt for AB Laptops — Allow all search engine bots',
    'User-agent: *',
    'Allow: /',
    '',
    'User-agent: Googlebot',
    'Allow: /',
    '',
    'User-agent: Bingbot',
    'Allow: /',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    ''
  ].join('\n');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(txt);
});

app.get('/sitemap.xml', (req, res) => {
  const base = getBaseUrl(req);
  const today = new Date().toISOString().split('T')[0];

  const staticPages = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    { path: '/shop.html', priority: '0.95', changefreq: 'daily' },
    { path: '/blog.html', priority: '0.9', changefreq: 'weekly' },
    { path: '/about.html', priority: '0.8', changefreq: 'monthly' },
    { path: '/contact.html', priority: '0.8', changefreq: 'monthly' },
    { path: '/terms.html', priority: '0.4', changefreq: 'yearly' },
    { path: '/privacy.html', priority: '0.4', changefreq: 'yearly' },
    { path: '/cookies.html', priority: '0.4', changefreq: 'yearly' },
    { path: '/gdpr.html', priority: '0.5', changefreq: 'yearly' }
  ];

  const blogs = queryAll('SELECT slug, published_at FROM blogs ORDER BY published_at DESC');
  const products = queryAll('SELECT slug, created_at FROM products ORDER BY id ASC');

  const urls = [];
  for (const p of staticPages) {
    urls.push(`  <url>
    <loc>${base}${p.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`);
  }
  for (const b of blogs) {
    const lastmod = (b.published_at || today).slice(0, 10);
    urls.push(`  <url>
    <loc>${base}/blog/${encodeURIComponent(b.slug)}.html</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.85</priority>
  </url>`);
  }
  for (const pr of products) {
    const lastmod = (pr.created_at || today).slice(0, 10);
    urls.push(`  <url>
    <loc>${base}/product.html?slug=${encodeURIComponent(pr.slug)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join('\n')}
</urlset>`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(xml);
});

// --- Health Check ---
app.get('/api/health', (req, res) => {
  const products = queryOne('SELECT COUNT(*) AS count FROM products').count;
  const blogs = queryOne('SELECT COUNT(*) AS count FROM blogs').count;
  const users = queryOne('SELECT COUNT(*) AS count FROM users').count;
  res.json({
    status: 'ok',
    brand: 'AB Laptops',
    runtime: IS_VERCEL ? 'vercel-serverless' : 'node-local',
    db: 'sqlite (sql.js)',
    counts: { products, blogs, users },
    timestamp: new Date().toISOString()
  });
});

// --- Auth APIs (SHA1 password hashing as specified) ---
app.post('/api/auth/register', (req, res) => {
  try {
    const { name, email, contact, address, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    const existing = queryOne('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const hashed = sha1(password);
    const result = runSql(
      'INSERT INTO users (name, email, contact, address, password, role) VALUES (?, ?, ?, ?, ?, ?)',
      [String(name).trim(), cleanEmail, String(contact || '').trim(), String(address || '').trim(), hashed, 'user']
    );
    const user = queryOne('SELECT * FROM users WHERE id = ?', [result.lastInsertRowid]);
    setSessionCookie(res, user);
    res.status(201).json({ user: sanitizeUser(user), message: 'Account created successfully.' });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Failed to create account.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const hashed = sha1(password);
    const user = queryOne('SELECT * FROM users WHERE email = ? AND password = ?', [cleanEmail, hashed]);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    setSessionCookie(res, user);
    res.json({ user: sanitizeUser(user), message: `Welcome back, ${user.name}!` });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ message: 'Logged out successfully.' });
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ user: null });
  res.json({ user: sanitizeUser(user) });
});

app.put('/api/auth/profile', requireAuth, (req, res) => {
  const { name, contact, address, newPassword } = req.body || {};
  const nextName = name ? String(name).trim() : req.user.name;
  const nextContact = contact !== undefined ? String(contact).trim() : req.user.contact;
  const nextAddress = address !== undefined ? String(address).trim() : req.user.address;

  if (newPassword && String(newPassword).length >= 6) {
    runSql(
      'UPDATE users SET name = ?, contact = ?, address = ?, password = ? WHERE id = ?',
      [nextName, nextContact, nextAddress, sha1(newPassword), req.user.id]
    );
  } else {
    runSql(
      'UPDATE users SET name = ?, contact = ?, address = ? WHERE id = ?',
      [nextName, nextContact, nextAddress, req.user.id]
    );
  }
  const updated = queryOne('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ user: sanitizeUser(updated), message: 'Profile updated.' });
});

// GDPR Article 20 — Export User Data
app.get('/api/auth/export-data', requireAuth, (req, res) => {
  const orders = queryAll('SELECT order_number, subtotal, discount, shipping, tax, total, status, shipping_address, items_json, created_at FROM orders WHERE user_id = ? OR customer_email = ?', [req.user.id, req.user.email])
    .map((o) => ({ ...o, items: safeJsonParse(o.items_json, []) }));
  const wishlist = queryAll(
    'SELECT p.name, p.slug, p.price FROM wishlist w JOIN products p ON p.id = w.product_id WHERE w.user_id = ?',
    [req.user.id]
  );
  res.setHeader('Content-Disposition', 'attachment; filename="ab-laptops-my-data.json"');
  res.json({
    exported_at: new Date().toISOString(),
    controller: 'AB Laptops Inc.',
    gdpr_basis: 'Article 20 - Right to Data Portability',
    profile: sanitizeUser(req.user),
    orders,
    wishlist
  });
});

// GDPR Article 17 — Erase Account
app.delete('/api/auth/delete-account', requireAuth, (req, res) => {
  if (req.user.role === 'admin') {
    return res.status(400).json({ error: 'Default admin account cannot be self-deleted.' });
  }
  runSql('DELETE FROM cart_items WHERE user_id = ?', [req.user.id], false);
  runSql('DELETE FROM wishlist WHERE user_id = ?', [req.user.id], false);
  runSql('UPDATE orders SET customer_name = ?, customer_email = ?, customer_contact = ?, shipping_address = ? WHERE user_id = ?',
    ['Deleted User', `deleted-${req.user.id}@anonymized.local`, 'REDACTED', 'REDACTED', req.user.id], false);
  runSql('DELETE FROM users WHERE id = ?', [req.user.id], true);
  clearSessionCookie(res);
  res.json({ message: 'Your account and personal data have been erased under GDPR Article 17.' });
});

// --- Products & Reviews APIs ---
app.get('/api/products', (req, res) => {
  const { category, search, featured, sort, minPrice, maxPrice } = req.query;
  const clauses = [];
  const params = [];

  if (category && category !== 'All') {
    clauses.push('LOWER(category) = LOWER(?)');
    params.push(String(category));
  }
  if (featured === 'true' || featured === '1') {
    clauses.push('featured = 1');
  }
  if (search) {
    clauses.push('(LOWER(name) LIKE ? OR LOWER(tagline) LIKE ? OR LOWER(cpu) LIKE ? OR LOWER(gpu) LIKE ? OR LOWER(category) LIKE ? OR LOWER(description) LIKE ?)');
    const like = `%${String(search).toLowerCase()}%`;
    params.push(like, like, like, like, like, like);
  }
  if (minPrice !== undefined && minPrice !== '') {
    clauses.push('price >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice !== undefined && maxPrice !== '') {
    clauses.push('price <= ?');
    params.push(Number(maxPrice));
  }

  let orderBy = 'featured DESC, id ASC';
  if (sort === 'price_asc') orderBy = 'price ASC';
  else if (sort === 'price_desc') orderBy = 'price DESC';
  else if (sort === 'rating') orderBy = 'rating DESC, reviews_count DESC';
  else if (sort === 'newest') orderBy = 'id DESC';

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = queryAll(`SELECT * FROM products ${where} ORDER BY ${orderBy}`, params);
  res.json({ products: rows.map(formatProduct) });
});

app.get('/api/products/:slugOrId', (req, res) => {
  const param = req.params.slugOrId;
  const product = /^\d+$/.test(param)
    ? queryOne('SELECT * FROM products WHERE id = ?', [Number(param)])
    : queryOne('SELECT * FROM products WHERE slug = ?', [param]);

  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const reviews = queryAll('SELECT * FROM reviews WHERE product_id = ? ORDER BY id DESC', [product.id]);
  const related = queryAll(
    'SELECT * FROM products WHERE category = ? AND id != ? ORDER BY featured DESC, rating DESC LIMIT 4',
    [product.category, product.id]
  );
  res.json({
    product: formatProduct(product),
    reviews,
    related: related.map(formatProduct)
  });
});

app.post('/api/products/:id/reviews', (req, res) => {
  const productId = Number(req.params.id);
  const product = queryOne('SELECT id FROM products WHERE id = ?', [productId]);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const user = getAuthUser(req);
  const { user_name, rating, comment } = req.body || {};
  const finalName = (user_name && String(user_name).trim()) || (user ? user.name : '');
  const finalRating = Math.min(5, Math.max(1, Number(rating) || 5));
  if (!finalName || !comment || String(comment).trim().length < 5) {
    return res.status(400).json({ error: 'Name and a review comment (min 5 chars) are required.' });
  }
  runSql(
    'INSERT INTO reviews (product_id, user_name, rating, comment) VALUES (?, ?, ?, ?)',
    [productId, finalName, finalRating, String(comment).trim()],
    false
  );
  const stats = queryOne('SELECT AVG(rating) AS avgRating, COUNT(*) AS cnt FROM reviews WHERE product_id = ?', [productId]);
  runSql(
    'UPDATE products SET rating = ?, reviews_count = ? WHERE id = ?',
    [Number(Number(stats.avgRating || 4.8).toFixed(1)), Number(stats.cnt || 0), productId],
    true
  );
  res.status(201).json({ message: 'Thank you for your review!' });
});

// --- Cart APIs ---
app.get('/api/cart', requireAuth, (req, res) => {
  const items = queryAll(
    `SELECT c.id, c.product_id, c.quantity, c.color, p.slug, p.name, p.price, p.image, p.stock, p.category
     FROM cart_items c
     JOIN products p ON p.id = c.product_id
     WHERE c.user_id = ?
     ORDER BY c.id DESC`,
    [req.user.id]
  );
  res.json({ items });
});

app.post('/api/cart', requireAuth, (req, res) => {
  const { product_id, quantity = 1, color = 'Obsidian Black' } = req.body || {};
  const prod = queryOne('SELECT id, stock FROM products WHERE id = ?', [Number(product_id)]);
  if (!prod) return res.status(404).json({ error: 'Product not found.' });

  const qty = Math.max(1, Math.min(Number(quantity) || 1, prod.stock || 10));
  const existing = queryOne(
    'SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ? AND color = ?',
    [req.user.id, prod.id, String(color)]
  );
  if (existing) {
    const newQty = Math.min(existing.quantity + qty, prod.stock || 10);
    runSql('UPDATE cart_items SET quantity = ? WHERE id = ?', [newQty, existing.id]);
  } else {
    runSql(
      'INSERT INTO cart_items (user_id, product_id, quantity, color) VALUES (?, ?, ?, ?)',
      [req.user.id, prod.id, qty, String(color)]
    );
  }
  const items = queryAll(
    `SELECT c.id, c.product_id, c.quantity, c.color, p.slug, p.name, p.price, p.image, p.stock, p.category
     FROM cart_items c JOIN products p ON p.id = c.product_id WHERE c.user_id = ? ORDER BY c.id DESC`,
    [req.user.id]
  );
  res.json({ items, message: 'Added to cart.' });
});

app.put('/api/cart/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const qty = Number((req.body || {}).quantity);
  if (qty <= 0) {
    runSql('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [id, req.user.id]);
  } else {
    runSql('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?', [Math.min(qty, 20), id, req.user.id]);
  }
  res.json({ ok: true });
});

app.delete('/api/cart/:id', requireAuth, (req, res) => {
  runSql('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [Number(req.params.id), req.user.id]);
  res.json({ ok: true });
});

app.post('/api/cart/sync', requireAuth, (req, res) => {
  const incoming = Array.isArray((req.body || {}).items) ? req.body.items : [];
  for (const item of incoming) {
    const prod = queryOne('SELECT id, stock FROM products WHERE id = ?', [Number(item.product_id)]);
    if (!prod) continue;
    const color = String(item.color || 'Obsidian Black');
    const qty = Math.max(1, Math.min(Number(item.quantity) || 1, prod.stock || 10));
    const existing = queryOne(
      'SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ? AND color = ?',
      [req.user.id, prod.id, color]
    );
    if (existing) {
      runSql('UPDATE cart_items SET quantity = ? WHERE id = ?', [Math.min(existing.quantity + qty, prod.stock || 10), existing.id], false);
    } else {
      runSql('INSERT INTO cart_items (user_id, product_id, quantity, color) VALUES (?, ?, ?, ?)', [req.user.id, prod.id, qty, color], false);
    }
  }
  const items = queryAll(
    `SELECT c.id, c.product_id, c.quantity, c.color, p.slug, p.name, p.price, p.image, p.stock, p.category
     FROM cart_items c JOIN products p ON p.id = c.product_id WHERE c.user_id = ? ORDER BY c.id DESC`,
    [req.user.id]
  );
  // save once
  runSql('SELECT 1', [], true);
  res.json({ items });
});

// --- Wishlist APIs ---
app.get('/api/wishlist', requireAuth, (req, res) => {
  const items = queryAll(
    'SELECT p.* FROM wishlist w JOIN products p ON p.id = w.product_id WHERE w.user_id = ? ORDER BY w.id DESC',
    [req.user.id]
  );
  res.json({ items: items.map(formatProduct) });
});

app.post('/api/wishlist/toggle', requireAuth, (req, res) => {
  const productId = Number((req.body || {}).product_id);
  const existing = queryOne('SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?', [req.user.id, productId]);
  if (existing) {
    runSql('DELETE FROM wishlist WHERE id = ?', [existing.id]);
    return res.json({ saved: false, message: 'Removed from wishlist.' });
  }
  runSql('INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)', [req.user.id, productId]);
  res.json({ saved: true, message: 'Saved to wishlist.' });
});

// --- Orders & Checkout APIs ---
const PROMO_CODES = {
  AB10: { type: 'percent', value: 10, max: 500, label: '10% Off AB Launch' },
  WELCOME15: { type: 'percent', value: 15, max: 600, label: '15% Off Welcome' },
  STUDENT20: { type: 'percent', value: 20, max: 400, label: '20% Off Student Tech' }
};

app.post('/api/promo/validate', (req, res) => {
  const code = String((req.body || {}).code || '').trim().toUpperCase();
  const promo = PROMO_CODES[code];
  if (!promo) return res.status(404).json({ valid: false, error: 'Invalid promo code. Try AB10 or WELCOME15.' });
  res.json({ valid: true, code, ...promo });
});

app.post('/api/orders', (req, res) => {
  try {
    const user = getAuthUser(req);
    const {
      customer_name,
      customer_email,
      customer_contact,
      shipping_address,
      payment_method = 'card',
      promo_code = '',
      items = []
    } = req.body || {};

    if (!customer_name || !customer_email || !customer_contact || !shipping_address) {
      return res.status(400).json({ error: 'Please complete all shipping & contact details.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    let subtotal = 0;
    const verifiedItems = [];
    for (const item of items) {
      const prod = queryOne('SELECT * FROM products WHERE id = ?', [Number(item.product_id)]);
      if (!prod) continue;
      const qty = Math.max(1, Math.min(Number(item.quantity) || 1, prod.stock > 0 ? prod.stock : 1));
      subtotal += Number(prod.price) * qty;
      verifiedItems.push({
        product_id: prod.id,
        name: prod.name,
        slug: prod.slug,
        price: Number(prod.price),
        quantity: qty,
        color: String(item.color || 'Obsidian Black'),
        image: prod.image
      });
    }
    if (verifiedItems.length === 0) {
      return res.status(400).json({ error: 'No valid products found in your cart.' });
    }

    const codeUpper = String(promo_code || '').trim().toUpperCase();
    let discount = 0;
    if (PROMO_CODES[codeUpper]) {
      const p = PROMO_CODES[codeUpper];
      discount = Math.min((subtotal * p.value) / 100, p.max);
    }
    const discounted = Math.max(0, subtotal - discount);
    const shipping = discounted >= 999 ? 0 : 29;
    const tax = Number((discounted * 0.08).toFixed(2));
    const total = Number((discounted + shipping + tax).toFixed(2));
    const orderNumber = `AB-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

    runSql(
      `INSERT INTO orders (
        order_number, user_id, customer_name, customer_email, customer_contact,
        shipping_address, payment_method, promo_code, subtotal, discount, shipping, tax, total, status, items_json
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        orderNumber,
        user ? user.id : null,
        String(customer_name).trim(),
        String(customer_email).trim().toLowerCase(),
        String(customer_contact).trim(),
        String(shipping_address).trim(),
        String(payment_method),
        PROMO_CODES[codeUpper] ? codeUpper : '',
        Number(subtotal.toFixed(2)),
        Number(discount.toFixed(2)),
        shipping,
        tax,
        total,
        'Processing',
        JSON.stringify(verifiedItems)
      ],
      false
    );

    // Decrement stock
    for (const vi of verifiedItems) {
      runSql('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?', [vi.quantity, vi.product_id], false);
    }

    // Clear SQLite cart if logged in
    if (user) {
      runSql('DELETE FROM cart_items WHERE user_id = ?', [user.id], false);
    }
    runSql('SELECT 1', [], true);

    res.status(201).json({
      order: {
        order_number: orderNumber,
        customer_name,
        customer_email,
        customer_contact,
        shipping_address,
        payment_method,
        promo_code: PROMO_CODES[codeUpper] ? codeUpper : '',
        subtotal: Number(subtotal.toFixed(2)),
        discount: Number(discount.toFixed(2)),
        shipping,
        tax,
        total,
        status: 'Processing',
        items: verifiedItems,
        created_at: new Date().toISOString()
      },
      message: 'Order placed successfully!'
    });
  } catch (err) {
    console.error('Order error:', err);
    res.status(500).json({ error: 'Could not process order.' });
  }
});

app.get('/api/orders/my', requireAuth, (req, res) => {
  const rows = queryAll(
    'SELECT * FROM orders WHERE user_id = ? OR customer_email = ? ORDER BY id DESC',
    [req.user.id, req.user.email]
  );
  res.json({
    orders: rows.map((o) => ({ ...o, items: safeJsonParse(o.items_json, []) }))
  });
});

app.get('/api/orders/track/:orderNumber', (req, res) => {
  const num = String(req.params.orderNumber || '').trim().toUpperCase();
  const order = queryOne('SELECT order_number, status, total, created_at, items_json, payment_method FROM orders WHERE UPPER(order_number) = ?', [num]);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  res.json({
    order: { ...order, items: safeJsonParse(order.items_json, []) }
  });
});

// --- Blogs APIs ---
app.get('/api/blogs', (req, res) => {
  const { category, search, featured } = req.query;
  const clauses = [];
  const params = [];
  if (category && category !== 'All') {
    clauses.push('LOWER(category) = LOWER(?)');
    params.push(String(category));
  }
  if (featured === 'true' || featured === '1') {
    clauses.push('featured = 1');
  }
  if (search) {
    clauses.push('(LOWER(title) LIKE ? OR LOWER(excerpt) LIKE ? OR LOWER(category) LIKE ? OR LOWER(seo_keywords) LIKE ?)');
    const like = `%${String(search).toLowerCase()}%`;
    params.push(like, like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const blogs = queryAll(`SELECT * FROM blogs ${where} ORDER BY published_at DESC, id DESC`, params);
  res.json({ blogs });
});

app.get('/api/blogs/:slug', (req, res) => {
  const blog = queryOne('SELECT * FROM blogs WHERE slug = ?', [req.params.slug]);
  if (!blog) return res.status(404).json({ error: 'Article not found.' });
  res.json({ blog });
});

// --- Messages (Contact, Newsletter, GDPR Requests) ---
app.post('/api/messages', (req, res) => {
  const { name = 'Subscriber', email, subject = '', message = '', type = 'contact' } = req.body || {};
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  const allowedTypes = ['contact', 'newsletter', 'gdpr_export', 'gdpr_delete', 'gdpr_rectify'];
  const cleanType = allowedTypes.includes(type) ? type : 'contact';
  const msgBody = message || (cleanType === 'newsletter' ? 'Subscribed to AB Laptops newsletter.' : 'Request submitted.');
  runSql(
    'INSERT INTO messages (name, email, subject, message, type, status) VALUES (?, ?, ?, ?, ?, ?)',
    [String(name).trim(), String(email).trim().toLowerCase(), String(subject).trim(), String(msgBody).trim(), cleanType, 'Open']
  );
  res.status(201).json({ message: 'Received! Our team will follow up shortly.' });
});

app.post('/api/cookies/consent', (req, res) => {
  const { session_id, essential = true, analytics = false, marketing = false, preferences = false } = req.body || {};
  const sid = String(session_id || crypto.randomBytes(8).toString('hex')).slice(0, 64);
  runSql(
    'INSERT INTO cookie_consents (session_id, essential, analytics, marketing, preferences) VALUES (?, ?, ?, ?, ?)',
    [sid, essential ? 1 : 0, analytics ? 1 : 0, marketing ? 1 : 0, preferences ? 1 : 0]
  );
  res.json({ ok: true, session_id: sid });
});

// --- Admin APIs ---
app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const totalRevenue = queryOne('SELECT COALESCE(SUM(total), 0) AS rev FROM orders').rev;
  const orderCount = queryOne('SELECT COUNT(*) AS cnt FROM orders').cnt;
  const productCount = queryOne('SELECT COUNT(*) AS cnt FROM products').cnt;
  const userCount = queryOne('SELECT COUNT(*) AS cnt FROM users WHERE role = ?', ['user']).cnt;
  const blogCount = queryOne('SELECT COUNT(*) AS cnt FROM blogs').cnt;
  const messageCount = queryOne('SELECT COUNT(*) AS cnt FROM messages WHERE status = ?', ['Open']).cnt;
  const consentCount = queryOne('SELECT COUNT(*) AS cnt FROM cookie_consents').cnt;
  const lowStock = queryAll('SELECT id, name, stock, category FROM products WHERE stock <= 12 ORDER BY stock ASC');
  const recentOrders = queryAll('SELECT * FROM orders ORDER BY id DESC LIMIT 6')
    .map((o) => ({ ...o, items: safeJsonParse(o.items_json, []) }));
  const categories = queryAll('SELECT category, COUNT(*) AS count, SUM(stock) AS stock FROM products GROUP BY category');

  res.json({
    stats: {
      totalRevenue: Number(Number(totalRevenue).toFixed(2)),
      orderCount,
      productCount,
      userCount,
      blogCount,
      openMessages: messageCount,
      cookieConsents: consentCount
    },
    lowStock,
    recentOrders,
    categories
  });
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.category || b.price === undefined) {
    return res.status(400).json({ error: 'Name, category, and price are required.' });
  }
  const slug = slugify(b.slug || b.name);
  const existing = queryOne('SELECT id FROM products WHERE slug = ?', [slug]);
  const finalSlug = existing ? `${slug}-${Date.now().toString().slice(-4)}` : slug;
  const image = b.image || '/images/laptop-ultrabook.jpg';
  const result = runSql(
    `INSERT INTO products (
      slug, name, tagline, category, price, original_price, stock, badge, featured,
      image, gallery, cpu, gpu, ram, storage, display, battery, weight, os, ports,
      colors, description, seo_title, seo_desc, seo_keywords
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      finalSlug, String(b.name).trim(), String(b.tagline || '').trim(), String(b.category),
      Number(b.price), Number(b.original_price || 0), Number(b.stock ?? 10),
      String(b.badge || ''), b.featured ? 1 : 0, image, JSON.stringify([image]),
      String(b.cpu || ''), String(b.gpu || ''), String(b.ram || ''), String(b.storage || ''),
      String(b.display || ''), String(b.battery || ''), String(b.weight || ''),
      String(b.os || 'Windows 11 Pro'), String(b.ports || ''),
      JSON.stringify(Array.isArray(b.colors) ? b.colors : ['Obsidian Black', 'Titanium Silver']),
      String(b.description || ''),
      String(b.seo_title || `${b.name} | AB Laptops`),
      String(b.seo_desc || b.tagline || ''),
      String(b.seo_keywords || `AB Laptops, ${b.name}, ${b.category} laptop`)
    ]
  );
  const created = queryOne('SELECT * FROM products WHERE id = ?', [result.lastInsertRowid]);
  res.status(201).json({ product: formatProduct(created), message: 'Product created.' });
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = queryOne('SELECT * FROM products WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });
  const b = req.body || {};
  runSql(
    `UPDATE products SET
      name = ?, tagline = ?, category = ?, price = ?, original_price = ?, stock = ?,
      badge = ?, featured = ?, image = ?, cpu = ?, gpu = ?, ram = ?, storage = ?,
      display = ?, battery = ?, weight = ?, description = ?, seo_title = ?, seo_desc = ?, seo_keywords = ?
     WHERE id = ?`,
    [
      b.name ?? existing.name,
      b.tagline ?? existing.tagline,
      b.category ?? existing.category,
      b.price !== undefined ? Number(b.price) : existing.price,
      b.original_price !== undefined ? Number(b.original_price) : existing.original_price,
      b.stock !== undefined ? Number(b.stock) : existing.stock,
      b.badge ?? existing.badge,
      b.featured !== undefined ? (b.featured ? 1 : 0) : existing.featured,
      b.image ?? existing.image,
      b.cpu ?? existing.cpu,
      b.gpu ?? existing.gpu,
      b.ram ?? existing.ram,
      b.storage ?? existing.storage,
      b.display ?? existing.display,
      b.battery ?? existing.battery,
      b.weight ?? existing.weight,
      b.description ?? existing.description,
      b.seo_title ?? existing.seo_title,
      b.seo_desc ?? existing.seo_desc,
      b.seo_keywords ?? existing.seo_keywords,
      id
    ]
  );
  const updated = queryOne('SELECT * FROM products WHERE id = ?', [id]);
  res.json({ product: formatProduct(updated), message: 'Product updated.' });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  runSql('DELETE FROM products WHERE id = ?', [Number(req.params.id)]);
  res.json({ ok: true, message: 'Product deleted.' });
});

app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const rows = queryAll('SELECT * FROM orders ORDER BY id DESC');
  res.json({ orders: rows.map((o) => ({ ...o, items: safeJsonParse(o.items_json, []) })) });
});

app.put('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const status = String((req.body || {}).status || '');
  const allowed = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  runSql('UPDATE orders SET status = ? WHERE id = ?', [status, Number(req.params.id)]);
  res.json({ ok: true, message: `Order status updated to ${status}.` });
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const users = queryAll('SELECT id, name, email, contact, address, role, created_at FROM users ORDER BY id DESC');
  res.json({ users });
});

app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const u = queryOne('SELECT role FROM users WHERE id = ?', [id]);
  if (!u) return res.status(404).json({ error: 'User not found.' });
  if (u.role === 'admin') return res.status(400).json({ error: 'Cannot delete admin user.' });
  runSql('DELETE FROM users WHERE id = ?', [id]);
  res.json({ ok: true, message: 'User removed.' });
});

app.post('/api/admin/blogs', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.category || !b.excerpt) {
    return res.status(400).json({ error: 'Title, category, and excerpt are required.' });
  }
  const slug = slugify(b.slug || b.title);
  const today = new Date().toISOString().slice(0, 10);
  runSql(
    `INSERT INTO blogs (
      slug, title, category, excerpt, content, cover_image, author, author_role,
      read_time, seo_title, seo_desc, seo_keywords, published_at, featured
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      slug, String(b.title).trim(), String(b.category), String(b.excerpt).trim(),
      String(b.content || b.excerpt), String(b.cover_image || '/images/blog-coding.svg'),
      String(b.author || 'AB Editorial Team'), String(b.author_role || 'Hardware Research'),
      String(b.read_time || '6 min read'),
      String(b.seo_title || `${b.title} | AB Laptops`),
      String(b.seo_desc || b.excerpt),
      String(b.seo_keywords || `AB Laptops, ${b.category}, laptop guide`),
      today, b.featured ? 1 : 0
    ]
  );
  res.status(201).json({ message: 'Blog article published.' });
});

app.delete('/api/admin/blogs/:id', requireAdmin, (req, res) => {
  runSql('DELETE FROM blogs WHERE id = ?', [Number(req.params.id)]);
  res.json({ ok: true, message: 'Blog deleted.' });
});

app.get('/api/admin/messages', requireAdmin, (req, res) => {
  const messages = queryAll('SELECT * FROM messages ORDER BY id DESC');
  res.json({ messages });
});

app.put('/api/admin/messages/:id/status', requireAdmin, (req, res) => {
  const status = String((req.body || {}).status || 'Resolved');
  runSql('UPDATE messages SET status = ? WHERE id = ?', [status, Number(req.params.id)]);
  res.json({ ok: true });
});

// --- Clean URL rewrites for local Express server (mirrors vercel.json) ---
const cleanRoutes = {
  '/shop': 'shop.html',
  '/product': 'product.html',
  '/blog': 'blog.html',
  '/about': 'about.html',
  '/contact': 'contact.html',
  '/checkout': 'checkout.html',
  '/cart': 'checkout.html',
  '/account': 'account.html',
  '/login': 'account.html',
  '/register': 'account.html',
  '/admin': 'admin.html',
  '/terms': 'terms.html',
  '/privacy': 'privacy.html',
  '/cookies': 'cookies.html',
  '/gdpr': 'gdpr.html'
};

Object.entries(cleanRoutes).forEach(([route, file]) => {
  app.get(route, (req, res) => res.sendFile(path.join(PUBLIC_DIR, file)));
});

app.get('/blog/:slug', (req, res, next) => {
  const slug = req.params.slug.replace(/\.html$/, '');
  res.sendFile(path.join(PUBLIC_DIR, 'blog', `${slug}.html`), (err) => {
    if (err) next();
  });
});

// Serve static assets
app.use(express.static(PUBLIC_DIR, {
  extensions: ['html']
}));

// Fallback 404
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found.' });
  }
  res.status(404).sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

module.exports = app;
