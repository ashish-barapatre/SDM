const bcrypt = require('bcryptjs');
const db = require('../db');
const { signToken } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, phone = '' } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  const existing = await db.get('SELECT id FROM users WHERE email = ?', [cleanEmail]);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = await bcrypt.hash(String(password), 10);
  const result = await db.run(
    'INSERT INTO users (name, email, password_hash, phone) VALUES (?, ?, ?, ?)',
    [String(name).trim(), cleanEmail, passwordHash, String(phone).trim()]
  );

  const user = await db.get('SELECT id, name, email, phone, created_at FROM users WHERE id = ?', [result.lastInsertId]);
  const token = signToken({ id: user.id, email: user.email, name: user.name, type: 'user' });
  res.cookie('ab_user_token', token, COOKIE_OPTS);

  return res.status(201).json({ token, user });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  const user = await db.get('SELECT * FROM users WHERE email = ?', [cleanEmail]);
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const valid = await bcrypt.compare(String(password), user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    created_at: user.created_at,
  };
  const token = signToken({ id: user.id, email: user.email, name: user.name, type: 'user' });
  res.cookie('ab_user_token', token, COOKIE_OPTS);

  return res.json({ token, user: safeUser });
});

exports.logout = asyncHandler(async (req, res) => {
  res.clearCookie('ab_user_token');
  return res.json({ message: 'Logged out successfully.' });
});

exports.getProfile = asyncHandler(async (req, res) => {
  const user = await db.get('SELECT id, name, email, phone, created_at FROM users WHERE id = ?', [req.user.id]);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }
  const addresses = await db.all('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', [req.user.id]);
  return res.json({ user, addresses });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, phone = '' } = req.body;
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters.' });
  }
  await db.run(
    'UPDATE users SET name = ?, phone = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [String(name).trim(), String(phone).trim(), req.user.id]
  );
  const user = await db.get('SELECT id, name, email, phone, created_at FROM users WHERE id = ?', [req.user.id]);
  return res.json({ user, message: 'Profile updated successfully.' });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required.' });
  }
  if (String(newPassword).length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  const valid = await bcrypt.compare(String(currentPassword), user.password_hash);
  if (!valid) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }

  const newHash = await bcrypt.hash(String(newPassword), 10);
  await db.run('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newHash, req.user.id]);
  return res.json({ message: 'Password updated successfully.' });
});

exports.addAddress = asyncHandler(async (req, res) => {
  const { label = 'Home', full_name, phone, address_line, city, state, postal_code, is_default = false } = req.body;
  if (!full_name || !phone || !address_line || !city || !state || !postal_code) {
    return res.status(400).json({ error: 'All address fields are required.' });
  }

  if (is_default) {
    await db.run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
  }

  const resInsert = await db.run(
    'INSERT INTO addresses (user_id, label, full_name, phone, address_line, city, state, postal_code, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [req.user.id, label, full_name, phone, address_line, city, state, postal_code, is_default ? 1 : 0]
  );
  const address = await db.get('SELECT * FROM addresses WHERE id = ?', [resInsert.lastInsertId]);
  return res.status(201).json({ address });
});

exports.deleteAddress = asyncHandler(async (req, res) => {
  await db.run('DELETE FROM addresses WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  return res.json({ message: 'Address removed.' });
});

exports.setDefaultAddress = asyncHandler(async (req, res) => {
  await db.run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
  await db.run('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  return res.json({ message: 'Default address updated.' });
});
