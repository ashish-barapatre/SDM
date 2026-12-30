/* AB Laptops — Shared Core Engine: Navbar, Footer, Auth, Cart, Cookies/GDPR, Animations */
window.AB = (function () {
  const CART_KEY = 'ab_laptops_cart_v1';
  const COOKIE_KEY = 'ab_cookie_consent_v1';
  const THEME_KEY = 'ab_theme_v1';

  let currentUser = null;
  let cartItems = [];

  // Currency formatter
  function formatPrice(val) {
    return '$' + Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Toast notifications
  function toast(message, type = 'info') {
    let wrap = document.getElementById('ab-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'ab-toast-wrap';
      wrap.className = 'fixed bottom-6 right-6 z-[200] flex flex-col gap-2.5 max-w-sm pointer-events-none';
      document.body.appendChild(wrap);
    }
    const colors = {
      success: 'border-emerald-400/50 bg-slate-950/95 text-emerald-300',
      error: 'border-rose-400/50 bg-slate-950/95 text-rose-300',
      info: 'border-cyan-400/50 bg-slate-950/95 text-cyan-200'
    };
    const el = document.createElement('div');
    el.className = `pointer-events-auto px-4 py-3 rounded-2xl border backdrop-blur-xl shadow-2xl text-sm font-medium flex items-center gap-2.5 transition-all duration-300 translate-y-4 opacity-0 ${colors[type] || colors.info}`;
    el.innerHTML = `<span class="w-2 h-2 rounded-full bg-current shrink-0"></span><span>${escapeHtml(message)}</span>`;
    wrap.appendChild(el);
    requestAnimationFrame(() => {
      el.classList.remove('translate-y-4', 'opacity-0');
    });
    setTimeout(() => {
      el.classList.add('translate-y-2', 'opacity-0');
      setTimeout(() => el.remove(), 320);
    }, 3400);
  }

  // Inline SVG AB Logo helper (crisp on both dark & light themes)
  function brandLogoSvg(compact = false) {
    return `
      <span class="inline-flex items-center gap-2.5 select-none">
        <svg viewBox="0 0 44 44" class="w-10 h-10 shrink-0" aria-hidden="true">
          <defs>
            <linearGradient id="abLogoG" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#00E5FF"/>
              <stop offset="55%" stop-color="#38BDF8"/>
              <stop offset="100%" stop-color="#6366F1"/>
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="40" height="40" rx="11" fill="#0B1221" stroke="url(#abLogoG)" stroke-width="2"/>
          <path d="M10 34H34" stroke="url(#abLogoG)" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
          <path d="M11 29.5L17.5 12.5H20.5L24.5 23.2" fill="none" stroke="#F8FAFC" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M14 23.8H20.8" stroke="url(#abLogoG)" stroke-width="2.3" stroke-linecap="round"/>
          <path d="M24.8 12.5H30.2C32.8 12.5 34.4 14 34.4 16.4C34.4 18.5 33 19.9 31 20.4C33.4 20.9 35 22.5 35 24.9C35 27.7 33.1 29.5 30 29.5H24.8V12.5Z" fill="none" stroke="url(#abLogoG)" stroke-width="2.5" stroke-linejoin="round"/>
        </svg>
        ${compact ? '' : `
          <span class="flex flex-col leading-none">
            <span class="font-display font-bold text-lg tracking-wider" style="color:var(--text)">AB <span class="text-cyan-400 text-xs font-semibold tracking-[0.28em] align-middle">LAPTOPS</span></span>
            <span class="text-[9px] font-medium tracking-[0.22em] mt-1" style="color:var(--text-dim)">PRECISION COMPUTING</span>
          </span>
        `}
      </span>
    `;
  }

  // Theme management
  function applyTheme(theme) {
    if (theme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
    localStorage.setItem(THEME_KEY, theme);
  }
  function toggleTheme() {
    const isLight = document.documentElement.classList.contains('light');
    applyTheme(isLight ? 'dark' : 'light');
    updateThemeIcon();
  }
  function updateThemeIcon() {
    const isLight = document.documentElement.classList.contains('light');
    document.querySelectorAll('[data-theme-icon]').forEach((el) => {
      el.innerHTML = isLight
        ? '<svg class="w-4.5 h-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
        : '<svg class="w-4.5 h-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>';
    });
  }

  // Local Cart helpers
  function loadLocalCart() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    } catch {
      return [];
    }
  }
  function saveLocalCart(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  }

  function getCartCount() {
    return cartItems.reduce((sum, item) => sum + Number(item.quantity || 1), 0);
  }
  function getCartSubtotal() {
    return cartItems.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
  }

  function updateCartBadges() {
    const count = getCartCount();
    document.querySelectorAll('[data-cart-badge]').forEach((el) => {
      el.textContent = count;
      el.classList.toggle('hidden', count === 0);
    });
  }

  async function fetchCart() {
    if (currentUser) {
      try {
        const res = await fetch('/api/cart');
        if (res.ok) {
          const data = await res.json();
          cartItems = data.items || [];
        }
      } catch {}
    } else {
      cartItems = loadLocalCart();
    }
    updateCartBadges();
    renderCartDrawer();
    return cartItems;
  }

  async function addToCart(product, quantity = 1, color = null) {
    const chosenColor = color || (Array.isArray(product.colors) && product.colors[0]) || 'Obsidian Black';
    if (currentUser) {
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_id: product.id, quantity, color: chosenColor })
      });
      if (res.ok) {
        const data = await res.json();
        cartItems = data.items || [];
      }
    } else {
      const local = loadLocalCart();
      const idx = local.findIndex((x) => Number(x.product_id) === Number(product.id) && x.color === chosenColor);
      if (idx > -1) {
        local[idx].quantity = Math.min(20, Number(local[idx].quantity) + Number(quantity));
      } else {
        local.push({
          id: Date.now() + Math.floor(Math.random() * 1000),
          product_id: product.id,
          slug: product.slug,
          name: product.name,
          price: Number(product.price),
          image: product.image,
          category: product.category,
          color: chosenColor,
          quantity: Number(quantity)
        });
      }
      saveLocalCart(local);
      cartItems = local;
    }
    updateCartBadges();
    renderCartDrawer();
    toast(`${product.name} added to cart!`, 'success');
    openCartDrawer();
  }

  async function updateCartQty(itemId, delta) {
    const item = cartItems.find((i) => String(i.id) === String(itemId));
    if (!item) return;
    const newQty = Number(item.quantity) + delta;
    if (currentUser) {
      await fetch(`/api/cart/${itemId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity: newQty })
      });
      await fetchCart();
    } else {
      let local = loadLocalCart();
      if (newQty <= 0) {
        local = local.filter((i) => String(i.id) !== String(itemId));
      } else {
        local = local.map((i) => (String(i.id) === String(itemId) ? { ...i, quantity: Math.min(20, newQty) } : i));
      }
      saveLocalCart(local);
      cartItems = local;
      updateCartBadges();
      renderCartDrawer();
    }
    window.dispatchEvent(new CustomEvent('ab:cart-updated'));
  }

  async function removeCartItem(itemId) {
    if (currentUser) {
      await fetch(`/api/cart/${itemId}`, { method: 'DELETE' });
      await fetchCart();
    } else {
      const local = loadLocalCart().filter((i) => String(i.id) !== String(itemId));
      saveLocalCart(local);
      cartItems = local;
      updateCartBadges();
      renderCartDrawer();
    }
    window.dispatchEvent(new CustomEvent('ab:cart-updated'));
  }

  function clearLocalCart() {
    localStorage.removeItem(CART_KEY);
    cartItems = [];
    updateCartBadges();
    renderCartDrawer();
  }

  async function fetchCurrentUser() {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        currentUser = data.user;
      } else {
        currentUser = null;
      }
    } catch {
      currentUser = null;
    }
    return currentUser;
  }

  async function syncGuestCartIfNeeded() {
    const local = loadLocalCart();
    if (currentUser && local.length > 0) {
      await fetch('/api/cart/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: local })
      });
      localStorage.removeItem(CART_KEY);
    }
  }

  // Build Header HTML
  function renderHeader() {
    const mount = document.getElementById('ab-header');
    if (!mount) return;
    const p = window.location.pathname;
    const isActive = (match) => {
      if (match === '/') return p === '/' || p.endsWith('/index.html');
      return p.includes(match);
    };
    const linkCls = (active) =>
      `text-sm font-medium transition-colors ${active ? 'text-cyan-400' : 'hover:text-cyan-400'}`;

    mount.innerHTML = `
      <a href="#main-content" class="skip-link">Skip to main content</a>
      <div id="scroll-progress" aria-hidden="true"></div>
      <header class="glass-nav sticky top-0 z-50 w-full">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <a href="/index.html" class="shrink-0 focus:outline-none focus:ring-2 focus:ring-cyan-400 rounded-xl" aria-label="AB Laptops Home">
            ${brandLogoSvg(false)}
          </a>
          <nav aria-label="Primary Navigation" class="hidden md:flex items-center gap-7" style="color:var(--text-muted)">
            <a href="/index.html" class="${linkCls(isActive('/'))}">Home</a>
            <a href="/shop.html" class="${linkCls(isActive('/shop') || isActive('/product'))}">E-Commerce</a>
            <a href="/about.html" class="${linkCls(isActive('/about'))}">Company</a>
            <a href="/blog.html" class="${linkCls(isActive('/blog'))}">Blog</a>
            <a href="/contact.html" class="${linkCls(isActive('/contact'))}">Contact</a>
          </nav>
          <div class="flex items-center gap-2 sm:gap-3">
            <button type="button" onclick="AB.toggleTheme()" aria-label="Toggle Light or Dark Theme"
              class="p-2.5 rounded-full border border-slate-500/25 hover:border-cyan-400/60 transition-colors cursor-pointer" style="color:var(--text)">
              <span data-theme-icon></span>
            </button>
            <a id="ab-admin-link" href="/admin.html" class="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-2 rounded-full border border-indigo-400/40 bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25 transition-colors">
              Admin
            </a>
            <a href="/account.html" id="ab-account-link" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-slate-500/25 hover:border-cyan-400/60 text-sm font-medium transition-colors" style="color:var(--text)">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              <span class="hidden sm:inline" id="ab-account-label">Account</span>
            </a>
            <button type="button" onclick="AB.openCartDrawer()" aria-label="Open Shopping Cart"
              class="relative inline-flex items-center justify-center p-2.5 rounded-full border border-cyan-400/35 bg-cyan-400/10 text-cyan-400 hover:bg-cyan-400/20 transition-colors cursor-pointer">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              <span data-cart-badge class="hidden absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-cyan-400 text-slate-950 text-[11px] font-bold flex items-center justify-center">0</span>
            </button>
            <button type="button" onclick="AB.toggleMobileMenu()" aria-label="Open Navigation Menu"
              class="md:hidden p-2.5 rounded-full border border-slate-500/25 cursor-pointer" style="color:var(--text)">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h18M3 6h18M3 18h18"/></svg>
            </button>
          </div>
        </div>
        <!-- Mobile Menu -->
        <div id="ab-mobile-menu" class="hidden md:hidden border-t border-slate-500/20 px-5 py-4 space-y-2.5" style="background:var(--bg-elev)">
          <a href="/index.html" class="block py-2 text-sm font-medium">Home</a>
          <a href="/shop.html" class="block py-2 text-sm font-medium">E-Commerce Store</a>
          <a href="/about.html" class="block py-2 text-sm font-medium">Company</a>
          <a href="/blog.html" class="block py-2 text-sm font-medium">Blog & Guides</a>
          <a href="/contact.html" class="block py-2 text-sm font-medium">Contact & Support</a>
          <a href="/account.html" class="block py-2 text-sm font-medium">Account / Login</a>
          <a href="/admin.html" class="block py-2 text-sm font-medium text-indigo-400">Admin Portal</a>
        </div>
      </header>
    `;
    updateThemeIcon();
    updateAccountNav();
  }

  function updateAccountNav() {
    const label = document.getElementById('ab-account-label');
    const adminBtn = document.getElementById('ab-admin-link');
    if (label) {
      label.textContent = currentUser ? currentUser.name.split(' ')[0] : 'Login';
    }
    if (adminBtn) {
      if (currentUser && currentUser.role === 'admin') {
        adminBtn.classList.remove('hidden');
        adminBtn.classList.add('sm:inline-flex');
      }
    }
  }

  function toggleMobileMenu() {
    const m = document.getElementById('ab-mobile-menu');
    if (m) m.classList.toggle('hidden');
  }

  // Footer with SEO links, Newsletter, Legal & Cookie Settings
  function renderFooter() {
    const mount = document.getElementById('ab-footer');
    if (!mount) return;
    mount.innerHTML = `
      <footer class="border-t mt-24 pt-16 pb-10 relative overflow-hidden" style="border-color:var(--border); background:var(--bg-elev)">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b" style="border-color:var(--border)">
            <div class="lg:col-span-2">
              <a href="/index.html" class="inline-block mb-4">${brandLogoSvg(false)}</a>
              <p class="text-sm leading-relaxed max-w-sm mb-6" style="color:var(--text-muted)">
                Engineered for creators, developers, gamers, and global enterprises. Precision CNC laptops built with AI-ready silicon, color-calibrated OLED panels, and industry-leading warranty care.
              </p>
              <form id="ab-newsletter-form" class="flex flex-col sm:flex-row gap-2.5 max-w-md">
                <label for="ab-news-email" class="sr-only">Email address for newsletter</label>
                <input id="ab-news-email" type="email" required placeholder="Get launch drops & tech guides" class="ab-input !py-2.5 !rounded-full text-sm flex-1"/>
                <button type="submit" class="btn-primary !py-2.5 !px-5 text-sm shrink-0">Subscribe</button>
              </form>
              <p class="text-[11px] mt-2.5" style="color:var(--text-dim)">By subscribing you agree to our <a href="/privacy.html" class="underline hover:text-cyan-400">Privacy Policy</a> &amp; GDPR terms. Unsubscribe anytime.</p>
            </div>
            <div>
              <h3 class="font-display font-semibold text-sm uppercase tracking-wider mb-4" style="color:var(--text)">E-Commerce</h3>
              <ul class="space-y-2.5 text-sm" style="color:var(--text-muted)">
                <li><a href="/shop.html" class="hover:text-cyan-400 transition-colors">All Laptops</a></li>
                <li><a href="/shop.html?category=Ultrabook" class="hover:text-cyan-400 transition-colors">Ultrabooks</a></li>
                <li><a href="/shop.html?category=Gaming" class="hover:text-cyan-400 transition-colors">Gaming Laptops</a></li>
                <li><a href="/shop.html?category=Creator" class="hover:text-cyan-400 transition-colors">Creator Workstations</a></li>
                <li><a href="/shop.html?category=Business" class="hover:text-cyan-400 transition-colors">Business Fleet</a></li>
                <li><a href="/checkout.html" class="hover:text-cyan-400 transition-colors">Cart &amp; Checkout</a></li>
              </ul>
            </div>
            <div>
              <h3 class="font-display font-semibold text-sm uppercase tracking-wider mb-4" style="color:var(--text)">Company &amp; SEO</h3>
              <ul class="space-y-2.5 text-sm" style="color:var(--text-muted)">
                <li><a href="/about.html" class="hover:text-cyan-400 transition-colors">About AB Laptops</a></li>
                <li><a href="/blog.html" class="hover:text-cyan-400 transition-colors">Tech Blog (6 Guides)</a></li>
                <li><a href="/contact.html" class="hover:text-cyan-400 transition-colors">Contact &amp; Support</a></li>
                <li><a href="/account.html" class="hover:text-cyan-400 transition-colors">My Account &amp; Orders</a></li>
                <li><a href="/admin.html" class="hover:text-cyan-400 transition-colors">Admin Portal</a></li>
                <li><a href="/sitemap.xml" class="hover:text-cyan-400 transition-colors">XML Sitemap</a></li>
                <li><a href="/robots.txt" class="hover:text-cyan-400 transition-colors">robots.txt</a></li>
              </ul>
            </div>
            <div>
              <h3 class="font-display font-semibold text-sm uppercase tracking-wider mb-4" style="color:var(--text)">Legal &amp; GDPR</h3>
              <ul class="space-y-2.5 text-sm" style="color:var(--text-muted)">
                <li><a href="/terms.html" class="hover:text-cyan-400 transition-colors">Terms &amp; Conditions</a></li>
                <li><a href="/privacy.html" class="hover:text-cyan-400 transition-colors">Privacy Policy</a></li>
                <li><a href="/cookies.html" class="hover:text-cyan-400 transition-colors">Cookie Policy</a></li>
                <li><a href="/gdpr.html" class="hover:text-cyan-400 transition-colors">GDPR Compliance</a></li>
                <li><button type="button" onclick="AB.openCookieModal()" class="hover:text-cyan-400 transition-colors cursor-pointer text-left">Cookie Settings</button></li>
              </ul>
            </div>
          </div>
          <div class="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs" style="color:var(--text-dim)">
            <p>&copy; ${new Date().getFullYear()} AB Laptops Inc. All rights reserved. Engineered with precision.</p>
            <div class="flex items-center gap-4">
              <span class="inline-flex items-center gap-1.5 text-emerald-400"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>GDPR Compliant</span>
              <span>•</span>
              <span>Google &amp; Bing SEO Optimized</span>
              <span>•</span>
              <button type="button" onclick="AB.openCookieModal()" class="underline hover:text-cyan-400 cursor-pointer">Manage Cookies</button>
            </div>
          </div>
        </div>
      </footer>
    `;

    const newsForm = document.getElementById('ab-newsletter-form');
    if (newsForm) {
      newsForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('ab-news-email').value.trim();
        const res = await fetch('/api/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, type: 'newsletter', subject: 'Newsletter Signup', message: 'Subscribed from footer.' })
        });
        if (res.ok) {
          toast('Subscribed to AB Laptops launch updates!', 'success');
          newsForm.reset();
        } else {
          const d = await res.json();
          toast(d.error || 'Could not subscribe.', 'error');
        }
      });
    }
  }

  // Cart Drawer HTML & controls
  function ensureCartDrawer() {
    if (document.getElementById('ab-cart-drawer')) return;
    const div = document.createElement('div');
    div.id = 'ab-cart-drawer';
    div.className = 'fixed inset-0 z-[150] hidden';
    div.innerHTML = `
      <div onclick="AB.closeCartDrawer()" class="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"></div>
      <aside aria-label="Shopping Cart" class="drawer-panel absolute right-0 top-0 bottom-0 w-full max-w-md flex flex-col border-l shadow-2xl" style="background:var(--bg-elev); border-color:var(--border)">
        <div class="p-5 border-b flex items-center justify-between" style="border-color:var(--border)">
          <div>
            <h2 class="font-display font-bold text-lg">Your Cart</h2>
            <p class="text-xs" style="color:var(--text-dim)" id="ab-drawer-count">0 items</p>
          </div>
          <button type="button" onclick="AB.closeCartDrawer()" aria-label="Close cart" class="p-2 rounded-full border border-slate-500/25 hover:border-cyan-400 cursor-pointer">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div id="ab-drawer-items" class="flex-1 overflow-y-auto p-5 space-y-4"></div>
        <div class="p-5 border-t space-y-4" style="border-color:var(--border)">
          <div class="flex items-center justify-between text-sm">
            <span style="color:var(--text-muted)">Subtotal</span>
            <span id="ab-drawer-subtotal" class="font-display font-bold text-xl">$0</span>
          </div>
          <p class="text-xs text-emerald-400">Free express insured shipping on orders over $999.</p>
          <a href="/checkout.html" class="btn-primary w-full text-center">Proceed to Checkout →</a>
          <button type="button" onclick="AB.closeCartDrawer()" class="btn-ghost w-full !py-2.5 text-sm">Continue Shopping</button>
        </div>
      </aside>
    `;
    document.body.appendChild(div);
  }

  function renderCartDrawer() {
    ensureCartDrawer();
    const list = document.getElementById('ab-drawer-items');
    const countEl = document.getElementById('ab-drawer-count');
    const subEl = document.getElementById('ab-drawer-subtotal');
    if (!list) return;

    const totalCount = getCartCount();
    if (countEl) countEl.textContent = `${totalCount} item${totalCount === 1 ? '' : 's'}`;
    if (subEl) subEl.textContent = formatPrice(getCartSubtotal());

    if (cartItems.length === 0) {
      list.innerHTML = `
        <div class="text-center py-16">
          <div class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-cyan-400/10 border border-cyan-400/25 flex items-center justify-center text-cyan-400">
            <svg class="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
          </div>
          <p class="font-display font-semibold mb-1">Your cart is empty</p>
          <p class="text-sm mb-5" style="color:var(--text-dim)">Explore flagship AB Laptops built for speed.</p>
          <a href="/shop.html" class="btn-primary text-sm !py-2.5 !px-5">Browse Laptops</a>
        </div>
      `;
      return;
    }

    list.innerHTML = cartItems.map((item) => `
      <div class="flex gap-3.5 p-3 rounded-2xl border" style="border-color:var(--border); background:var(--bg-card)">
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" class="w-20 h-16 object-cover rounded-xl shrink-0 bg-slate-900"/>
        <div class="flex-1 min-w-0">
          <a href="/product.html?slug=${encodeURIComponent(item.slug || '')}" class="font-semibold text-sm hover:text-cyan-400 truncate block">${escapeHtml(item.name)}</a>
          <p class="text-[11px] mt-0.5" style="color:var(--text-dim)">${escapeHtml(item.color || 'Obsidian Black')}</p>
          <div class="mt-2 flex items-center justify-between">
            <span class="font-display font-bold text-sm text-cyan-400">${formatPrice(item.price)}</span>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="AB.updateCartQty('${item.id}', -1)" class="w-6 h-6 rounded-full border border-slate-500/30 hover:border-cyan-400 text-xs flex items-center justify-center cursor-pointer">−</button>
              <span class="text-xs font-semibold w-5 text-center">${item.quantity}</span>
              <button type="button" onclick="AB.updateCartQty('${item.id}', 1)" class="w-6 h-6 rounded-full border border-slate-500/30 hover:border-cyan-400 text-xs flex items-center justify-center cursor-pointer">+</button>
              <button type="button" onclick="AB.removeCartItem('${item.id}')" aria-label="Remove item" class="ml-1 text-rose-400 hover:text-rose-300 text-xs cursor-pointer">✕</button>
            </div>
          </div>
        </div>
      </div>
    `).join('');
  }

  function openCartDrawer() {
    ensureCartDrawer();
    renderCartDrawer();
    document.getElementById('ab-cart-drawer').classList.remove('hidden');
  }
  function closeCartDrawer() {
    const d = document.getElementById('ab-cart-drawer');
    if (d) d.classList.add('hidden');
  }

  // Cookie Policy Acceptance Banner & GDPR Preferences Modal
  function getCookieConsent() {
    try {
      return JSON.parse(localStorage.getItem(COOKIE_KEY) || 'null');
    } catch {
      return null;
    }
  }

  async function saveCookieConsent(prefs) {
    const existing = getCookieConsent();
    const session_id = (existing && existing.session_id) || ('ab_' + Math.random().toString(36).slice(2, 12));
    const record = {
      session_id,
      essential: true,
      analytics: Boolean(prefs.analytics),
      marketing: Boolean(prefs.marketing),
      preferences: Boolean(prefs.preferences),
      updated_at: new Date().toISOString()
    };
    localStorage.setItem(COOKIE_KEY, JSON.stringify(record));
    document.cookie = `ab_cookie_consent=${encodeURIComponent(JSON.stringify(record))}; Path=/; Max-Age=${365 * 24 * 3600}; SameSite=Lax`;
    try {
      await fetch('/api/cookies/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record)
      });
    } catch {}
    const b = document.getElementById('ab-cookie-banner');
    if (b) b.remove();
    const m = document.getElementById('ab-cookie-modal');
    if (m) m.remove();
    toast('Cookie preferences saved.', 'success');
  }

  function renderCookieBanner() {
    if (getCookieConsent()) return;
    if (document.getElementById('ab-cookie-banner')) return;
    const banner = document.createElement('div');
    banner.id = 'ab-cookie-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Cookie Consent Banner');
    banner.className = 'cookie-banner fixed bottom-4 left-4 right-4 z-[180] max-w-4xl mx-auto p-5 sm:p-6 rounded-3xl border shadow-2xl backdrop-blur-2xl';
    banner.style.cssText = 'background:rgba(8,14,28,0.96); border-color:rgba(0,229,255,0.35); color:#f8fafc;';
    banner.innerHTML = `
      <div class="flex flex-col lg:flex-row lg:items-center gap-5">
        <div class="flex-1">
          <div class="flex items-center gap-2 mb-1.5">
            <span class="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
            <h2 class="font-display font-bold text-base">We Value Your Privacy &amp; GDPR Rights</h2>
          </div>
          <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">
            AB Laptops uses essential cookies for login and shopping cart security, plus optional cookies for analytics and tailored recommendations. Review our <a href="/cookies.html" class="text-cyan-400 underline">Cookie Policy</a>, <a href="/privacy.html" class="text-cyan-400 underline">Privacy Policy</a>, and <a href="/gdpr.html" class="text-cyan-400 underline">GDPR Center</a>.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2.5 shrink-0">
          <button type="button" onclick="AB.openCookieModal()" class="px-4 py-2.5 rounded-full border border-slate-500/40 text-xs font-semibold text-slate-200 hover:border-cyan-400 transition-colors cursor-pointer">Customize</button>
          <button type="button" onclick="AB.saveCookieConsent({analytics:false,marketing:false,preferences:false})" class="px-4 py-2.5 rounded-full border border-slate-500/40 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer">Reject Non-Essential</button>
          <button type="button" onclick="AB.saveCookieConsent({analytics:true,marketing:true,preferences:true})" class="btn-primary !py-2.5 !px-5 text-xs">Accept All</button>
        </div>
      </div>
    `;
    document.body.appendChild(banner);
  }

  function openCookieModal() {
    const existing = getCookieConsent() || { analytics: true, marketing: false, preferences: true };
    const old = document.getElementById('ab-cookie-modal');
    if (old) old.remove();
    const modal = document.createElement('div');
    modal.id = 'ab-cookie-modal';
    modal.className = 'fixed inset-0 z-[190] flex items-center justify-center p-4';
    modal.innerHTML = `
      <div onclick="this.parentElement.remove()" class="absolute inset-0 bg-slate-950/75 backdrop-blur-sm"></div>
      <div role="dialog" aria-label="Cookie Preferences" class="relative w-full max-w-lg rounded-3xl border p-6 sm:p-7 shadow-2xl space-y-5" style="background:var(--bg-elev); border-color:var(--border-accent)">
        <div class="flex items-start justify-between">
          <div>
            <h2 class="font-display font-bold text-xl">Cookie &amp; Privacy Preferences</h2>
            <p class="text-xs mt-1" style="color:var(--text-muted)">Control which cookies AB Laptops may store in your browser.</p>
          </div>
          <button type="button" onclick="document.getElementById('ab-cookie-modal').remove()" class="p-1.5 rounded-full hover:text-cyan-400 cursor-pointer">✕</button>
        </div>
        <div class="space-y-3.5 text-sm">
          <div class="flex items-start justify-between gap-4 p-3.5 rounded-2xl border" style="border-color:var(--border)">
            <div>
              <p class="font-semibold">Strictly Necessary Cookies</p>
              <p class="text-xs mt-0.5" style="color:var(--text-dim)">Required for session authentication, cart persistence, and security.</p>
            </div>
            <label class="ab-switch"><input type="checkbox" checked disabled/><span></span></label>
          </div>
          <div class="flex items-start justify-between gap-4 p-3.5 rounded-2xl border" style="border-color:var(--border)">
            <div>
              <p class="font-semibold">Functional Preferences</p>
              <p class="text-xs mt-0.5" style="color:var(--text-dim)">Remembers dark/light theme, language, and last viewed laptop specs.</p>
            </div>
            <label class="ab-switch"><input id="ck-pref" type="checkbox" ${existing.preferences ? 'checked' : ''}/><span></span></label>
          </div>
          <div class="flex items-start justify-between gap-4 p-3.5 rounded-2xl border" style="border-color:var(--border)">
            <div>
              <p class="font-semibold">Analytics &amp; Performance</p>
              <p class="text-xs mt-0.5" style="color:var(--text-dim)">Helps us improve page speed and SEO discovery with anonymized metrics.</p>
            </div>
            <label class="ab-switch"><input id="ck-analytics" type="checkbox" ${existing.analytics ? 'checked' : ''}/><span></span></label>
          </div>
          <div class="flex items-start justify-between gap-4 p-3.5 rounded-2xl border" style="border-color:var(--border)">
            <div>
              <p class="font-semibold">Marketing &amp; Offers</p>
              <p class="text-xs mt-0.5" style="color:var(--text-dim)">Allows personalized launch notifications and relevant discount codes.</p>
            </div>
            <label class="ab-switch"><input id="ck-marketing" type="checkbox" ${existing.marketing ? 'checked' : ''}/><span></span></label>
          </div>
        </div>
        <div class="flex flex-wrap justify-end gap-2.5 pt-2">
          <button type="button" onclick="AB.saveCookieConsent({analytics:false,marketing:false,preferences:false})" class="btn-ghost !py-2.5 !px-4 text-xs">Reject Optional</button>
          <button type="button" onclick="AB.saveCookieConsent({
            preferences: document.getElementById('ck-pref').checked,
            analytics: document.getElementById('ck-analytics').checked,
            marketing: document.getElementById('ck-marketing').checked
          })" class="btn-primary !py-2.5 !px-5 text-xs">Save Preferences</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  // Advanced Animations: Scroll progress, Reveals, 3D Tilt, Animated Counters
  function initScrollProgress() {
    window.addEventListener('scroll', () => {
      const bar = document.getElementById('scroll-progress');
      if (!bar) return;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, (window.scrollY / docHeight) * 100) : 0;
      bar.style.width = `${pct}%`;
    }, { passive: true });
  }

  function initReveals() {
    const els = document.querySelectorAll('.reveal, .reveal-scale');
    if (!els.length) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
  }

  function initTiltCards() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('.tilt-3d').forEach((card) => {
      if (card.dataset.tiltBound) return;
      card.dataset.tiltBound = '1';
      if (!card.querySelector('.tilt-glare')) {
        const g = document.createElement('div');
        g.className = 'tilt-glare';
        card.appendChild(g);
      }
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        const rotY = (x - 0.5) * 10;
        const rotX = (0.5 - y) * 10;
        card.style.transform = `perspective(950px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale3d(1.015,1.015,1.015)`;
        card.style.setProperty('--mx', `${x * 100}%`);
        card.style.setProperty('--my', `${y * 100}%`);
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = 'perspective(950px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)';
      });
    });
  }

  function initCounters() {
    const els = document.querySelectorAll('[data-count-to]');
    if (!els.length) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = Number(el.dataset.countTo || 0);
        const suffix = el.dataset.suffix || '';
        const decimals = Number(el.dataset.decimals || 0);
        const duration = 1350;
        const start = performance.now();
        function step(now) {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          const val = (target * eased).toFixed(decimals);
          el.textContent = val + suffix;
          if (t < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
        io.unobserve(el);
      });
    }, { threshold: 0.35 });
    els.forEach((el) => io.observe(el));
  }

  // Reusable Product Card template
  function productCardHtml(p) {
    const discountPct = p.original_price > p.price ? Math.round((1 - p.price / p.original_price) * 100) : 0;
    const payload = escapeHtml(JSON.stringify({
      id: p.id, slug: p.slug, name: p.name, price: p.price, image: p.image, category: p.category, colors: p.colors
    }));
    return `
      <article class="glass-card tilt-3d rounded-3xl overflow-hidden flex flex-col group">
        <a href="/product.html?slug=${encodeURIComponent(p.slug)}" class="relative block overflow-hidden bg-slate-950 aspect-[4/3]">
          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)} — ${escapeHtml(p.category)} Laptop" loading="lazy" width="600" height="450"
            class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"/>
          <div class="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent"></div>
          <div class="absolute top-3.5 left-3.5 flex flex-wrap gap-2">
            ${p.badge ? `<span class="badge-chip !bg-slate-950/80 backdrop-blur">${escapeHtml(p.badge)}</span>` : ''}
            ${discountPct > 0 ? `<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/90 text-slate-950">-${discountPct}%</span>` : ''}
          </div>
          <div class="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-xs text-slate-200">
            <span class="font-mono-tech uppercase tracking-wider text-cyan-300">${escapeHtml(p.category)}</span>
            <span class="flex items-center gap-1 font-semibold">★ ${Number(p.rating).toFixed(1)} <span class="text-slate-400">(${p.reviews_count})</span></span>
          </div>
        </a>
        <div class="p-5 flex-1 flex flex-col">
          <h3 class="font-display font-bold text-lg leading-snug">
            <a href="/product.html?slug=${encodeURIComponent(p.slug)}" class="hover:text-cyan-400 transition-colors">${escapeHtml(p.name)}</a>
          </h3>
          <p class="text-xs mt-1 line-clamp-2" style="color:var(--text-muted)">${escapeHtml(p.tagline || p.cpu)}</p>
          <div class="mt-3.5 flex flex-wrap gap-1.5 text-[11px]" style="color:var(--text-dim)">
            ${p.cpu && !p.cpu.startsWith('N/A') ? `<span class="px-2 py-0.5 rounded-md border" style="border-color:var(--border)">${escapeHtml(p.cpu.split('(')[0].trim())}</span>` : ''}
            ${p.ram ? `<span class="px-2 py-0.5 rounded-md border" style="border-color:var(--border)">${escapeHtml(p.ram.split(' ')[0])}</span>` : ''}
            ${p.weight ? `<span class="px-2 py-0.5 rounded-md border" style="border-color:var(--border)">${escapeHtml(p.weight)}</span>` : ''}
          </div>
          <div class="mt-auto pt-5 flex items-center justify-between gap-3">
            <div>
              <span class="font-display font-bold text-2xl">${formatPrice(p.price)}</span>
              ${p.original_price > p.price ? `<span class="text-xs line-through ml-1.5" style="color:var(--text-dim)">${formatPrice(p.original_price)}</span>` : ''}
            </div>
            <button type="button" data-add-prod='${payload}' onclick="AB.addToCart(JSON.parse(this.dataset.addProd))"
              class="btn-primary !py-2 !px-4 text-xs shrink-0">+ Add</button>
          </div>
        </div>
      </article>
    `;
  }

  // Initialization
  async function init() {
    applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
    renderHeader();
    renderFooter();
    ensureCartDrawer();
    initScrollProgress();
    initReveals();
    initTiltCards();
    initCounters();

    await fetchCurrentUser();
    updateAccountNav();
    await fetchCart();
    renderCookieBanner();
    window.dispatchEvent(new CustomEvent('ab:ready', { detail: { user: currentUser } }));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    formatPrice,
    escapeHtml,
    toast,
    toggleTheme,
    toggleMobileMenu,
    openCartDrawer,
    closeCartDrawer,
    addToCart,
    updateCartQty,
    removeCartItem,
    clearLocalCart,
    fetchCart,
    fetchCurrentUser,
    syncGuestCartIfNeeded,
    updateAccountNav,
    openCookieModal,
    saveCookieConsent,
    getCookieConsent,
    initReveals,
    initTiltCards,
    initCounters,
    productCardHtml,
    getUser: () => currentUser,
    setUser: (u) => { currentUser = u; updateAccountNav(); },
    getCart: () => cartItems,
    getCartSubtotal,
    brandLogoSvg
  };
})();
