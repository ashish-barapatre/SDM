const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const initSqlJs = require('sql.js');

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const LOCAL_DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = IS_VERCEL
  ? path.join('/tmp', 'ab_laptops.db')
  : path.join(LOCAL_DATA_DIR, 'ab_laptops.db');

let db = null;
let SQL = null;

function sha1(password) {
  return crypto.createHash('sha1').update(String(password)).digest('hex');
}

function saveDb() {
  if (!db) return;
  try {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (err) {
    console.warn('Warning: could not persist SQLite db:', err.message);
  }
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function runSql(sql, params = [], persist = true) {
  db.run(sql, params);
  const lastIdRow = queryOne('SELECT last_insert_rowid() AS id');
  const changesRow = queryOne('SELECT changes() AS changes');
  if (persist) saveDb();
  return {
    lastInsertRowid: lastIdRow ? Number(lastIdRow.id) : 0,
    changes: changesRow ? Number(changesRow.changes) : 0
  };
}

function createSchema() {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      contact TEXT DEFAULT '',
      address TEXT DEFAULT '',
      password TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      tagline TEXT DEFAULT '',
      category TEXT NOT NULL,
      price REAL NOT NULL,
      original_price REAL DEFAULT 0,
      stock INTEGER DEFAULT 15,
      rating REAL DEFAULT 4.8,
      reviews_count INTEGER DEFAULT 0,
      badge TEXT DEFAULT '',
      featured INTEGER DEFAULT 0,
      image TEXT NOT NULL,
      gallery TEXT DEFAULT '[]',
      cpu TEXT DEFAULT '',
      gpu TEXT DEFAULT '',
      ram TEXT DEFAULT '',
      storage TEXT DEFAULT '',
      display TEXT DEFAULT '',
      battery TEXT DEFAULT '',
      weight TEXT DEFAULT '',
      os TEXT DEFAULT 'Windows 11 Pro',
      ports TEXT DEFAULT '',
      colors TEXT DEFAULT '["Obsidian Black","Titanium Silver"]',
      description TEXT DEFAULT '',
      seo_title TEXT DEFAULT '',
      seo_desc TEXT DEFAULT '',
      seo_keywords TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER DEFAULT 1,
      color TEXT DEFAULT 'Obsidian Black',
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id, color)
    );

    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_contact TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      payment_method TEXT DEFAULT 'card',
      promo_code TEXT DEFAULT '',
      subtotal REAL NOT NULL,
      discount REAL DEFAULT 0,
      shipping REAL DEFAULT 0,
      tax REAL DEFAULT 0,
      total REAL NOT NULL,
      status TEXT DEFAULT 'Processing',
      items_json TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS blogs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      content TEXT NOT NULL,
      cover_image TEXT NOT NULL,
      author TEXT DEFAULT 'AB Engineering Editorial',
      author_role TEXT DEFAULT 'Hardware Research Team',
      read_time TEXT DEFAULT '7 min read',
      seo_title TEXT DEFAULT '',
      seo_desc TEXT DEFAULT '',
      seo_keywords TEXT DEFAULT '',
      published_at TEXT DEFAULT (datetime('now')),
      featured INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT DEFAULT '',
      message TEXT NOT NULL,
      type TEXT DEFAULT 'contact',
      status TEXT DEFAULT 'Open',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cookie_consents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      essential INTEGER DEFAULT 1,
      analytics INTEGER DEFAULT 0,
      marketing INTEGER DEFAULT 0,
      preferences INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);
}

