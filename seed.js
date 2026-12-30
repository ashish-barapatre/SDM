const bcrypt = require('bcryptjs');
const db = require('./index');
const { initSchema } = require('./schema');

const CATEGORIES = [
  {
    name: 'Gaming Laptops',
    slug: 'gaming-laptops',
    description: 'High-refresh displays, RTX graphics, and advanced thermal engineering for competitive gaming.',
    image_url: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Business Laptops',
    slug: 'business-laptops',
    description: 'Enterprise-grade security, all-day battery life, andMIL-STD durability for modern teams.',
    image_url: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Student Laptops',
    slug: 'student-laptops',
    description: 'Lightweight, reliable, and versatile machines built for lectures, research, and campus life.',
    image_url: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Ultrabooks',
    slug: 'ultrabooks',
    description: 'Razor-thin CNC aluminum chassis with OLED brilliance and effortless portability.',
    image_url: 'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Professional Laptops',
    slug: 'professional-laptops',
    description: 'Studio-calibrated displays and workstation silicon for 3D rendering, video editing, and AI.',
    image_url: 'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Budget Laptops',
    slug: 'budget-laptops',
    description: 'Smart everyday performance at unbeatable value for browsing, office work, and streaming.',
    image_url: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=900&q=80',
  },
];

const BRANDS = [
  { name: 'Apple', slug: 'apple', description: 'Apple Silicon performance with Liquid Retina XDR displays.' },
  { name: 'Dell', slug: 'dell', description: 'Precision-crafted XPS, Inspiron, and Alienware engineering.' },
  { name: 'HP', slug: 'hp', description: 'Spectre, Envy, Pavilion, and OMEN innovation.' },
  { name: 'Lenovo', slug: 'lenovo', description: 'Legendary ThinkPad reliability and Legion gaming power.' },
  { name: 'ASUS', slug: 'asus', description: 'ROG gaming dominance and Zenbook OLED craftsmanship.' },
  { name: 'Acer', slug: 'acer', description: 'Swift ultrabooks, Predator gaming, and Aspire value.' },
  { name: 'MSI', slug: 'msi', description: 'Extreme gaming and creator workstations.' },
];

