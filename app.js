// Shared AB Platform Utilities, Navbar, Footer, Cart, Compare, Wishlist & Auth

window.AB = (() => {
  const TOKEN_KEY = 'ab_user_token';
  const USER_KEY = 'ab_user_info';
  const GUEST_CART_KEY = 'ab_guest_cart';
  const COMPARE_KEY = 'ab_compare_ids';
  const RECENT_KEY = 'ab_recent_ids';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function getUser() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function setAuth(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  async function api(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    const token = getToken();
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function formatPrice(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(Number(amount || 0));
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(message, type = 'success') {
    let container = document.getElementById('ab-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'ab-toast-container';
      container.className = 'fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm';
      document.body.appendChild(container);
    }

    const colors = {
      success: 'bg-slate-900 text-white border-blue-500/50',
      error: 'bg-red-600 text-white border-red-400',
      info: 'bg-blue-600 text-white border-blue-400',
    };

    const el = document.createElement('div');
    el.className = `toast-enter flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl text-sm font-medium ${colors[type] || colors.success}`;
    el.innerHTML = `
      <span class="w-2 h-2 rounded-full ${type === 'error' ? 'bg-white' : 'bg-blue-400'} shrink-0"></span>
      <span>${escapeHtml(message)}</span>
    `;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  // Guest & Authenticated Cart
  function getGuestCart() {
    try {
      return JSON.parse(localStorage.getItem(GUEST_CART_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function setGuestCart(items) {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  }

  async function syncGuestCartOnLogin() {
    const guest = getGuestCart();
    if (guest.length > 0 && getToken()) {
      try {
        await api('/api/cart/sync', {
          method: 'POST',
          body: JSON.stringify({ items: guest }),
        });
        localStorage.removeItem(GUEST_CART_KEY);
      } catch (e) {
        console.warn('Cart sync skipped:', e.message);
      }
    }
  }

  async function getCartCount() {
    if (getToken()) {
      try {
        const data = await api('/api/cart');
        return data.summary.itemCount || 0;
      } catch {
        return 0;
      }
    }
    return getGuestCart().reduce((sum, i) => sum + (Number(i.quantity) || 1), 0);
  }

  async function updateCartBadge() {
    const count = await getCartCount();
    document.querySelectorAll('[data-cart-badge]').forEach((el) => {
      el.textContent = count;
      el.classList.toggle('hidden', count === 0);
    });
  }

  async function addToCart(productId, quantity = 1, goToCheckout = false) {
    if (getToken()) {
      try {
        const data = await api('/api/cart', {
          method: 'POST',
          body: JSON.stringify({ product_id: Number(productId), quantity: Number(quantity) }),
        });
        await updateCartBadge();
        if (goToCheckout) {
          window.location.href = '/checkout';
          return;
        }
        toast(data.message || 'Added to cart!');
      } catch (err) {
        toast(err.message, 'error');
      }
      return;
    }

    // Guest cart fallback
    const cart = getGuestCart();
    const existing = cart.find((i) => Number(i.product_id) === Number(productId));
    if (existing) {
      existing.quantity += Number(quantity);
    } else {
      cart.push({ product_id: Number(productId), quantity: Number(quantity) });
    }
    setGuestCart(cart);
    await updateCartBadge();
    if (goToCheckout) {
      window.location.href = '/account?redirect=/checkout';
      return;
    }
    toast('Added to cart!');
  }

  // Compare helpers
  function getCompareIds() {
    try {
      return JSON.parse(localStorage.getItem(COMPARE_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function toggleCompare(productId) {
    const id = Number(productId);
    let ids = getCompareIds();
    if (ids.includes(id)) {
      ids = ids.filter((x) => x !== id);
      localStorage.setItem(COMPARE_KEY, JSON.stringify(ids));
      updateCompareUI();
      toast('Removed from comparison.', 'info');
      return false;
    }
    if (ids.length >= 4) {
      toast('You can compare up to 4 laptops at a time.', 'error');
      return false;
    }
    ids.push(id);
    localStorage.setItem(COMPARE_KEY, JSON.stringify(ids));
    updateCompareUI();
    toast('Added to comparison!');
    return true;
  }

  function updateCompareUI() {
    const ids = getCompareIds();
    document.querySelectorAll('[data-compare-badge]').forEach((el) => {
      el.textContent = ids.length;
      el.classList.toggle('hidden', ids.length === 0);
    });
    document.querySelectorAll('[data-compare-btn]').forEach((btn) => {
      const pid = Number(btn.getAttribute('data-compare-btn'));
      const active = ids.includes(pid);
      btn.classList.toggle('bg-blue-600', active);
      btn.classList.toggle('text-white', active);
      btn.classList.toggle('border-blue-600', active);
    });
  }

  // Recently Viewed
  function trackRecentlyViewed(productId) {
    const id = Number(productId);
    let ids = [];
    try {
      ids = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    } catch {
      ids = [];
    }
    ids = [id, ...ids.filter((x) => x !== id)].slice(0, 6);
    localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
  }

  function getRecentlyViewedIds() {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    } catch {
      return [];
    }
  }

  async function toggleWishlist(productId) {
    if (!getToken()) {
      toast('Please log in to save laptops to your wishlist.', 'info');
      setTimeout(() => {
        window.location.href = `/account?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      }, 800);
      return;
    }
    try {
      const data = await api('/api/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ product_id: Number(productId) }),
      });
      toast(data.message);
      return data.wishlisted;
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function renderProductCard(p) {
    const inCompare = getCompareIds().includes(Number(p.id));
    const discountBadge = p.discount_percent > 0
      ? `<span class="absolute top-3 left-3 bg-blue-600 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow">-${p.discount_percent}%</span>`
      : '';
    const stockBadge = p.stock <= 0
      ? `<span class="absolute top-3 right-3 bg-red-600 text-white text-xs font-semibold px-2.5 py-1 rounded-full">Out of Stock</span>`
      : '';

    return `
      <div class="ab-card bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
        <div class="relative bg-slate-100 aspect-[16/10] overflow-hidden group">
          <a href="/product?id=${p.id}" class="block w-full h-full">
            <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" class="w-full h-full object-cover" loading="lazy" />
          </a>
          ${discountBadge}
          ${stockBadge}
          <div class="absolute bottom-3 right-3 flex gap-1.5 opacity-95">
            <button onclick="AB.toggleWishlist(${p.id})" title="Save to Wishlist" class="w-9 h-9 rounded-full bg-white/95 hover:bg-slate-900 hover:text-white text-slate-700 flex items-center justify-center shadow transition">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>
            </button>
            <button data-compare-btn="${p.id}" onclick="AB.toggleCompare(${p.id})" title="Compare Laptop" class="w-9 h-9 rounded-full border ${inCompare ? 'bg-blue-600 text-white border-blue-600' : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-slate-900 hover:text-white'} flex items-center justify-center shadow transition">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
            </button>
          </div>
        </div>
        <div class="p-5 flex-1 flex flex-col">
          <div class="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-blue-600 mb-1">
            <span>${escapeHtml(p.brand_name)}</span>
            <span class="text-amber-500 flex items-center gap-1">★ ${Number(p.rating_avg || 4.8).toFixed(1)}</span>
          </div>
          <a href="/product?id=${p.id}" class="font-display font-bold text-slate-900 text-lg leading-snug hover:text-blue-600 transition line-clamp-1">${escapeHtml(p.name)}</a>
          <p class="text-xs text-slate-500 mt-1 line-clamp-1">${escapeHtml(p.processor)} • ${escapeHtml(p.ram)} • ${escapeHtml(p.storage)}</p>
          <p class="text-xs text-slate-500 line-clamp-1">${escapeHtml(p.graphics)}</p>
          <div class="mt-auto pt-4 flex items-end justify-between border-t border-slate-100">
            <div>
              <span class="font-display font-bold text-xl text-slate-900">${formatPrice(p.price)}</span>
              ${p.original_price > p.price ? `<span class="text-xs text-slate-400 line-through ml-1.5">${formatPrice(p.original_price)}</span>` : ''}
            </div>
            <div class="flex gap-2">
              <button onclick="AB.addToCart(${p.id}, 1)" ${p.stock <= 0 ? 'disabled' : ''} class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-blue-600 disabled:bg-slate-300 text-white text-xs font-semibold transition">
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderNavbar(activePath = '') {
    const header = document.getElementById('ab-navbar');
    if (!header) return;
    const user = getUser();
    const path = activePath || window.location.pathname;

    const navLink = (href, label) => {
      const isActive = path === href || (href !== '/' && path.startsWith(href));
      return `<a href="${href}" class="text-sm font-medium transition ${isActive ? 'text-blue-400' : 'text-slate-300 hover:text-white'}">${label}</a>`;
    };

    header.innerHTML = `
      <nav class="sticky top-0 z-40 bg-[#06090f]/95 backdrop-blur-md border-b border-slate-800/80 text-white">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex items-center justify-between h-16">
            <div class="flex items-center gap-8">
              <a href="/" class="ab-logo-mark">
                <span class="ab-logo-glyph">AB</span>
                <div class="hidden sm:flex flex-col leading-none">
                  <span class="font-display font-bold text-sm tracking-wide text-white">AB LAPTOPS</span>
                  <span class="text-[10px] text-blue-400 tracking-wider uppercase">Tech • Perf • Innov</span>
                </div>
              </a>
              <div class="hidden lg:flex items-center gap-6">
                ${navLink('/', 'Home')}
                ${navLink('/shop', 'Shop')}
                ${navLink('/shop?view=categories', 'Categories')}
                ${navLink('/compare', 'Compare')}
                ${navLink('/about', 'About Us')}
                ${navLink('/contact', 'Contact')}
              </div>
            </div>

            <div class="flex items-center gap-3">
              <a href="/compare" class="relative p-2 text-slate-300 hover:text-white transition" title="Compare Laptops">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
                <span data-compare-badge class="hidden absolute -top-0.5 -right-0.5 bg-blue-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">0</span>
              </a>

              <a href="/cart" class="relative p-2 text-slate-300 hover:text-white transition" title="Shopping Cart">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"/></svg>
                <span data-cart-badge class="hidden absolute -top-0.5 -right-0.5 bg-blue-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">0</span>
              </a>

              ${user ? `
                <a href="/account" class="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white transition">
                  <span class="w-2 h-2 rounded-full bg-blue-400"></span>
                  <span>${escapeHtml(user.name.split(' ')[0])}</span>
                </a>
              ` : `
                <div class="hidden sm:flex items-center gap-2">
                  <a href="/account" class="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-200 hover:text-white transition">Login</a>
                  <a href="/account?mode=register" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition shadow-lg shadow-blue-600/25">Register</a>
                </div>
              `}

              <button id="ab-mobile-menu-btn" class="lg:hidden p-2 text-slate-300 hover:text-white">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/></svg>
              </button>
            </div>
          </div>
        </div>

        <div id="ab-mobile-menu" class="hidden lg:hidden border-t border-slate-800 bg-[#080c14] px-4 py-4 space-y-2">
          <a href="/" class="block py-2 text-sm text-slate-200 hover:text-blue-400">Home</a>
          <a href="/shop" class="block py-2 text-sm text-slate-200 hover:text-blue-400">Shop Laptops</a>
          <a href="/shop?view=categories" class="block py-2 text-sm text-slate-200 hover:text-blue-400">Categories</a>
          <a href="/compare" class="block py-2 text-sm text-slate-200 hover:text-blue-400">Compare Laptops</a>
          <a href="/about" class="block py-2 text-sm text-slate-200 hover:text-blue-400">About Us</a>
          <a href="/contact" class="block py-2 text-sm text-slate-200 hover:text-blue-400">Contact</a>
          <a href="/account" class="block py-2 text-sm font-semibold text-blue-400">${user ? 'My Account' : 'Login / Register'}</a>
        </div>
      </nav>
    `;

    const mobileBtn = document.getElementById('ab-mobile-menu-btn');
    const mobileMenu = document.getElementById('ab-mobile-menu');
    if (mobileBtn && mobileMenu) {
      mobileBtn.addEventListener('click', () => mobileMenu.classList.toggle('hidden'));
    }

    updateCartBadge();
    updateCompareUI();
  }

  function renderFooter() {
    const footer = document.getElementById('ab-footer');
    if (!footer) return;

    footer.innerHTML = `
      <footer class="bg-[#06090f] text-slate-300 border-t border-slate-800 mt-20">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div>
              <a href="/" class="ab-logo-mark mb-4">
                <span class="ab-logo-glyph">AB</span>
                <span class="font-display font-bold text-lg text-white">AB LAPTOPS</span>
              </a>
              <p class="text-blue-400 text-xs font-semibold uppercase tracking-widest mb-3">Technology. Performance. Innovation.</p>
              <p class="text-sm text-slate-400 leading-relaxed">Your destination for precision-engineered laptops across gaming, business, creative workstations, and everyday productivity.</p>
            </div>

            <div>
              <h4 class="font-display font-bold text-white mb-4">Categories</h4>
              <ul class="space-y-2.5 text-sm text-slate-400">
                <li><a href="/shop?category=gaming-laptops" class="hover:text-blue-400 transition">Gaming Laptops</a></li>
                <li><a href="/shop?category=business-laptops" class="hover:text-blue-400 transition">Business Laptops</a></li>
                <li><a href="/shop?category=ultrabooks" class="hover:text-blue-400 transition">Ultrabooks</a></li>
                <li><a href="/shop?category=professional-laptops" class="hover:text-blue-400 transition">Professional Workstations</a></li>
                <li><a href="/shop?category=student-laptops" class="hover:text-blue-400 transition">Student & Budget</a></li>
              </ul>
            </div>

            <div>
              <h4 class="font-display font-bold text-white mb-4">Company & Support</h4>
              <ul class="space-y-2.5 text-sm text-slate-400">
                <li><a href="/about" class="hover:text-blue-400 transition">About Us</a></li>
                <li><a href="/contact" class="hover:text-blue-400 transition">Contact Support</a></li>
                <li><a href="/compare" class="hover:text-blue-400 transition">Laptop Comparison</a></li>
                <li><a href="/privacy" class="hover:text-blue-400 transition">Privacy Policy</a></li>
                <li><a href="/terms" class="hover:text-blue-400 transition">Terms & Conditions</a></li>
                <li><a href="/admin" class="text-slate-500 hover:text-blue-400 transition">Admin Portal</a></li>
              </ul>
            </div>

            <div>
              <h4 class="font-display font-bold text-white mb-4">Stay Updated</h4>
              <p class="text-sm text-slate-400 mb-3">Get notified on new silicon releases and flash deals.</p>
              <form id="ab-footer-newsletter" class="flex gap-2">
                <input type="email" required placeholder="Enter your email" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" />
                <button type="submit" class="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition shrink-0">Join</button>
              </form>
            </div>
          </div>

          <div class="border-t border-slate-800/80 mt-12 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>© ${new Date().getFullYear()} AB Laptops. All rights reserved. Technology. Performance. Innovation.</p>
            <div class="flex items-center gap-4">
              <span>Apple • Dell • HP • Lenovo • ASUS • Acer • MSI</span>
            </div>
          </div>
        </div>
      </footer>
    `;

    const form = document.getElementById('ab-footer-newsletter');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = form.querySelector('input').value;
        try {
          const data = await api('/api/misc/newsletter', {
            method: 'POST',
            body: JSON.stringify({ email }),
          });
          toast(data.message);
          form.reset();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderNavbar();
    renderFooter();
  });

  return {
    api,
    getToken,
    getUser,
    setAuth,
    clearAuth,
    formatPrice,
    escapeHtml,
    toast,
    getGuestCart,
    setGuestCart,
    syncGuestCartOnLogin,
    updateCartBadge,
    addToCart,
    getCompareIds,
    toggleCompare,
    updateCompareUI,
    trackRecentlyViewed,
    getRecentlyViewedIds,
    toggleWishlist,
    renderProductCard,
    renderNavbar,
    renderFooter,
  };
})();
