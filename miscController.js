const db = require('../db');
const { asyncHandler } = require('../utils/helpers');

exports.submitContact = asyncHandler(async (req, res) => {
  const { name, email, subject, message } = req.body;
  if (!name || !email || !subject || !message) {
    return res.status(400).json({ error: 'All contact fields are required.' });
  }
  await db.run(
    'INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)',
    [String(name).trim(), String(email).trim(), String(subject).trim(), String(message).trim()]
  );
  return res.status(201).json({ message: 'Thank you for reaching out! Our AB support specialist will reply within 24 hours.' });
});

exports.subscribeNewsletter = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  const existing = await db.get('SELECT id FROM newsletter_subscribers WHERE email = ?', [cleanEmail]);
  if (existing) {
    return res.json({ message: 'You are already subscribed to AB insider drops & deals!' });
  }
  await db.run('INSERT INTO newsletter_subscribers (email) VALUES (?)', [cleanEmail]);
  return res.status(201).json({ message: 'Welcome to AB Insider! Check your inbox for exclusive launch deals.' });
});