const PRODUCTS = [
  {
    name: 'MacBook Pro 16" M3 Max',
    model_number: 'MBP16-M3MAX-2025',
    slug: 'macbook-pro-16-m3-max',
    brand: 'Apple',
    category: 'Professional Laptops',
    price: 3199,
    original_price: 3499,
    processor: 'Apple M3 Max 16-Core CPU',
    ram: '36GB Unified',
    storage: '1TB NVMe SSD',
    graphics: '40-Core Apple GPU',
    display: '16.2" Liquid Retina XDR (3456x2234, 120Hz)',
    battery: 'Up to 22 Hours (100Wh)',
    os: 'macOS Sequoia',
    warranty: '1 Year AppleCare Limited Warranty',
    description: 'Engineered for extreme creative and AI workloads. The MacBook Pro 16" with M3 Max delivers desktop-class GPU performance, a reference-grade Liquid Retina XDR display, and whisper-quiet thermals.',
    stock: 14,
    image_url: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 1,
    is_bestseller: 1,
  },
  {
    name: 'ASUS ROG Zephyrus G16 OLED',
    model_number: 'GU605MY-G16',
    slug: 'asus-rog-zephyrus-g16-oled',
    brand: 'ASUS',
    category: 'Gaming Laptops',
    price: 2299,
    original_price: 2599,
    processor: 'Intel Core Ultra 9 185H',
    ram: '32GB LPDDR5X',
    storage: '2TB PCIe 4.0 SSD',
    graphics: 'NVIDIA GeForce RTX 4080 12GB',
    display: '16" 2.5K ROG Nebula OLED (240Hz, 0.2ms)',
    battery: 'Up to 11 Hours (90Wh)',
    os: 'Windows 11 Pro',
    warranty: '2 Years ASUS Global Warranty',
    description: 'Precision CNC-milled aluminum meets flagship RTX 4080 graphics and a 240Hz OLED panel. Built for competitive gamers and 3D creators who refuse bulky chassis.',
    stock: 11,
    image_url: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 1,
    is_bestseller: 1,
  },
  {
    name: 'Dell XPS 14 OLED',
    model_number: 'XPS-9440-OLED',
    slug: 'dell-xps-14-oled',
    brand: 'Dell',
    category: 'Ultrabooks',
    price: 1649,
    original_price: 1899,
    processor: 'Intel Core Ultra 7 155H',
    ram: '16GB LPDDR5X',
    storage: '1TB NVMe SSD',
    graphics: 'NVIDIA GeForce RTX 4050 6GB',
    display: '14.5" 3.2K InfinityEdge OLED Touch (120Hz)',
    battery: 'Up to 18 Hours (69.5Wh)',
    os: 'Windows 11 Home',
    warranty: '1 Year Dell Premium Support',
    description: 'Iconic machined aluminum and Gorilla Glass 3 design with a zero-lattice keyboard and dazzling 3.2K OLED display.',
    stock: 18,
    image_url: 'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 1,
    is_bestseller: 1,
  },
  {
    name: 'Lenovo ThinkPad X1 Carbon Gen 12',
    model_number: 'TP-X1C-G12',
    slug: 'lenovo-thinkpad-x1-carbon-gen-12',
    brand: 'Lenovo',
    category: 'Business Laptops',
    price: 1799,
    original_price: 2099,
    processor: 'Intel Core Ultra 7 165U vPro',
    ram: '32GB LPDDR5X',
    storage: '1TB Gen4 Performance SSD',
    graphics: 'Intel Arc Graphics',
    display: '14" 2.8K Anti-Glare OLED (120Hz)',
    battery: 'Up to 19 Hours (57Wh)',
    os: 'Windows 11 Pro',
    warranty: '3 Years Premier Onsite Support',
    description: 'Carbon-fiber ultralight flagship weighing just 2.42 lbs. Features enterprise vPro security, legendary ThinkPad tactile keyboard, and MIL-STD-810H durability.',
    stock: 20,
    image_url: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 1,
    is_bestseller: 0,
  },
  {
    name: 'HP Spectre x360 14',
    model_number: 'HP-SPX360-14',
    slug: 'hp-spectre-x360-14',
    brand: 'HP',
    category: 'Ultrabooks',
    price: 1449,
    original_price: 1649,
    processor: 'Intel Core Ultra 7 155H',
    ram: '16GB LPDDR5X',
    storage: '1TB PCIe NVMe SSD',
    graphics: 'Intel Arc Graphics',
    display: '14" 2.8K OLED 2-in-1 Touch (120Hz)',
    battery: 'Up to 17 Hours (68Wh)',
    os: 'Windows 11 Home',
    warranty: '1 Year HP Care Pack',
    description: 'Convertible 2-in-1 brilliance with a 9MP AI-enhanced camera, precision tilt pen support, and Quad-speaker Bang & Olufsen audio.',
    stock: 15,
    image_url: 'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 0,
    is_bestseller: 1,
  },
  {
    name: 'MSI Raider GE78 HX',
    model_number: 'MSI-GE78HX-14V',
    slug: 'msi-raider-ge78-hx',
    brand: 'MSI',
    category: 'Gaming Laptops',
    price: 2799,
    original_price: 3199,
    processor: 'Intel Core i9-14900HX (24-Core)',
    ram: '64GB DDR5',
    storage: '2TB NVMe Gen4 SSD',
    graphics: 'NVIDIA GeForce RTX 4090 16GB',
    display: '17" QHD+ IPS-Level (240Hz, 100% DCI-P3)',
    battery: 'Up to 8 Hours (99.9Wh)',
    os: 'Windows 11 Pro',
    warranty: '2 Years MSI Warranty',
    description: 'Uncompromising desktop-replacement gaming beast with Cooler Boost 5 dual-fan 6-heatpipe architecture and Mystic Light matrix bar.',
    stock: 7,
    image_url: 'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 1,
    is_bestseller: 0,
  },
  {
    name: 'MacBook Air 15" M3',
    model_number: 'MBA15-M3-2025',
    slug: 'macbook-air-15-m3',
    brand: 'Apple',
    category: 'Student Laptops',
    price: 1199,
    original_price: 1299,
    processor: 'Apple M3 8-Core CPU',
    ram: '16GB Unified',
    storage: '512GB SSD',
    graphics: '10-Core Apple GPU',
    display: '15.3" Liquid Retina (2880x1864)',
    battery: 'Up to 18 Hours (66.5Wh)',
    os: 'macOS Sequoia',
    warranty: '1 Year Apple Limited Warranty',
    description: 'Fanless, silent, and ultra-thin at 11.5mm. The 15-inch MacBook Air gives students expansive screen real estate with all-day battery.',
    stock: 25,
    image_url: 'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 0,
    is_bestseller: 1,
  },
  {
    name: 'Acer Swift Go 14 AI',
    model_number: 'SFG14-73-78',
    slug: 'acer-swift-go-14-ai',
    brand: 'Acer',
    category: 'Student Laptops',
    price: 849,
    original_price: 999,
    processor: 'AMD Ryzen 7 8845HS',
    ram: '16GB LPDDR5X',
    storage: '512GB PCIe Gen4 SSD',
    graphics: 'AMD Radeon 780M',
    display: '14" 2.8K OLED (90Hz)',
    battery: 'Up to 14 Hours (65Wh)',
    os: 'Windows 11 Home',
    warranty: '1 Year Acer International Warranty',
    description: 'Crisp OLED color accuracy and Ryzen AI acceleration in a sleek 2.9 lb aluminum chassis designed for students and young creators.',
    stock: 22,
    image_url: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 0,
    is_bestseller: 0,
  },
  {
    name: 'HP Pavilion 15 Essential',
    model_number: 'HP-PAV15-EG30',
    slug: 'hp-pavilion-15-essential',
    brand: 'HP',
    category: 'Budget Laptops',
    price: 579,
    original_price: 699,
    processor: 'Intel Core i5-1335U',
    ram: '16GB DDR4',
    storage: '512GB NVMe SSD',
    graphics: 'Intel Iris Xe Graphics',
    display: '15.6" FHD IPS Anti-Glare',
    battery: 'Up to 10 Hours (41Wh)',
    os: 'Windows 11 Home',
    warranty: '1 Year HP Onsite Warranty',
    description: 'Reliable everyday computing with fast SSD boot times, crisp Full HD IPS visuals, and HP Fast Charge getting you 50% in 45 minutes.',
    stock: 30,
    image_url: 'https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 0,
    is_bestseller: 1,
  },
  {
    name: 'Acer Aspire 5 Slim',
    model_number: 'A515-58P-55',
    slug: 'acer-aspire-5-slim',
    brand: 'Acer',
    category: 'Budget Laptops',
    price: 499,
    original_price: 599,
    processor: 'AMD Ryzen 5 7530U',
    ram: '8GB DDR4',
    storage: '512GB NVMe SSD',
    graphics: 'AMD Radeon Graphics',
    display: '15.6" FHD ComfyView IPS',
    battery: 'Up to 11 Hours (50Wh)',
    os: 'Windows 11 Home',
    warranty: '1 Year Acer Warranty',
    description: 'Dependable daily driver with elevated hinge ergonomics, dual-band Wi-Fi 6, and generous port selection.',
    stock: 28,
    image_url: 'https://images.unsplash.com/photo-1587614382346-4ec70e388b28?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1587614382346-4ec70e388b28?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 0,
    is_bestseller: 0,
  },
  {
    name: 'Dell Precision 5690 Workstation',
    model_number: 'PREC-5690-RTX',
    slug: 'dell-precision-5690-workstation',
    brand: 'Dell',
    category: 'Professional Laptops',
    price: 2899,
    original_price: 3249,
    processor: 'Intel Core Ultra 9 185H vPro',
    ram: '64GB LPDDR5X',
    storage: '2TB PCIe Gen4 SSD',
    graphics: 'NVIDIA RTX 3500 Ada 12GB',
    display: '16" UHD+ OLED Touch (100% DCI-P3)',
    battery: 'Up to 14 Hours (99.5Wh)',
    os: 'Windows 11 Pro for Workstations',
    warranty: '3 Years ProSupport Plus',
    description: 'ISV-certified mobile workstation built for CAD, architectural visualization, data science, and 8K post-production.',
    stock: 9,
    image_url: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 1,
    is_bestseller: 0,
  },
  {
    name: 'Lenovo Legion Pro 7i Gen 9',
    model_number: 'LEG-PRO7I-G9',
    slug: 'lenovo-legion-pro-7i-gen-9',
    brand: 'Lenovo',
    category: 'Gaming Laptops',
    price: 2399,
    original_price: 2699,
    processor: 'Intel Core i9-14900HX',
    ram: '32GB DDR5-5600',
    storage: '1TB NVMe Gen4 SSD',
    graphics: 'NVIDIA GeForce RTX 4080 12GB',
    display: '16" WQXGA PureSight (240Hz, 500 nits)',
    battery: 'Up to 9 Hours (99.9Wh)',
    os: 'Windows 11 Home',
    warranty: '2 Years Legion Ultimate Support',
    description: 'AI-tuned Legion ColdFront vapor chamber cooling unlocks sustained peak FPS in AAA titles without thermal throttling.',
    stock: 12,
    image_url: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1000&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=1000&q=80'
    ],
    is_featured: 0,
    is_bestseller: 1,
  },
];

