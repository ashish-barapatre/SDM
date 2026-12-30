/* AB Laptops — Admin Console CRUD Engine */
(function () {
  function showTab(tab) {
    document.querySelectorAll('.adm-panel').forEach((p) => p.classList.add('hidden'));
    document.getElementById(`panel-${tab}`).classList.remove('hidden');
    document.querySelectorAll('.adm-tab').forEach((b) => {
      b.className = b.dataset.tab === tab
        ? 'adm-tab px-4 py-2 rounded-full text-xs font-semibold bg-cyan-400 text-slate-950 cursor-pointer'
        : 'adm-tab px-4 py-2 rounded-full text-xs font-semibold border border-slate-500/30 hover:border-cyan-400 cursor-pointer';
    });
    if (tab === 'overview') loadOverview();
    if (tab === 'products') loadProducts();
    if (tab === 'orders') loadOrders();
    if (tab === 'users') loadUsers();
    if (tab === 'blogs') loadBlogs();
    if (tab === 'messages') loadMessages();
  }

  async function loadOverview() {
    const res = await fetch('/api/admin/stats');
    if (!res.ok) return;
    const d = await res.json();
    const s = d.stats;
    document.getElementById('adm-kpis').innerHTML = [
      ['Total Revenue', AB.formatPrice(s.totalRevenue), 'text-emerald-400'],
      ['Total Orders', s.orderCount, 'text-cyan-400'],
      ['Catalog Products', s.productCount, 'text-sky-400'],
      ['Registered Users', s.userCount, 'text-indigo-400']
    ].map(([label, val, cls]) => `
      <div class="glass-card rounded-3xl p-5">
        <p class="text-xs font-medium" style="color:var(--text-dim)">${label}</p>
        <p class="font-display font-bold text-2xl sm:text-3xl mt-1 ${cls}">${val}</p>
      </div>
    `).join('');

    document.getElementById('panel-overview').innerHTML = `
      <div class="glass-card rounded-3xl p-6 space-y-4">
        <h2 class="font-display font-bold text-lg">Recent Orders</h2>
        <div class="space-y-2.5 text-sm">
          ${d.recentOrders.map((o) => `
            <div class="flex items-center justify-between p-3 rounded-2xl border" style="border-color:var(--border)">
              <div>
                <p class="font-mono-tech text-xs font-bold text-cyan-400">${AB.escapeHtml(o.order_number)}</p>
                <p class="text-xs" style="color:var(--text-muted)">${AB.escapeHtml(o.customer_name)} • ${AB.escapeHtml(o.status)}</p>
              </div>
              <span class="font-display font-bold">${AB.formatPrice(o.total)}</span>
            </div>
          `).join('') || '<p class="text-xs text-slate-400">No orders yet.</p>'}
        </div>
      </div>
      <div class="space-y-6">
        <div class="glass-card rounded-3xl p-6 space-y-3">
          <h2 class="font-display font-bold text-lg">SEO &amp; Compliance Pulse</h2>
          <div class="grid grid-cols-2 gap-3 text-sm">
            <div class="p-3 rounded-2xl border" style="border-color:var(--border)"><p class="text-xs" style="color:var(--text-dim)">Published Blogs</p><p class="font-display font-bold text-xl text-cyan-400">${s.blogCount}</p></div>
            <div class="p-3 rounded-2xl border" style="border-color:var(--border)"><p class="text-xs" style="color:var(--text-dim)">Cookie Consents</p><p class="font-display font-bold text-xl text-emerald-400">${s.cookieConsents}</p></div>
            <div class="p-3 rounded-2xl border" style="border-color:var(--border)"><p class="text-xs" style="color:var(--text-dim)">Open Messages</p><p class="font-display font-bold text-xl text-amber-400">${s.openMessages}</p></div>
            <div class="p-3 rounded-2xl border" style="border-color:var(--border)"><p class="text-xs" style="color:var(--text-dim)">sitemap.xml</p><p class="font-bold text-emerald-400 mt-1">Active ✓</p></div>
          </div>
        </div>
        <div class="glass-card rounded-3xl p-6 space-y-3">
          <h2 class="font-display font-bold text-lg">Low Stock Alerts (&le;12)</h2>
          ${d.lowStock.map((p) => `<div class="flex justify-between text-xs py-1.5 border-b" style="border-color:var(--border)"><span>${AB.escapeHtml(p.name)}</span><span class="text-amber-400 font-bold">${p.stock} left</span></div>`).join('') || '<p class="text-xs text-emerald-400">All inventory levels healthy!</p>'}
        </div>
      </div>
    `;
  }

  async function loadProducts() {
    const res = await fetch('/api/products');
    const data = await res.json();
    const box = document.getElementById('panel-products');
    box.innerHTML = `
      <form id="add-prod-form" class="glass-card rounded-3xl p-6 space-y-4">
        <h2 class="font-display font-bold text-lg">Add New Laptop / Product</h2>
        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <input id="np-name" required placeholder="Product Name" class="ab-input text-sm" />
          <select id="np-cat" class="ab-input text-sm">
            <option>Ultrabook</option><option>Gaming</option><option>Creator</option><option>Business</option><option>Accessories</option>
          </select>
          <input id="np-price" type="number" required placeholder="Price ($)" class="ab-input text-sm" />
          <input id="np-stock" type="number" required value="15" placeholder="Stock" class="ab-input text-sm" />
          <input id="np-cpu" placeholder="CPU (e.g. Core Ultra 9)" class="ab-input text-sm" />
          <input id="np-gpu" placeholder="GPU (e.g. RTX 5070)" class="ab-input text-sm" />
          <input id="np-ram" placeholder="RAM (e.g. 32GB LPDDR5X)" class="ab-input text-sm" />
          <select id="np-img" class="ab-input text-sm">
            <option value="/images/hero-laptop.jpg">Image: Flagship Obsidian</option>
            <option value="/images/laptop-ultrabook.jpg">Image: Ultrabook Silver</option>
            <option value="/images/laptop-gaming.jpg">Image: Gaming Gunmetal</option>
            <option value="/images/laptop-creator.jpg">Image: Creator OLED</option>
            <option value="/images/laptop-business.jpg">Image: Business Carbon</option>
            <option value="/images/laptop-accessory.jpg">Image: Accessories Kit</option>
          </select>
        </div>
        <input id="np-tagline" placeholder="Short Tagline &amp; SEO Summary" class="ab-input text-sm" />
        <button type="submit" class="btn-primary text-sm">+ Add Product to Store</button>
      </form>

      <div class="glass-card rounded-3xl p-6 overflow-x-auto">
        <table class="w-full text-left text-xs min-w-[680px]">
          <thead class="uppercase tracking-wider border-b" style="border-color:var(--border); color:var(--text-dim)">
            <tr><th class="py-3 pr-4">Model</th><th class="py-3 pr-4">Category</th><th class="py-3 pr-4">Price</th><th class="py-3 pr-4">Stock</th><th class="py-3 text-right">Action</th></tr>
          </thead>
          <tbody>
            ${(data.products || []).map((p) => `
              <tr class="border-b" style="border-color:var(--border)">
                <td class="py-3 pr-4 font-semibold flex items-center gap-2.5">
                  <img src="${AB.escapeHtml(p.image)}" class="w-12 h-9 rounded-lg object-cover bg-slate-900" alt=""/>
                  <a href="/product.html?slug=${encodeURIComponent(p.slug)}" target="_blank" class="hover:text-cyan-400">${AB.escapeHtml(p.name)}</a>
                </td>
                <td class="py-3 pr-4">${AB.escapeHtml(p.category)}</td>
                <td class="py-3 pr-4 font-bold text-cyan-400">${AB.formatPrice(p.price)}</td>
                <td class="py-3 pr-4">${p.stock}</td>
                <td class="py-3 text-right">
                  <button type="button" onclick="window._admDelProd(${p.id})" class="text-rose-400 hover:underline cursor-pointer">Delete</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    document.getElementById('add-prod-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: document.getElementById('np-name').value.trim(),
          category: document.getElementById('np-cat').value,
          price: Number(document.getElementById('np-price').value),
          stock: Number(document.getElementById('np-stock').value),
          cpu: document.getElementById('np-cpu').value.trim(),
          gpu: document.getElementById('np-gpu').value.trim(),
          ram: document.getElementById('np-ram').value.trim(),
          image: document.getElementById('np-img').value,
          tagline: document.getElementById('np-tagline').value.trim(),
          featured: true
        })
      });
      const d = await res.json();
      if (!res.ok) return AB.toast(d.error || 'Error', 'error');
      AB.toast('Product added!', 'success');
      loadProducts();
      loadOverview();
    });
  }

  window._admDelProd = async (id) => {
    if (!confirm('Delete this product?')) return;
    await fetch('/api/admin/products/' + id, { method: 'DELETE' });
    AB.toast('Product deleted.', 'info');
    loadProducts();
  };

  async function loadOrders() {
    const res = await fetch('/api/admin/orders');
    const data = await res.json();
    document.getElementById('panel-orders').innerHTML = `
      <h2 class="font-display font-bold text-lg mb-4">All Customer Orders</h2>
      <table class="w-full text-left text-xs min-w-[740px]">
        <thead class="uppercase tracking-wider border-b" style="border-color:var(--border); color:var(--text-dim)">
          <tr><th class="py-3 pr-3">Order #</th><th class="py-3 pr-3">Customer</th><th class="py-3 pr-3">Items</th><th class="py-3 pr-3">Total</th><th class="py-3 pr-3">Status</th></tr>
        </thead>
        <tbody>
          ${(data.orders || []).map((o) => `
            <tr class="border-b" style="border-color:var(--border)">
              <td class="py-3 pr-3 font-mono-tech font-bold text-cyan-400">${AB.escapeHtml(o.order_number)}</td>
              <td class="py-3 pr-3"><div class="font-semibold">${AB.escapeHtml(o.customer_name)}</div><div style="color:var(--text-dim)">${AB.escapeHtml(o.customer_email)}</div></td>
              <td class="py-3 pr-3">${(o.items || []).map((i) => `${AB.escapeHtml(i.name)} ×${i.quantity}`).join('<br/>')}</td>
              <td class="py-3 pr-3 font-bold">${AB.formatPrice(o.total)}</td>
              <td class="py-3 pr-3">
                <select onchange="window._admOrderStatus(${o.id}, this.value)" class="ab-input !py-1.5 !px-2 text-xs">
                  ${['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((s) => `<option ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  window._admOrderStatus = async (id, status) => {
    const res = await fetch(`/api/admin/orders/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (res.ok) AB.toast(`Order updated to ${status}`, 'success');
  };

  async function loadUsers() {
    const res = await fetch('/api/admin/users');
    const data = await res.json();
    document.getElementById('panel-users').innerHTML = `
      <h2 class="font-display font-bold text-lg mb-4">Registered Users &amp; Admins</h2>
      <table class="w-full text-left text-xs min-w-[680px]">
        <thead class="uppercase tracking-wider border-b" style="border-color:var(--border); color:var(--text-dim)">
          <tr><th class="py-3 pr-3">Name</th><th class="py-3 pr-3">Email</th><th class="py-3 pr-3">Contact</th><th class="py-3 pr-3">Role</th><th class="py-3 text-right">Action</th></tr>
        </thead>
        <tbody>
          ${(data.users || []).map((u) => `
            <tr class="border-b" style="border-color:var(--border)">
              <td class="py-3 pr-3 font-semibold">${AB.escapeHtml(u.name)}</td>
              <td class="py-3 pr-3">${AB.escapeHtml(u.email)}</td>
              <td class="py-3 pr-3">${AB.escapeHtml(u.contact || '—')}</td>
              <td class="py-3 pr-3 uppercase font-bold ${u.role === 'admin' ? 'text-indigo-400' : 'text-cyan-400'}">${AB.escapeHtml(u.role)}</td>
              <td class="py-3 text-right">${u.role !== 'admin' ? `<button onclick="window._admDelUser(${u.id})" class="text-rose-400 hover:underline cursor-pointer">Remove</button>` : '<span style="color:var(--text-dim)">Protected</span>'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  window._admDelUser = async (id) => {
    if (!confirm('Remove this user account?')) return;
    await fetch('/api/admin/users/' + id, { method: 'DELETE' });
    AB.toast('User removed.', 'info');
    loadUsers();
  };

  async function loadBlogs() {
    const res = await fetch('/api/blogs');
    const data = await res.json();
    const box = document.getElementById('panel-blogs');
    box.innerHTML = `
      <form id="add-blog-form" class="glass-card rounded-3xl p-6 space-y-4">
        <h2 class="font-display font-bold text-lg">Publish New SEO Blog Entry</h2>
        <div class="grid sm:grid-cols-2 gap-3.5">
          <input id="nb-title" required placeholder="Blog Article Title (with target keyword)" class="ab-input text-sm" />
          <input id="nb-cat" required placeholder="Category (e.g. Buying Guides)" class="ab-input text-sm" />
        </div>
        <textarea id="nb-excerpt" rows="2" required placeholder="SEO Meta Description / Excerpt" class="ab-input text-sm"></textarea>
        <input id="nb-kw" placeholder="Target Keywords (comma separated)" class="ab-input text-sm" />
        <button type="submit" class="btn-primary text-sm">+ Publish Blog Metadata</button>
      </form>
      <div class="glass-card rounded-3xl p-6 space-y-3">
        <h2 class="font-display font-bold text-lg">Published SEO Articles (${(data.blogs || []).length})</h2>
        ${(data.blogs || []).map((b) => `
          <div class="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border text-xs" style="border-color:var(--border)">
            <div>
              <a href="/blog/${encodeURIComponent(b.slug)}.html" target="_blank" class="font-semibold text-sm hover:text-cyan-400">${AB.escapeHtml(b.title)}</a>
              <p style="color:var(--text-dim)" class="mt-0.5">${AB.escapeHtml(b.category)} • ${AB.escapeHtml(b.published_at)} • ${AB.escapeHtml(b.read_time)}</p>
            </div>
            <button onclick="window._admDelBlog(${b.id})" class="text-rose-400 hover:underline cursor-pointer">Delete</button>
          </div>
        `).join('')}
      </div>
    `;
    document.getElementById('add-blog-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/admin/blogs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: document.getElementById('nb-title').value.trim(),
          category: document.getElementById('nb-cat').value.trim(),
          excerpt: document.getElementById('nb-excerpt').value.trim(),
          seo_keywords: document.getElementById('nb-kw').value.trim()
        })
      });
      if (res.ok) {
        AB.toast('Blog published & added to sitemap.xml!', 'success');
        loadBlogs();
      }
    });
  }

  window._admDelBlog = async (id) => {
    if (!confirm('Delete this blog entry?')) return;
    await fetch('/api/admin/blogs/' + id, { method: 'DELETE' });
    loadBlogs();
  };

  async function loadMessages() {
    const res = await fetch('/api/admin/messages');
    const data = await res.json();
    document.getElementById('panel-messages').innerHTML = `
      <h2 class="font-display font-bold text-lg mb-4">Contact Inquiries, Newsletter &amp; GDPR Requests</h2>
      <table class="w-full text-left text-xs min-w-[680px]">
        <thead class="uppercase tracking-wider border-b" style="border-color:var(--border); color:var(--text-dim)">
          <tr><th class="py-3 pr-3">Type</th><th class="py-3 pr-3">From</th><th class="py-3 pr-3">Message</th><th class="py-3 pr-3">Status</th></tr>
        </thead>
        <tbody>
          ${(data.messages || []).map((m) => `
            <tr class="border-b" style="border-color:var(--border)">
              <td class="py-3 pr-3 uppercase font-mono-tech text-cyan-400">${AB.escapeHtml(m.type)}</td>
              <td class="py-3 pr-3"><div class="font-semibold">${AB.escapeHtml(m.name)}</div><div style="color:var(--text-dim)">${AB.escapeHtml(m.email)}</div></td>
              <td class="py-3 pr-3">${AB.escapeHtml(m.subject ? m.subject + ' — ' : '')}${AB.escapeHtml(m.message)}</td>
              <td class="py-3 pr-3">
                <button onclick="window._admResolveMsg(${m.id})" class="px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer ${m.status === 'Resolved' ? 'border-emerald-400/40 text-emerald-400' : 'border-amber-400/40 text-amber-400'}">${AB.escapeHtml(m.status)}</button>
              </td>
            </tr>
          `).join('') || '<tr><td colspan="4" class="py-6 text-center text-slate-400">No messages yet.</td></tr>'}
        </tbody>
      </table>
    `;
  }

  window._admResolveMsg = async (id) => {
    await fetch(`/api/admin/messages/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Resolved' })
    });
    loadMessages();
  };

  function unlock() {
    document.getElementById('admin-login-gate').classList.add('hidden');
    document.getElementById('admin-dashboard').classList.remove('hidden');
    loadOverview();
  }

  window.addEventListener('ab:ready', (e) => {
    if (e.detail.user && e.detail.user.role === 'admin') unlock();
  });

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.adm-tab').forEach((btn) => {
      btn.addEventListener('click', () => showTab(btn.dataset.tab));
    });

    document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: document.getElementById('adm-email').value.trim(),
          password: document.getElementById('adm-pass').value
        })
      });
      const d = await res.json();
      if (!res.ok) return AB.toast(d.error || 'Login failed.', 'error');
      if (d.user.role !== 'admin') return AB.toast('This account does not have admin privileges.', 'error');
      AB.setUser(d.user);
      AB.toast('Admin authenticated!', 'success');
      unlock();
    });

    document.getElementById('adm-logout').addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      AB.setUser(null);
      document.getElementById('admin-dashboard').classList.add('hidden');
      document.getElementById('admin-login-gate').classList.remove('hidden');
    });
  });
})();