function seedData() {
  // Always ensure default Admin exists (admin@gmail.com / admin@123 hashed with SHA1)
  const existingAdmin = queryOne('SELECT id FROM users WHERE email = ?', ['admin@gmail.com']);
  if (!existingAdmin) {
    runSql(
      'INSERT INTO users (name, email, contact, address, password, role) VALUES (?, ?, ?, ?, ?, ?)',
      [
        'AB Administrator',
        'admin@gmail.com',
        '+1-800-555-0199',
        'AB HQ, 100 Precision Drive, San Jose, CA',
        sha1('admin@123'),
        'admin'
      ],
      false
    );
  }

  // Ensure demo customer exists
  const existingDemo = queryOne('SELECT id FROM users WHERE email = ?', ['alex.morgan@example.com']);
  if (!existingDemo) {
    runSql(
      'INSERT INTO users (name, email, contact, address, password, role) VALUES (?, ?, ?, ?, ?, ?)',
      [
        'Alex Morgan',
        'alex.morgan@example.com',
        '+1-415-555-0142',
        '742 Market Street, Suite 400, San Francisco, CA 94103',
        sha1('user@123'),
        'user'
      ],
      false
    );
  }

  // Seed products if empty
  const productCount = queryOne('SELECT COUNT(*) AS count FROM products');
  if (productCount.count === 0) {
    const products = [
      {
        slug: 'ab-apex-16-pro-oled',
        name: 'AB Apex 16 Pro OLED',
        tagline: 'Our flagship AI-powered CNC aluminum masterpiece.',
        category: 'Creator',
        price: 2199,
        original_price: 2499,
        stock: 18,
        rating: 4.9,
        reviews_count: 142,
        badge: 'Flagship',
        featured: 1,
        image: '/images/hero-laptop.jpg',
        gallery: JSON.stringify(['/images/hero-laptop.jpg', '/images/laptop-creator.jpg', '/images/blog-display.svg']),
        cpu: 'Intel Core Ultra 9 288V (48 TOPS NPU)',
        gpu: 'NVIDIA GeForce RTX 5070 8GB GDDR7',
        ram: '32GB LPDDR5X 8533MHz',
        storage: '2TB PCIe Gen 5 NVMe SSD',
        display: '16" 3.2K Tandem OLED 120Hz, 100% DCI-P3, 1000 nits HDR',
        battery: '99.9Wh (Up to 18 Hours)',
        weight: '1.78 kg',
        os: 'Windows 11 Pro',
        ports: '2x Thunderbolt 5, HDMI 2.1, SD Express 8.0, 3.5mm Audio',
        colors: JSON.stringify(['Obsidian Black', 'Titanium Silver', 'Midnight Slate']),
        description: 'Engineered from aerospace-grade CNC anodized aluminum, the AB Apex 16 Pro OLED delivers uncompromised studio rendering, neural AI acceleration, and a color-calibrated Tandem OLED canvas built for architects, filmmakers, and ambitious developers.',
        seo_title: 'AB Apex 16 Pro OLED — Flagship Creator Laptop | AB Laptops',
        seo_desc: 'Buy AB Apex 16 Pro OLED featuring Core Ultra 9, RTX 5070, 32GB LPDDR5X, 2TB Gen5 SSD and 16-inch 3.2K 120Hz OLED display. Free express shipping & 2-year warranty.',
        seo_keywords: 'AB Apex 16 Pro OLED, creator laptop 2026, OLED laptop, RTX 5070 laptop, flagship laptop, buy laptop online'
      },
      {
        slug: 'ab-air-14-titanium',
        name: 'AB Air 14 Titanium',
        tagline: '1.08 kg of pure all-day ultrabook velocity.',
        category: 'Ultrabook',
        price: 1299,
        original_price: 1499,
        stock: 34,
        rating: 4.9,
        reviews_count: 218,
        badge: 'Best Seller',
        featured: 1,
        image: '/images/laptop-ultrabook.jpg',
        gallery: JSON.stringify(['/images/laptop-ultrabook.jpg', '/images/hero-laptop.jpg', '/images/laptop-business.jpg']),
        cpu: 'AMD Ryzen AI 9 365 (50 TOPS NPU)',
        gpu: 'AMD Radeon 880M Integrated',
        ram: '24GB LPDDR5X 7500MHz',
        storage: '1TB PCIe Gen 4 NVMe SSD',
        display: '14" 2.8K OLED Anti-Glare 120Hz, 600 nits',
        battery: '75Wh (Up to 22 Hours)',
        weight: '1.08 kg',
        os: 'Windows 11 Home / Pro Ready',
        ports: '2x USB4, USB-A 3.2, HDMI 2.1, Audio Jack',
        colors: JSON.stringify(['Titanium Silver', 'Obsidian Black']),
        description: 'At just 11.9mm thin, the AB Air 14 Titanium disappears into your backpack while powering full-stack IDEs, 4K video calls, and 22-hour marathon travel days completely whisper-quiet.',
        seo_title: 'AB Air 14 Titanium — Ultra-Light 1.08kg Ultrabook | AB Laptops',
        seo_desc: 'Discover AB Air 14 Titanium: 1.08kg featherlight ultrabook with Ryzen AI 9, 24GB RAM, 14-inch 2.8K OLED screen, and 22-hour battery life.',
        seo_keywords: 'AB Air 14 Titanium, lightweight ultrabook, best ultrabook 2026, long battery life laptop, Ryzen AI laptop'
      },
      {
        slug: 'ab-titan-18-rtx',
        name: 'AB Titan 18 RTX',
        tagline: 'Desktop-class esports dominance in a stealth chassis.',
        category: 'Gaming',
        price: 2699,
        original_price: 2999,
        stock: 11,
        rating: 4.8,
        reviews_count: 96,
        badge: 'Pro Gaming',
        featured: 1,
        image: '/images/laptop-gaming.jpg',
        gallery: JSON.stringify(['/images/laptop-gaming.jpg', '/images/hero-laptop.jpg', '/images/blog-display.svg']),
        cpu: 'Intel Core Ultra 9 285HX (24-Core)',
        gpu: 'NVIDIA GeForce RTX 5080 16GB GDDR7 (175W TGP)',
        ram: '64GB DDR5 6400MHz',
        storage: '4TB RAID 0 PCIe Gen 5 SSD',
        display: '18" Mini-LED QHD+ 240Hz, 0.2ms, 1200 nits G-Sync',
        battery: '99.9Wh Rapid Charge (50% in 22 min)',
        weight: '2.92 kg',
        os: 'Windows 11 Pro',
        ports: '2x Thunderbolt 5, 3x USB-A, HDMI 2.1, 2.5GbE Ethernet',
        colors: JSON.stringify(['Gunmetal Black', 'Stealth Graphite']),
        description: 'Vapor-chamber liquid-metal cooling keeps the 175W RTX 5080 soaring silently while the 240Hz Mini-LED display delivers tear-free ray-traced perfection for competitive esports and Unreal Engine 5 development.',
        seo_title: 'AB Titan 18 RTX — 240Hz Mini-LED Gaming Laptop | AB Laptops',
        seo_desc: 'Dominate with AB Titan 18 RTX: RTX 5080 16GB, Core Ultra 9 HX, 64GB DDR5, 4TB SSD and 18-inch 240Hz Mini-LED display with vapor chamber cooling.',
        seo_keywords: 'AB Titan 18 RTX, RTX 5080 gaming laptop, best gaming laptop 2026, 240Hz Mini-LED laptop, esports laptop'
      },
      {
        slug: 'ab-studio-16-creator',
        name: 'AB Studio 16 Creator',
        tagline: 'Calibrated Delta E < 1 OLED precision for pros.',
        category: 'Creator',
        price: 1899,
        original_price: 2099,
        stock: 22,
        rating: 4.9,
        reviews_count: 84,
        badge: 'Editor Choice',
        featured: 1,
        image: '/images/laptop-creator.jpg',
        gallery: JSON.stringify(['/images/laptop-creator.jpg', '/images/blog-display.svg', '/images/hero-laptop.jpg']),
        cpu: 'AMD Ryzen AI 9 HX 375',
        gpu: 'NVIDIA GeForce RTX 5060 8GB Studio Driver',
        ram: '32GB LPDDR5X',
        storage: '2TB PCIe Gen 4 NVMe SSD',
        display: '16" 4K OLED 60Hz/120Hz VRR, Pantone Validated',
        battery: '90Wh (Up to 15 Hours)',
        weight: '1.86 kg',
        os: 'Windows 11 Pro',
        ports: '2x USB4, Full-Size SD UHS-II, HDMI 2.1, USB-A',
        colors: JSON.stringify(['Space Gray', 'Obsidian Black']),
        description: 'Factory-calibrated with individual color accuracy reports, the AB Studio 16 Creator crushes 8K DaVinci Resolve timelines, Blender cycles renders, and massive Figma design systems without throttling.',
        seo_title: 'AB Studio 16 Creator — Pantone 4K OLED Laptop | AB Laptops',
        seo_desc: 'Engineered for video editors and 3D artists: AB Studio 16 Creator offers 4K Pantone OLED, Ryzen AI 9 HX, RTX 5060 Studio, and 32GB RAM.',
        seo_keywords: 'AB Studio 16 Creator, laptop for video editing, 4K OLED laptop, creator workstation laptop, graphic design laptop'
      },
      {
        slug: 'ab-executive-14-carbon',
        name: 'AB Executive 14 Carbon',
        tagline: 'MIL-STD-810H durability with enterprise security.',
        category: 'Business',
        price: 1549,
        original_price: 1749,
        stock: 29,
        rating: 4.8,
        reviews_count: 112,
        badge: 'Enterprise',
        featured: 1,
        image: '/images/laptop-business.jpg',
        gallery: JSON.stringify(['/images/laptop-business.jpg', '/images/laptop-ultrabook.jpg']),
        cpu: 'Intel Core Ultra 7 268V vPro',
        gpu: 'Intel Arc Graphics 140V',
        ram: '32GB LPDDR5X',
        storage: '1TB Self-Encrypting NVMe SSD',
        display: '14" 2.2K IPS Low-Power Privacy Screen, 16:10',
        battery: '72Wh (Up to 21 Hours)',
        weight: '1.14 kg',
        os: 'Windows 11 Pro',
        ports: '2x Thunderbolt 4, 2x USB-A, HDMI 2.1, SmartCard, Nano-SIM 5G',
        colors: JSON.stringify(['Carbon Black']),
        description: 'Built from woven carbon-fiber composite with optional 5G connectivity, hardware webcam shutter, TPM 2.0, and IR facial recognition—tailored for global executives and IT fleets.',
        seo_title: 'AB Executive 14 Carbon — Business vPro Laptop | AB Laptops',
        seo_desc: 'Ultra-durable carbon-fiber business laptop with Core Ultra 7 vPro, 5G ready, 21-hour battery, privacy display, and enterprise security.',
        seo_keywords: 'AB Executive 14 Carbon, best business laptop 2026, enterprise ultrabook, vPro laptop, carbon fiber laptop'
      },
      {
        slug: 'ab-phantom-15-gaming',
        name: 'AB Phantom 15 Gaming',
        tagline: 'Sleek 17mm thin stealth power at 165Hz.',
        category: 'Gaming',
        price: 1599,
        original_price: 1799,
        stock: 24,
        rating: 4.7,
        reviews_count: 167,
        badge: 'Hot Deal',
        featured: 1,
        image: '/images/laptop-gaming.jpg',
        gallery: JSON.stringify(['/images/laptop-gaming.jpg', '/images/hero-laptop.jpg']),
        cpu: 'AMD Ryzen 9 8945HS',
        gpu: 'NVIDIA GeForce RTX 5060 8GB GDDR7',
        ram: '32GB DDR5 5600MHz',
        storage: '1TB PCIe Gen 4 SSD',
        display: '15.6" QHD 165Hz OLED, 100% DCI-P3',
        battery: '82Wh',
        weight: '1.98 kg',
        os: 'Windows 11 Home',
        ports: 'USB4, 2x USB-A, HDMI 2.1, RJ45, Audio',
        colors: JSON.stringify(['Obsidian Black', 'Lunar Gray']),
        description: 'No bulky plastic—just a machined black chassis packing smooth 1440p AAA gaming performance, ultra-responsive 0.2ms OLED pixels, and dual-slot upgradeable RAM and SSD.',
        seo_title: 'AB Phantom 15 Gaming — Thin OLED RTX Laptop | AB Laptops',
        seo_desc: 'Thin 17mm stealth gaming laptop with RTX 5060, Ryzen 9, 32GB DDR5 and 165Hz QHD OLED screen. Shop AB Phantom 15 today.',
        seo_keywords: 'AB Phantom 15, thin gaming laptop, OLED gaming laptop, mid-range RTX laptop, student gaming laptop'
      },
      {
        slug: 'ab-pulse-14-student',
        name: 'AB Pulse 14 Essential',
        tagline: 'Smart, fast, and accessible for coders & students.',
        category: 'Ultrabook',
        price: 799,
        original_price: 949,
        stock: 48,
        rating: 4.8,
        reviews_count: 304,
        badge: 'Value Pick',
        featured: 0,
        image: '/images/laptop-ultrabook.jpg',
        gallery: JSON.stringify(['/images/laptop-ultrabook.jpg', '/images/blog-coding.svg']),
        cpu: 'AMD Ryzen 7 8840U',
        gpu: 'AMD Radeon 780M',
        ram: '16GB LPDDR5X',
        storage: '512GB PCIe Gen 4 SSD',
        display: '14" FHD+ IPS 16:10, 400 nits, Eye-Care',
        battery: '65Wh (Up to 16 Hours)',
        weight: '1.28 kg',
        os: 'Windows 11 Home',
        ports: '2x USB-C 3.2, 2x USB-A, HDMI, MicroSD',
        colors: JSON.stringify(['Titanium Silver', 'Arctic Blue']),
        description: 'Zero compromises on keyboard comfort or screen aspect ratio. Compile code, run Docker containers, take lecture notes, and breeze through exams with 16-hour endurance.',
        seo_title: 'AB Pulse 14 Essential — Best Student & Coding Laptop | AB Laptops',
        seo_desc: 'Affordable high-performance laptop for students & programmers. Ryzen 7, 16GB RAM, 512GB SSD, 16-hour battery, 1.28kg weight.',
        seo_keywords: 'AB Pulse 14, best laptop for students, coding laptop under 1000, budget ultrabook 2026, college laptop'
      },
      {
        slug: 'ab-workstation-17-max',
        name: 'AB Workstation 17 Max',
        tagline: 'Mobile supercomputer for AI, CAD & simulation.',
        category: 'Creator',
        price: 3299,
        original_price: 3699,
        stock: 7,
        rating: 5.0,
        reviews_count: 41,
        badge: 'Limited',
        featured: 0,
        image: '/images/laptop-creator.jpg',
        gallery: JSON.stringify(['/images/laptop-creator.jpg', '/images/laptop-business.jpg']),
        cpu: 'Intel Core Ultra 9 285HX vPro',
        gpu: 'NVIDIA RTX 5000 Ada Generation 16GB',
        ram: '128GB ECC DDR5',
        storage: '4TB PCIe Gen 5 SSD',
        display: '17" 4K Mini-LED HDR1000, 100% Adobe RGB',
        battery: '99.9Wh',
        weight: '2.65 kg',
        os: 'Windows 11 Pro for Workstations',
        ports: '3x Thunderbolt 5, HDMI 2.1, SD Express, 10GbE Dock Ready',
        colors: JSON.stringify(['Space Gray']),
        description: 'ISV-certified for AutoCAD, SolidWorks, Maya, and local LLM fine-tuning with up to 128GB memory and enterprise ECC stability.',
        seo_title: 'AB Workstation 17 Max — 128GB ECC AI Workstation | AB Laptops',
        seo_desc: 'Mobile workstation built for CAD, 3D rendering, and local AI training. RTX 5000 Ada, 128GB ECC DDR5, 4K Mini-LED HDR1000.',
        seo_keywords: 'AB Workstation 17 Max, mobile workstation laptop, CAD laptop, AI training laptop, 128GB RAM laptop'
      },
      {
        slug: 'ab-book-13-air',
        name: 'AB Book 13 Go',
        tagline: '980-gram featherweight travel companion.',
        category: 'Ultrabook',
        price: 999,
        original_price: 1149,
        stock: 30,
        rating: 4.7,
        reviews_count: 131,
        badge: 'Ultra-Light',
        featured: 0,
        image: '/images/laptop-ultrabook.jpg',
        gallery: JSON.stringify(['/images/laptop-ultrabook.jpg']),
        cpu: 'Intel Core Ultra 5 226V',
        gpu: 'Intel Arc Graphics 130V',
        ram: '16GB LPDDR5X',
        storage: '512GB NVMe SSD',
        display: '13.3" 2.5K IPS 16:10, Anti-Reflective',
        battery: '60Wh (Up to 19 Hours)',
        weight: '0.98 kg',
        os: 'Windows 11 Home',
        ports: '2x Thunderbolt 4, USB-A, Audio',
        colors: JSON.stringify(['Titanium Silver', 'Obsidian Black']),
        description: 'Under one kilogram of magnesium-aluminum elegance, engineered for digital nomads, writers, and consultants who live out of carry-ons.',
        seo_title: 'AB Book 13 Go — 980g Featherlight Laptop | AB Laptops',
        seo_desc: 'Ultra-portable 980-gram laptop with Core Ultra 5, 19-hour battery life, 13.3-inch 2.5K display, and Thunderbolt 4.',
        seo_keywords: 'AB Book 13 Go, sub 1kg laptop, travel laptop, compact ultrabook, 13 inch laptop'
      },
      {
        slug: 'ab-pro-dock-kit',
        name: 'AB Studio Desk Kit',
        tagline: 'CNC stand, 140W GaN charger, precision mouse & dock.',
        category: 'Accessories',
        price: 249,
        original_price: 319,
        stock: 60,
        rating: 4.9,
        reviews_count: 189,
        badge: 'Bundle Save',
        featured: 0,
        image: '/images/laptop-accessory.jpg',
        gallery: JSON.stringify(['/images/laptop-accessory.jpg']),
        cpu: 'N/A — Universal USB-C / Thunderbolt 4',
        gpu: 'Dual 4K60Hz Video Output via Hub',
        ram: '10Gbps USB-A/C + SD 4.0 Reader',
        storage: 'M.2 NVMe Enclosure Ready',
        display: 'Supports up to 8K 30Hz / Dual 4K',
        battery: '140W PD 3.1 GaN Fast Charger',
        weight: '1.15 kg total kit',
        os: 'Windows, macOS, Linux Compatible',
        ports: '11-in-1 Thunderbolt/USB-C Hub included',
        colors: JSON.stringify(['Matte Black']),
        description: 'Elevate your entire AB Laptops desk setup in one anodized obsidian bundle: ergonomic aluminum stand, whisper-quiet wireless mouse, braided 11-in-1 hub, and pocketable 140W GaN charger.',
        seo_title: 'AB Studio Desk Kit — Premium Laptop Accessories | AB Laptops',
        seo_desc: 'Complete matte black CNC laptop desk bundle with aluminum stand, 140W GaN charger, wireless mouse, and 11-in-1 USB-C hub.',
        seo_keywords: 'AB Studio Desk Kit, laptop accessories bundle, 140W GaN charger, USB-C docking station, aluminum laptop stand'
      },
      {
        slug: 'ab-velocity-16-esports',
        name: 'AB Velocity 16 Esports',
        tagline: '360Hz raw speed for tournament players.',
        category: 'Gaming',
        price: 1949,
        original_price: 2199,
        stock: 14,
        rating: 4.8,
        reviews_count: 73,
        badge: '360Hz',
        featured: 0,
        image: '/images/laptop-gaming.jpg',
        gallery: JSON.stringify(['/images/laptop-gaming.jpg']),
        cpu: 'Intel Core Ultra 7 255HX',
        gpu: 'NVIDIA GeForce RTX 5070 8GB GDDR7',
        ram: '32GB DDR5 6400MHz',
        storage: '2TB PCIe Gen 4 SSD',
        display: '16" QHD+ 360Hz Fast-IPS, 1ms GTG',
        battery: '90Wh',
        weight: '2.28 kg',
        os: 'Windows 11 Home',
        ports: 'Thunderbolt 4, 3x USB-A, HDMI 2.1, Ethernet',
        colors: JSON.stringify(['Obsidian Black']),
        description: 'Ultra-low input latency, per-key Hall-effect magnetic triggers, and a blazing 360Hz panel calibrated for Valorant, CS2, and Apex Legends champions.',
        seo_title: 'AB Velocity 16 Esports — 360Hz Gaming Laptop | AB Laptops',
        seo_desc: 'Built for tournament victory: 360Hz QHD+ screen, RTX 5070, Core Ultra 7 HX, 32GB DDR5, and Hall-effect keyboard.',
        seo_keywords: 'AB Velocity 16, 360Hz gaming laptop, competitive esports laptop, RTX 5070 laptop'
      },
      {
        slug: 'ab-shield-15-business',
        name: 'AB Shield 15 Business',
        tagline: 'Reliable fleet-ready productivity powerhouse.',
        category: 'Business',
        price: 1129,
        original_price: 1299,
        stock: 37,
        rating: 4.7,
        reviews_count: 91,
        badge: 'Fleet Ready',
        featured: 0,
        image: '/images/laptop-business.jpg',
        gallery: JSON.stringify(['/images/laptop-business.jpg']),
        cpu: 'Intel Core Ultra 5 236V vPro',
        gpu: 'Intel Arc Graphics 130V',
        ram: '16GB LPDDR5X',
        storage: '1TB PCIe Gen 4 SSD',
        display: '15.3" 2K Anti-Glare IPS 16:10, 400 nits',
        battery: '75Wh (Up to 18 Hours)',
        weight: '1.48 kg',
        os: 'Windows 11 Pro',
        ports: '2x Thunderbolt 4, 2x USB-A, HDMI 2.1, RJ45',
        colors: JSON.stringify(['Carbon Black', 'Titanium Silver']),
        description: 'Spill-resistant tactile keyboard, AI noise-canceling quad mics, rapid battery health guard, and 3-year next-business-day support option for growing teams.',
        seo_title: 'AB Shield 15 Business — Enterprise Productivity Laptop | AB Laptops',
        seo_desc: 'Spill-resistant 15.3-inch business laptop with vPro, 18-hour battery, AI conference mics, and Thunderbolt 4.',
        seo_keywords: 'AB Shield 15, business laptop, office laptop 2026, corporate fleet laptop, vPro Windows 11 Pro'
      }
    ];

    const insertProd = `
      INSERT INTO products (
        slug, name, tagline, category, price, original_price, stock, rating, reviews_count,
        badge, featured, image, gallery, cpu, gpu, ram, storage, display, battery, weight,
        os, ports, colors, description, seo_title, seo_desc, seo_keywords
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `;
    for (const p of products) {
      runSql(insertProd, [
        p.slug, p.name, p.tagline, p.category, p.price, p.original_price, p.stock, p.rating,
        p.reviews_count, p.badge, p.featured, p.image, p.gallery, p.cpu, p.gpu, p.ram,
        p.storage, p.display, p.battery, p.weight, p.os, p.ports, p.colors, p.description,
        p.seo_title, p.seo_desc, p.seo_keywords
      ], false);
    }
  }

  // Seed 6 SEO Blogs if empty
  const blogCount = queryOne('SELECT COUNT(*) AS count FROM blogs');
  if (blogCount.count === 0) {
    const blogs = [
      {
        slug: 'how-to-choose-the-best-laptop-2026',
        title: 'How to Choose the Best Laptop in 2026: Complete Buyer’s Guide',
        category: 'Buying Guides',
        excerpt: 'From NPU AI chips and OLED refresh rates to RAM sizing and battery watt-hours—everything you need to pick the ideal laptop without overpaying.',
        content: 'Full editorial guide available at /blog/how-to-choose-the-best-laptop-2026.html',
        cover_image: '/images/hero-laptop.jpg',
        author: 'Rohan Mehta',
        author_role: 'Principal Hardware Architect',
        read_time: '9 min read',
        seo_title: 'How to Choose the Best Laptop in 2026: Complete Buyer’s Guide | AB Laptops',
        seo_desc: 'Learn how to choose the best laptop in 2026. Expert breakdown of CPU, NPU AI TOPS, GPU, RAM, SSD, OLED vs Mini-LED displays, and battery life.',
        seo_keywords: 'how to choose a laptop 2026, best laptop buying guide, laptop specs explained, RAM SSD GPU guide, AB Laptops',
        published_at: '2026-12-10',
        featured: 1
      },
      {
        slug: 'gaming-laptop-vs-workstation-laptop',
        title: 'Gaming Laptop vs. Creator Workstation: Which Powerhouse Do You Need?',
        category: 'Comparisons',
        excerpt: 'Both pack high-wattage silicon, yet GeForce vs. Ada drivers, display calibration, acoustics, and ECC memory make a decisive difference.',
        content: 'Full editorial guide available at /blog/gaming-laptop-vs-workstation-laptop.html',
        cover_image: '/images/laptop-gaming.jpg',
        author: 'Elena Vance',
        author_role: 'Senior Benchmarks Editor',
        read_time: '8 min read',
        seo_title: 'Gaming Laptop vs. Creator Workstation (2026 Comparison) | AB Laptops',
        seo_desc: 'Compare gaming laptops vs mobile creator workstations across GPU drivers, color accuracy, thermals, RAM, and price-to-performance.',
        seo_keywords: 'gaming laptop vs workstation, creator laptop vs gaming laptop, RTX vs Ada laptop, best workstation laptop 2026',
        published_at: '2026-12-06',
        featured: 1
      },
      {
        slug: 'oled-vs-ips-vs-mini-led-laptop-displays',
        title: 'OLED vs. IPS vs. Mini-LED Laptop Displays: The Ultimate Comparison',
        category: 'Display Tech',
        excerpt: 'Deep dive into contrast ratios, HDR brightness, PWM flicker, burn-in protection, battery impact, and color gamut accuracy.',
        content: 'Full editorial guide available at /blog/oled-vs-ips-vs-mini-led-laptop-displays.html',
        cover_image: '/images/blog-display.svg',
        author: 'Vikram Rao',
        author_role: 'Display Optics Specialist',
        read_time: '7 min read',
        seo_title: 'OLED vs. IPS vs. Mini-LED Laptop Displays Compared | AB Laptops',
        seo_desc: 'Which laptop screen is best in 2026? We test OLED, IPS, and Mini-LED across HDR brightness, DCI-P3 color, response time, and battery drain.',
        seo_keywords: 'OLED vs IPS vs Mini-LED laptop, best laptop screen, Tandem OLED laptop, HDR1000 laptop display',
        published_at: '2026-11-28',
        featured: 1
      },
      {
        slug: 'extend-laptop-battery-life-tips',
        title: '12 Proven Ways to Extend Your Laptop Battery Life & Long-Term Health',
        category: 'Tips & Care',
        excerpt: 'Practical firmware charge limits, refresh-rate automation, background process tuning, and thermal habits that double cycle longevity.',
        content: 'Full editorial guide available at /blog/extend-laptop-battery-life-tips.html',
        cover_image: '/images/laptop-ultrabook.jpg',
        author: 'Maya Lin',
        author_role: 'Firmware & Power Engineer',
        read_time: '6 min read',
        seo_title: '12 Proven Ways to Extend Laptop Battery Life & Health | AB Laptops',
        seo_desc: 'Boost daily runtime and protect lithium-ion battery health with 12 engineer-verified laptop power optimization tips.',
        seo_keywords: 'extend laptop battery life, laptop battery health tips, save laptop battery Windows 11, 80 percent charge limit',
        published_at: '2026-11-19',
        featured: 0
      },
      {
        slug: 'best-laptops-for-coding-students-2026',
        title: 'Best Laptops for Programming, Engineering & Students in 2026',
        category: 'Developer Guides',
        excerpt: 'Keyboard travel, Docker & local LLM memory budgets, Linux compatibility, and weight-to-battery sweet spots for CS majors and devs.',
        content: 'Full editorial guide available at /blog/best-laptops-for-coding-students-2026.html',
        cover_image: '/images/blog-coding.svg',
        author: 'Arjun Patel',
        author_role: 'Developer Experience Lead',
        read_time: '8 min read',
        seo_title: 'Best Laptops for Programming, Engineering & Students (2026) | AB Laptops',
        seo_desc: 'Top laptops for coding, CS students, and software engineers in 2026. Compare 16GB vs 32GB RAM, battery endurance, keyboards, and Linux support.',
        seo_keywords: 'best laptop for coding 2026, best laptop for students, programming laptop specs, computer science laptop',
        published_at: '2026-11-12',
        featured: 0
      },
      {
        slug: 'ai-pc-npu-explained-laptops',
        title: 'AI PCs & NPUs Explained: Why Your Next Laptop Needs Neural Compute',
        category: 'Technology',
        excerpt: 'What does 48 TOPS actually do in daily work? Real benchmarks on offline transcription, studio video effects, code copilots, and battery savings.',
        content: 'Full editorial guide available at /blog/ai-pc-npu-explained-laptops.html',
        cover_image: '/images/laptop-creator.jpg',
        author: 'Sophia Chen',
        author_role: 'AI Systems Researcher',
        read_time: '7 min read',
        seo_title: 'AI PCs & NPUs Explained: Do You Need Neural Compute? | AB Laptops',
        seo_desc: 'Plain-English guide to AI PCs, TOPS ratings, and dedicated laptop NPUs. Real-world speed and battery benefits vs CPU/GPU inference.',
        seo_keywords: 'AI PC explained, what is an NPU laptop, Copilot+ PC TOPS, neural processor laptop 2026',
        published_at: '2026-11-02',
        featured: 0
      }
    ];

    const insertBlog = `
      INSERT INTO blogs (
        slug, title, category, excerpt, content, cover_image, author, author_role,
        read_time, seo_title, seo_desc, seo_keywords, published_at, featured
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `;
    for (const b of blogs) {
      runSql(insertBlog, [
        b.slug, b.title, b.category, b.excerpt, b.content, b.cover_image,
        b.author, b.author_role, b.read_time, b.seo_title, b.seo_desc,
        b.seo_keywords, b.published_at, b.featured
      ], false);
    }
  }

  // Seed sample reviews if empty
  const reviewCount = queryOne('SELECT COUNT(*) AS count FROM reviews');
  if (reviewCount.count === 0) {
    const sampleReviews = [
      [1, 'Daniel K.', 5, 'The Tandem OLED panel on the AB Apex 16 Pro is genuinely breathtaking. DaVinci Resolve exports fly without fan scream.'],
      [1, 'Priya S.', 5, 'Build quality rivals the best machined unibody laptops twice the price. Keyboard feels crisp and responsive.'],
      [2, 'Marcus T.', 5, 'AB Air 14 Titanium lasts my entire coast-to-coast flight plus a full workday. Easily the best ultrabook I have owned.'],
      [3, 'Kevin R.', 5, 'Solid 180+ FPS in competitive titles at 1440p and the stealth chassis looks right at home in an office meeting.'],
      [4, 'Nadia B.', 5, 'Color accuracy right out of the box was Delta E 0.7 on my calibrator. Zero regrets buying the AB Studio 16.'],
      [5, 'Thomas H.', 5, 'Lightweight, crisp privacy screen, and vPro made our IT security team approve a 30-unit fleet order instantly.']
    ];
    for (const r of sampleReviews) {
      runSql('INSERT INTO reviews (product_id, user_name, rating, comment) VALUES (?,?,?,?)', r, false);
    }
  }

  // Seed sample orders for Admin Dashboard richness
  const orderCount = queryOne('SELECT COUNT(*) AS count FROM orders');
  if (orderCount.count === 0) {
    const demoUser = queryOne('SELECT id FROM users WHERE email = ?', ['alex.morgan@example.com']);
    const demoUid = demoUser ? demoUser.id : null;
    runSql(
      `INSERT INTO orders (
        order_number, user_id, customer_name, customer_email, customer_contact,
        shipping_address, payment_method, promo_code, subtotal, discount, shipping, tax, total, status, items_json
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        'AB-2026-1001',
        demoUid,
        'Alex Morgan',
        'alex.morgan@example.com',
        '+1-415-555-0142',
        '742 Market Street, Suite 400, San Francisco, CA 94103',
        'card',
        'AB10',
        2199,
        219.9,
        0,
        158.33,
        2137.43,
        'Delivered',
        JSON.stringify([
          { product_id: 1, name: 'AB Apex 16 Pro OLED', slug: 'ab-apex-16-pro-oled', price: 2199, quantity: 1, color: 'Obsidian Black', image: '/images/hero-laptop.jpg' }
        ])
      ],
      false
    );
    runSql(
      `INSERT INTO orders (
        order_number, user_id, customer_name, customer_email, customer_contact,
        shipping_address, payment_method, promo_code, subtotal, discount, shipping, tax, total, status, items_json
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        'AB-2026-1002',
        null,
        'Rachel Kim',
        'rachel.kim@example.com',
        '+1-212-555-0174',
        '350 Fifth Ave, Floor 18, New York, NY 10118',
        'upi',
        '',
        1548,
        0,
        0,
        123.84,
        1671.84,
        'Shipped',
        JSON.stringify([
          { product_id: 2, name: 'AB Air 14 Titanium', slug: 'ab-air-14-titanium', price: 1299, quantity: 1, color: 'Titanium Silver', image: '/images/laptop-ultrabook.jpg' },
          { product_id: 10, name: 'AB Studio Desk Kit', slug: 'ab-pro-dock-kit', price: 249, quantity: 1, color: 'Matte Black', image: '/images/laptop-accessory.jpg' }
        ])
      ],
      false
    );
  }

  saveDb();
}

async function initDb() {
  if (db) return db;
  const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
  const wasmBinary = fs.readFileSync(wasmPath);
  SQL = await initSqlJs({ wasmBinary });

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  createSchema();
  seedData();
  return db;
}

module.exports = {
  initDb,
  sha1,
  queryAll,
  queryOne,
  runSql,
  saveDb,
  DB_PATH,
  IS_VERCEL
};
