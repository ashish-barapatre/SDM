/* AB Laptops — Shop Catalog Logic */
(function () {
  const params = new URLSearchParams(window.location.search);
  let activeCategory = params.get('category') || 'All';

  const searchInput = document.getElementById('shop-search');
  const sortSelect = document.getElementById('shop-sort');
  const maxPriceSelect = document.getElementById('shop-max-price');
  const grid = document.getElementById('shop-grid');
  const countEl = document.getElementById('shop-count');

  function updateCatStyles() {
    document.querySelectorAll('.shop-cat-btn').forEach((btn) => {
      const match = btn.dataset.cat.toLowerCase() === activeCategory.toLowerCase();
      btn.className = match
        ? 'shop-cat-btn px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer border-cyan-400 bg-cyan-400 text-slate-950 transition-all'
        : 'shop-cat-btn px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer border-slate-500/30 hover:border-cyan-400 transition-all';
    });
  }

  async function fetchProducts() {
    const q = new URLSearchParams();
    if (activeCategory && activeCategory !== 'All') q.set('category', activeCategory);
    if (searchInput.value.trim()) q.set('search', searchInput.value.trim());
    if (sortSelect.value && sortSelect.value !== 'featured') q.set('sort', sortSelect.value);
    if (maxPriceSelect.value) q.set('maxPrice', maxPriceSelect.value);

    grid.innerHTML = `
      <div class="glass-card rounded-3xl h-96 skeleton"></div>
      <div class="glass-card rounded-3xl h-96 skeleton"></div>
      <div class="glass-card rounded-3xl h-96 skeleton"></div>
    `;

    try {
      const res = await fetch('/api/products?' + q.toString());
      const data = await res.json();
      const list = data.products || [];
      countEl.textContent = list.length;
      if (!list.length) {
        grid.innerHTML = `
          <div class="col-span-full glass-card rounded-3xl py-16 text-center px-6">
            <h2 class="font-display font-bold text-xl mb-2">No laptops matched your filters</h2>
            <p class="text-sm mb-5" style="color:var(--text-muted)">Try clearing your search term or selecting a different category.</p>
            <button type="button" onclick="document.getElementById('shop-reset').click()" class="btn-primary text-sm">Reset Filters</button>
          </div>
        `;
        return;
      }
      grid.innerHTML = list.map((p) => AB.productCardHtml(p)).join('');
      AB.initTiltCards();
    } catch {
      grid.innerHTML = '<p class="col-span-full text-center py-12 text-rose-400">Failed to load catalog.</p>';
    }
  }

  let debounce;
  document.addEventListener('DOMContentLoaded', () => {
    if (params.get('search')) searchInput.value = params.get('search');
    updateCatStyles();
    fetchProducts();

    document.querySelectorAll('.shop-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.cat;
        updateCatStyles();
        fetchProducts();
      });
    });

    searchInput.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(fetchProducts, 240);
    });
    sortSelect.addEventListener('change', fetchProducts);
    maxPriceSelect.addEventListener('change', fetchProducts);

    document.getElementById('shop-reset').addEventListener('click', () => {
      activeCategory = 'All';
      searchInput.value = '';
      sortSelect.value = 'featured';
      maxPriceSelect.value = '';
      updateCatStyles();
      fetchProducts();
    });
  });
})();