async function seedIfEmpty() {
  await initSchema();

  // 1. Ensure default admin exists (admin@gmail.com / admin@123)
  const existingAdmin = await db.get('SELECT id FROM admins WHERE email = ?', ['admin@gmail.com']);
  if (!existingAdmin) {
    const adminHash = await bcrypt.hash('admin@123', 10);
    await db.run(
      'INSERT INTO admins (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      ['AB Administrator', 'admin@gmail.com', adminHash, 'superadmin']
    );
  }

  // 2. Ensure demo customer exists
  let demoUser = await db.get('SELECT id FROM users WHERE email = ?', ['alex@example.com']);
  if (!demoUser) {
    const userHash = await bcrypt.hash('User@123', 10);
    const res = await db.run(
      'INSERT INTO users (name, email, password_hash, phone) VALUES (?, ?, ?, ?)',
      ['Alex Mercer', 'alex@example.com', userHash, '+1 (555) 234-5678']
    );
    demoUser = { id: res.lastInsertId };
    await db.run(
      'INSERT INTO addresses (user_id, label, full_name, phone, address_line, city, state, postal_code, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [demoUser.id, 'Home', 'Alex Mercer', '+1 (555) 234-5678', '742 Evergreen Terrace, Suite 4B', 'San Francisco', 'CA', '94107', 1]
    );
  }

  // 3. Seed Categories
  const categoryMap = {};
  for (const cat of CATEGORIES) {
    let row = await db.get('SELECT id FROM categories WHERE slug = ?', [cat.slug]);
    if (!row) {
      const res = await db.run(
        'INSERT INTO categories (name, slug, description, image_url) VALUES (?, ?, ?, ?)',
        [cat.name, cat.slug, cat.description, cat.image_url]
      );
      row = { id: res.lastInsertId };
    }
    categoryMap[cat.name] = row.id;
  }

  // 4. Seed Brands
  const brandMap = {};
  for (const brand of BRANDS) {
    let row = await db.get('SELECT id FROM brands WHERE slug = ?', [brand.slug]);
    if (!row) {
      const res = await db.run(
        'INSERT INTO brands (name, slug, description) VALUES (?, ?, ?)',
        [brand.name, brand.slug, brand.description]
      );
      row = { id: res.lastInsertId };
    }
    brandMap[brand.name] = row.id;
  }

  // 5. Seed Products only if products table is empty
  const productCountRow = await db.get('SELECT COUNT(*) AS count FROM products');
  if (Number(productCountRow.count) === 0) {
    for (const p of PRODUCTS) {
      const discountPercent = p.original_price > p.price
        ? Math.round(((p.original_price - p.price) / p.original_price) * 100)
        : 0;

      const res = await db.run(
        `INSERT INTO products (
          name, model_number, slug, brand_id, category_id, price, original_price, discount_percent,
          processor, ram, storage, graphics, display, battery, os, warranty, description,
          stock, image_url, gallery_images, is_featured, is_bestseller, rating_avg, review_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.name,
          p.model_number,
          p.slug,
          brandMap[p.brand],
          categoryMap[p.category],
          p.price,
          p.original_price,
          discountPercent,
          p.processor,
          p.ram,
          p.storage,
          p.graphics,
          p.display,
          p.battery,
          p.os,
          p.warranty,
          p.description,
          p.stock,
          p.image_url,
          JSON.stringify(p.gallery_images),
          p.is_featured,
          p.is_bestseller,
          4.8,
          2,
        ]
      );

      const productId = res.lastInsertId;
      await db.run(
        'INSERT INTO reviews (product_id, user_id, user_name, rating, title, comment) VALUES (?, ?, ?, ?, ?, ?)',
        [
          productId,
          demoUser.id,
          'Alex Mercer',
          5,
          'Phenomenal build quality & speed',
          `Ordered the ${p.name} from AB and it arrived within 48 hours. Thermals, screen clarity, and battery life exceed expectations.`,
        ]
      );
      await db.run(
        'INSERT INTO reviews (product_id, user_id, user_name, rating, title, comment) VALUES (?, ?, ?, ?, ?, ?)',
        [
          productId,
          demoUser.id,
          'Priya Nair',
          5,
          'Best purchase this year',
          `AB's comparison tool made choosing the ${p.name} effortless. Rock-solid performance right out of the box.`,
        ]
      );
    }
  }
}

if (require.main === module) {
  require('dotenv').config();
  seedIfEmpty()
    .then(() => {
      console.log('Database initialized and seeded successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedIfEmpty };
