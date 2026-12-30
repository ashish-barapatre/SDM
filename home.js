/* AB Laptops — Home Page Logic & Hero Particle Canvas */
(function () {
  function initHeroCanvas() {
    const canvas = document.getElementById('hero-canvas');
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    let w, h, particles;

    function resize() {
      w = canvas.width = canvas.offsetWidth;
      h = canvas.height = canvas.offsetHeight;
      const count = Math.min(46, Math.floor((w * h) / 22000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: Math.random() * 1.8 + 0.8
      }));
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 229, 255, 0.55)';
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 130) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(0, 229, 255, ${(1 - dist / 130) * 0.16})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      requestAnimationFrame(draw);
    }

    resize();
    draw();
    window.addEventListener('resize', resize);
  }

  async function loadProducts(category = 'All') {
    const grid = document.getElementById('home-products-grid');
    if (!grid) return;
    const url = category === 'All'
      ? '/api/products?featured=true'
      : `/api/products?category=${encodeURIComponent(category)}`;
    try {
      const res = await fetch(url);
      const data = await res.json();
      const list = (data.products || []).slice(0, 6);
      if (!list.length) {
        grid.innerHTML = '<p class="col-span-full text-center py-12 text-slate-400">No laptops found in this category yet.</p>';
        return;
      }
      grid.innerHTML = list.map((p) => AB.productCardHtml(p)).join('');
      AB.initTiltCards();
    } catch {
      grid.innerHTML = '<p class="col-span-full text-center py-12 text-rose-400">Unable to load products right now.</p>';
    }
  }

  async function loadBlogs() {
    const grid = document.getElementById('home-blogs-grid');
    if (!grid) return;
    try {
      const res = await fetch('/api/blogs?featured=true');
      const data = await res.json();
      const list = (data.blogs || []).slice(0, 3);
      grid.innerHTML = list.map((b) => `
        <article class="glass-card rounded-3xl overflow-hidden flex flex-col group reveal in-view">
          <a href="/blog/${encodeURIComponent(b.slug)}.html" class="block aspect-[16/10] overflow-hidden bg-slate-950">
            <img src="${AB.escapeHtml(b.cover_image)}" alt="${AB.escapeHtml(b.title)}" loading="lazy" width="640" height="400"
              class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"/>
          </a>
          <div class="p-6 flex-1 flex flex-col">
            <div class="flex items-center gap-2 text-[11px] font-mono-tech uppercase tracking-wider text-cyan-400 mb-2">
              <span>${AB.escapeHtml(b.category)}</span>
              <span class="opacity-50">•</span>
              <span style="color:var(--text-dim)">${AB.escapeHtml(b.read_time)}</span>
            </div>
            <h3 class="font-display font-bold text-lg leading-snug mb-2">
              <a href="/blog/${encodeURIComponent(b.slug)}.html" class="hover:text-cyan-400 transition-colors">${AB.escapeHtml(b.title)}</a>
            </h3>
            <p class="text-sm line-clamp-2 mb-5" style="color:var(--text-muted)">${AB.escapeHtml(b.excerpt)}</p>
            <div class="mt-auto flex items-center justify-between text-xs pt-3 border-t" style="border-color:var(--border)">
              <span style="color:var(--text-dim)">By ${AB.escapeHtml(b.author)}</span>
              <a href="/blog/${encodeURIComponent(b.slug)}.html" class="text-cyan-400 font-semibold hover:underline">Read Guide →</a>
            </div>
          </div>
        </article>
      `).join('');
    } catch {}
  }

  function initFaq() {
    document.querySelectorAll('.faq-trigger').forEach((btn) => {
      btn.addEventListener('click', () => {
        const body = btn.nextElementSibling;
        const icon = btn.querySelector('.faq-icon');
        const isOpen = !body.classList.contains('hidden');
        document.querySelectorAll('.faq-body').forEach((b) => b.classList.add('hidden'));
        document.querySelectorAll('.faq-icon').forEach((i) => (i.style.transform = 'rotate(0deg)'));
        if (!isOpen) {
          body.classList.remove('hidden');
          icon.style.transform = 'rotate(45deg)';
        }
      });
    });
  }

  function initCategoryTabs() {
    document.querySelectorAll('.home-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.home-cat-btn').forEach((b) => {
          b.className = 'home-cat-btn px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold border transition-all cursor-pointer border-slate-500/30 hover:border-cyan-400';
        });
        btn.className = 'home-cat-btn px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold border transition-all cursor-pointer border-cyan-400 bg-cyan-400 text-slate-950';
        loadProducts(btn.dataset.cat);
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initHeroCanvas();
    initCategoryTabs();
    initFaq();
    loadProducts('All');
    loadBlogs();
  });
})();
