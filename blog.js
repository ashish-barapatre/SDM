/* AB Laptops — Blog Hub Filtering */
(function () {
  let activeCat = 'All';

  async function loadBlogs() {
    const q = new URLSearchParams();
    if (activeCat !== 'All') q.set('category', activeCat);
    const search = document.getElementById('blog-search');
    if (search && search.value.trim()) q.set('search', search.value.trim());

    const res = await fetch('/api/blogs?' + q.toString());
    if (!res.ok) return;
    const data = await res.json();
    const grid = document.getElementById('blog-grid');
    if (!grid) return;

    if (!data.blogs.length) {
      grid.innerHTML = '<div class="col-span-full glass-card rounded-3xl p-12 text-center text-sm" style="color:var(--text-muted)">No articles match your search.</div>';
      return;
    }

    grid.innerHTML = data.blogs.map((b) => `
      <article class="glass-card rounded-3xl overflow-hidden flex flex-col group">
        <a href="/blog/${encodeURIComponent(b.slug)}.html" class="block aspect-[16/10] overflow-hidden bg-slate-950">
          <img src="${AB.escapeHtml(b.cover_image)}" alt="${AB.escapeHtml(b.title)}" loading="lazy" width="640" height="400"
            class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"/>
        </a>
        <div class="p-6 flex-1 flex flex-col">
          <div class="flex items-center gap-2 text-[11px] font-mono-tech uppercase tracking-wider text-cyan-400 mb-2">
            <span>${AB.escapeHtml(b.category)}</span>
            <span class="opacity-40">•</span>
            <span style="color:var(--text-dim)">${AB.escapeHtml(b.read_time)}</span>
          </div>
          <h2 class="font-display font-bold text-lg leading-snug mb-2">
            <a href="/blog/${encodeURIComponent(b.slug)}.html" class="hover:text-cyan-400 transition-colors">${AB.escapeHtml(b.title)}</a>
          </h2>
          <p class="text-sm line-clamp-3 mb-5" style="color:var(--text-muted)">${AB.escapeHtml(b.excerpt)}</p>
          <div class="mt-auto pt-3 border-t flex items-center justify-between text-xs" style="border-color:var(--border)">
            <span style="color:var(--text-dim)">${AB.escapeHtml(b.author)} • ${AB.escapeHtml((b.published_at || '').slice(0, 10))}</span>
            <a href="/blog/${encodeURIComponent(b.slug)}.html" class="text-cyan-400 font-semibold hover:underline">Read →</a>
          </div>
        </div>
      </article>
    `).join('');
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadBlogs();
    document.querySelectorAll('.blog-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCat = btn.dataset.cat;
        document.querySelectorAll('.blog-cat-btn').forEach((b) => {
          b.className = b === btn
            ? 'blog-cat-btn px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer border-cyan-400 bg-cyan-400 text-slate-950'
            : 'blog-cat-btn px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer border-slate-500/30 hover:border-cyan-400';
        });
        loadBlogs();
      });
    });
    const search = document.getElementById('blog-search');
    let timer;
    if (search) {
      search.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(loadBlogs, 240);
      });
    }
  });
})();
