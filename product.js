/* AB Laptops — Product Detail Page Logic + Dynamic SEO JSON-LD */
(function () {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('slug') || 'ab-apex-16-pro-oled';
  let currentProduct = null;
  let selectedColor = '';

  function updateSeoTags(p) {
    document.title = p.seo_title || `${p.name} | AB Laptops`;
    const setMeta = (name, val) => {
      let el = document.querySelector(`meta[name="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.name = name;
        document.head.appendChild(el);
      }
      el.content = val;
    };
    setMeta('description', p.seo_desc || p.description);
    setMeta('keywords', p.seo_keywords || `AB Laptops, ${p.name}, ${p.category}`);

    const ld = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      image: [window.location.origin + p.image],
      description: p.description,
      brand: { '@type': 'Brand', name: 'AB Laptops' },
      sku: p.slug.toUpperCase(),
      offers: {
        '@type': 'Offer',
        priceCurrency: 'USD',
        price: p.price,
        availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: window.location.href
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: p.rating,
        reviewCount: Math.max(1, p.reviews_count)
      }
    };
    const old = document.getElementById('ab-product-jsonld');
    if (old) old.remove();
    const s = document.createElement('script');
    s.id = 'ab-product-jsonld';
    s.type = 'application/ld+json';
    s.textContent = JSON.stringify(ld);
    document.head.appendChild(s);
  }

  function renderReviews(reviews) {
    const list = document.getElementById('reviews-list');
    if (!reviews || !reviews.length) {
      list.innerHTML = '<div class="glass-card rounded-2xl p-6 text-sm" style="color:var(--text-muted)">No reviews yet — be the first to review this laptop!</div>';
      return;
    }
    list.innerHTML = reviews.map((r) => `
      <div class="glass-card rounded-2xl p-5">
        <div class="flex items-center justify-between mb-2">
          <p class="font-display font-semibold text-sm">${AB.escapeHtml(r.user_name)}</p>
          <span class="text-amber-400 text-xs">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
        </div>
        <p class="text-sm leading-relaxed" style="color:var(--text-muted)">${AB.escapeHtml(r.comment)}</p>
        <p class="text-[11px] mt-2" style="color:var(--text-dim)">Verified AB Owner • ${AB.escapeHtml((r.created_at || '').slice(0, 10))}</p>
      </div>
    `).join('');
  }

  async function load() {
    const container = document.getElementById('product-container');
    try {
      const res = await fetch('/api/products/' + encodeURIComponent(slug));
      if (!res.ok) throw new Error('Not found');
      const data = await res.json();
      const p = data.product;
      currentProduct = p;
      selectedColor = (p.colors && p.colors[0]) || 'Obsidian Black';

      document.getElementById('prod-breadcrumb').textContent = p.name;
      updateSeoTags(p);

      const gallery = Array.isArray(p.gallery) && p.gallery.length ? p.gallery : [p.image];
      const discount = p.original_price > p.price ? Math.round((1 - p.price / p.original_price) * 100) : 0;

      container.innerHTML = `
        <div class="grid lg:grid-cols-12 gap-10 items-start">
          <div class="lg:col-span-7 space-y-4">
            <div class="glass-card rounded-3xl overflow-hidden bg-slate-950 aspect-[4/3]">
              <img id="main-prod-img" src="${AB.escapeHtml(gallery[0])}" alt="${AB.escapeHtml(p.name)}" class="w-full h-full object-cover"/>
            </div>
            ${gallery.length > 1 ? `
              <div class="flex gap-3">
                ${gallery.map((img, i) => `
                  <button type="button" onclick="document.getElementById('main-prod-img').src='${AB.escapeHtml(img)}'" class="w-24 h-20 rounded-2xl overflow-hidden border ${i === 0 ? 'border-cyan-400' : 'border-slate-500/30'} hover:border-cyan-400 cursor-pointer bg-slate-950">
                    <img src="${AB.escapeHtml(img)}" alt="${AB.escapeHtml(p.name)} view ${i + 1}" class="w-full h-full object-cover"/>
                  </button>
                `).join('')}
              </div>
            ` : ''}
          </div>

          <div class="lg:col-span-5 space-y-6">
            <div>
              <div class="flex flex-wrap items-center gap-2 mb-3">
                <span class="badge-chip">${AB.escapeHtml(p.category)}</span>
                ${p.badge ? `<span class="badge-chip !border-indigo-400/40 !text-indigo-300 !bg-indigo-500/15">${AB.escapeHtml(p.badge)}</span>` : ''}
                ${p.stock > 0 ? `<span class="text-xs text-emerald-400 font-semibold">● In Stock (${p.stock} left)</span>` : `<span class="text-xs text-rose-400 font-semibold">Out of Stock</span>`}
              </div>
              <h1 class="font-display font-bold text-3xl sm:text-4xl tracking-tight">${AB.escapeHtml(p.name)}</h1>
              <p class="mt-2 text-sm sm:text-base" style="color:var(--text-muted)">${AB.escapeHtml(p.tagline)}</p>
              <div class="mt-3 flex items-center gap-2 text-sm">
                <span class="text-amber-400 font-bold">★ ${Number(p.rating).toFixed(1)}</span>
                <span style="color:var(--text-dim)">(${p.reviews_count} verified reviews)</span>
              </div>
            </div>

            <div class="flex items-baseline gap-3">
              <span class="font-display font-bold text-4xl text-gradient">${AB.formatPrice(p.price)}</span>
              ${p.original_price > p.price ? `<span class="text-lg line-through" style="color:var(--text-dim)">${AB.formatPrice(p.original_price)}</span>` : ''}
              ${discount > 0 ? `<span class="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold">Save ${discount}%</span>` : ''}
            </div>

            <p class="text-sm leading-relaxed" style="color:var(--text-muted)">${AB.escapeHtml(p.description)}</p>

            <div>
              <p class="text-xs font-semibold uppercase tracking-wider mb-2.5" style="color:var(--text-dim)">Finish: <span id="selected-color-label" style="color:var(--text)">${AB.escapeHtml(selectedColor)}</span></p>
              <div class="flex flex-wrap gap-2">
                ${(p.colors || ['Obsidian Black']).map((c, idx) => `
                  <button type="button" data-color="${AB.escapeHtml(c)}" class="color-btn px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer ${idx === 0 ? 'border-cyan-400 bg-cyan-400/15 text-cyan-300' : 'border-slate-500/30 hover:border-cyan-400'}">${AB.escapeHtml(c)}</button>
                `).join('')}
              </div>
            </div>

            <div class="flex flex-wrap gap-3 pt-2">
              <button type="button" id="btn-add-cart" ${p.stock <= 0 ? 'disabled' : ''} class="btn-primary flex-1 min-w-[180px]">Add to Cart</button>
              <button type="button" id="btn-buy-now" ${p.stock <= 0 ? 'disabled' : ''} class="btn-ghost flex-1 min-w-[140px]">Buy Now →</button>
              <button type="button" id="btn-wishlist" title="Save to Wishlist" aria-label="Save to Wishlist" class="btn-ghost !px-4">♡</button>
            </div>

            <div class="grid grid-cols-3 gap-3 pt-2 text-center text-[11px]" style="color:var(--text-muted)">
              <div class="glass-card rounded-2xl p-3">🚚 Free Express $999+</div>
              <div class="glass-card rounded-2xl p-3">🛡 2-Year Warranty</div>
              <div class="glass-card rounded-2xl p-3">↩ 30-Day Returns</div>
            </div>
          </div>
        </div>

        <!-- Hardware Specifications Table -->
        <section class="mt-16 glass-card rounded-3xl p-6 sm:p-8">
          <h2 class="font-display font-bold text-2xl mb-6">Full Technical Specifications</h2>
          <div class="grid sm:grid-cols-2 gap-x-10 gap-y-4 text-sm">
            ${[
              ['Processor (CPU / NPU)', p.cpu],
              ['Graphics (GPU)', p.gpu],
              ['Memory (RAM)', p.ram],
              ['Storage', p.storage],
              ['Display', p.display],
              ['Battery & Charging', p.battery],
              ['Weight', p.weight],
              ['Operating System', p.os],
              ['I/O Ports', p.ports],
              ['Warranty', '2-Year AB Direct Hardware Care']
            ].map(([label, val]) => `
              <div class="flex flex-col sm:flex-row sm:justify-between gap-1 py-3 border-b" style="border-color:var(--border)">
                <span class="font-medium shrink-0" style="color:var(--text-dim)">${AB.escapeHtml(label)}</span>
                <span class="font-semibold sm:text-right">${AB.escapeHtml(val || '—')}</span>
              </div>
            `).join('')}
          </div>
        </section>
      `;

      // Bind color selector
      document.querySelectorAll('.color-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedColor = btn.dataset.color;
          document.getElementById('selected-color-label').textContent = selectedColor;
          document.querySelectorAll('.color-btn').forEach((b) => {
            b.className = 'color-btn px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer border-slate-500/30 hover:border-cyan-400';
          });
          btn.className = 'color-btn px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer border-cyan-400 bg-cyan-400/15 text-cyan-300';
        });
      });

      document.getElementById('btn-add-cart').addEventListener('click', () => AB.addToCart(p, 1, selectedColor));
      document.getElementById('btn-buy-now').addEventListener('click', async () => {
        await AB.addToCart(p, 1, selectedColor);
        window.location.href = '/checkout.html';
      });
      document.getElementById('btn-wishlist').addEventListener('click', async () => {
        if (!AB.getUser()) {
          AB.toast('Please sign in to save items to your wishlist.', 'info');
          window.location.href = '/account.html';
          return;
        }
        const r = await fetch('/api/wishlist/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ product_id: p.id })
        });
        const d = await r.json();
        document.getElementById('btn-wishlist').textContent = d.saved ? '♥' : '♡';
        AB.toast(d.message, 'success');
      });

      renderReviews(data.reviews);
      document.getElementById('related-grid').innerHTML = (data.related || []).map((rp) => AB.productCardHtml(rp)).join('');
      AB.initTiltCards();
    } catch {
      container.innerHTML = `<div class="glass-card rounded-3xl p-12 text-center"><h1 class="font-display font-bold text-2xl mb-3">Product Not Found</h1><a href="/shop.html" class="btn-primary">Back to Store</a></div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    load();
    document.getElementById('review-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentProduct) return;
      const res = await fetch(`/api/products/${currentProduct.id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_name: document.getElementById('rev-name').value.trim(),
          rating: Number(document.getElementById('rev-rating').value),
          comment: document.getElementById('rev-comment').value.trim()
        })
      });
      const d = await res.json();
      if (res.ok) {
        AB.toast(d.message, 'success');
        e.target.reset();
        load();
      } else {
        AB.toast(d.error || 'Could not submit review.', 'error');
      }
    });
  });
})();
