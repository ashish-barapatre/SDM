/* AB Laptops — Account Auth, Dashboard, Orders, Wishlist & GDPR */
(function () {
  function switchTab(mode) {
    const isLogin = mode === 'login';
    document.getElementById('login-form').classList.toggle('hidden', !isLogin);
    document.getElementById('register-form').classList.toggle('hidden', isLogin);
    document.getElementById('tab-login').className = isLogin
      ? 'flex-1 py-2.5 rounded-full text-sm font-semibold bg-cyan-400 text-slate-950 cursor-pointer transition-all'
      : 'flex-1 py-2.5 rounded-full text-sm font-semibold hover:text-cyan-400 cursor-pointer transition-all';
    document.getElementById('tab-register').className = !isLogin
      ? 'flex-1 py-2.5 rounded-full text-sm font-semibold bg-cyan-400 text-slate-950 cursor-pointer transition-all'
      : 'flex-1 py-2.5 rounded-full text-sm font-semibold hover:text-cyan-400 cursor-pointer transition-all';
  }

  function statusBadge(status) {
    const map = {
      Delivered: 'bg-emerald-500/20 text-emerald-400 border-emerald-400/30',
      Shipped: 'bg-sky-500/20 text-sky-400 border-sky-400/30',
      Processing: 'bg-amber-500/20 text-amber-400 border-amber-400/30',
      Cancelled: 'bg-rose-500/20 text-rose-400 border-rose-400/30'
    };
    return `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${map[status] || 'bg-slate-500/20 text-slate-300 border-slate-500/30'}">${AB.escapeHtml(status)}</span>`;
  }

  async function renderDashboard(user) {
    document.getElementById('auth-view').classList.add('hidden');
    document.getElementById('dashboard-view').classList.remove('hidden');
    document.getElementById('dash-welcome').textContent = `Welcome back, ${user.name}`;
    document.getElementById('dash-email').textContent = `${user.email} • Joined ${(user.created_at || '').slice(0, 10)}`;
    document.getElementById('dash-role-badge').textContent = user.role === 'admin' ? 'Administrator Account' : 'Customer Account';
    document.getElementById('dash-admin-btn').classList.toggle('hidden', user.role !== 'admin');

    document.getElementById('prof-name').value = user.name || '';
    document.getElementById('prof-contact').value = user.contact || '';
    document.getElementById('prof-address').value = user.address || '';

    // Orders
    const oRes = await fetch('/api/orders/my');
    const oData = oRes.ok ? await oRes.json() : { orders: [] };
    const oBox = document.getElementById('my-orders-list');
    if (!oData.orders.length) {
      oBox.innerHTML = '<p class="text-sm" style="color:var(--text-dim)">No orders yet. <a href="/shop.html" class="text-cyan-400 underline">Start shopping!</a></p>';
    } else {
      oBox.innerHTML = oData.orders.map((o) => `
        <div class="p-4 rounded-2xl border space-y-2" style="border-color:var(--border)">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-mono-tech text-xs font-bold text-cyan-400">${AB.escapeHtml(o.order_number)}</span>
            ${statusBadge(o.status)}
          </div>
          <div class="text-xs space-y-1" style="color:var(--text-muted)">
            ${(o.items || []).map((i) => `<div>${AB.escapeHtml(i.name)} × ${i.quantity}</div>`).join('')}
          </div>
          <div class="flex justify-between items-center text-xs pt-2 border-t" style="border-color:var(--border)">
            <span style="color:var(--text-dim)">${AB.escapeHtml((o.created_at || '').slice(0, 10))}</span>
            <span class="font-display font-bold text-base">${AB.formatPrice(o.total)}</span>
          </div>
        </div>
      `).join('');
    }

    // Wishlist
    const wRes = await fetch('/api/wishlist');
    const wData = wRes.ok ? await wRes.json() : { items: [] };
    const wBox = document.getElementById('my-wishlist-grid');
    if (!wData.items.length) {
      wBox.innerHTML = '<p class="text-sm col-span-full" style="color:var(--text-dim)">Your wishlist is empty.</p>';
    } else {
      wBox.innerHTML = wData.items.map((p) => `
        <a href="/product.html?slug=${encodeURIComponent(p.slug)}" class="flex gap-3 p-3 rounded-2xl border hover:border-cyan-400 transition-colors" style="border-color:var(--border)">
          <img src="${AB.escapeHtml(p.image)}" alt="${AB.escapeHtml(p.name)}" class="w-16 h-12 rounded-xl object-cover bg-slate-900"/>
          <div class="min-w-0">
            <p class="font-semibold text-xs truncate">${AB.escapeHtml(p.name)}</p>
            <p class="text-xs font-bold text-cyan-400 mt-0.5">${AB.formatPrice(p.price)}</p>
          </div>
        </a>
      `).join('');
    }
  }

  window.addEventListener('ab:ready', (e) => {
    if (e.detail.user) renderDashboard(e.detail.user);
  });

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('tab-login').addEventListener('click', () => switchTab('login'));
    document.getElementById('tab-register').addEventListener('click', () => switchTab('register'));
    if (window.location.pathname.includes('register')) switchTab('register');

    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: document.getElementById('login-email').value.trim(),
          password: document.getElementById('login-password').value
        })
      });
      const d = await res.json();
      if (!res.ok) return AB.toast(d.error || 'Login failed.', 'error');
      AB.setUser(d.user);
      await AB.syncGuestCartIfNeeded();
      await AB.fetchCart();
      AB.toast(d.message, 'success');
      if (d.user.role === 'admin') {
        setTimeout(() => (window.location.href = '/admin.html'), 600);
      } else {
        renderDashboard(d.user);
      }
    });

    document.getElementById('register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: document.getElementById('reg-name').value.trim(),
          contact: document.getElementById('reg-contact').value.trim(),
          email: document.getElementById('reg-email').value.trim(),
          address: document.getElementById('reg-address').value.trim(),
          password: document.getElementById('reg-password').value
        })
      });
      const d = await res.json();
      if (!res.ok) return AB.toast(d.error || 'Registration failed.', 'error');
      AB.setUser(d.user);
      await AB.syncGuestCartIfNeeded();
      await AB.fetchCart();
      AB.toast('Account created! Welcome to AB Laptops.', 'success');
      renderDashboard(d.user);
    });

    document.getElementById('profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: document.getElementById('prof-name').value.trim(),
          contact: document.getElementById('prof-contact').value.trim(),
          address: document.getElementById('prof-address').value.trim(),
          newPassword: document.getElementById('prof-new-pass').value || undefined
        })
      });
      const d = await res.json();
      if (!res.ok) return AB.toast(d.error || 'Update failed.', 'error');
      AB.setUser(d.user);
      document.getElementById('prof-new-pass').value = '';
      AB.toast('Profile updated successfully.', 'success');
      renderDashboard(d.user);
    });

    document.getElementById('logout-btn').addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      AB.setUser(null);
      await AB.fetchCart();
      document.getElementById('dashboard-view').classList.add('hidden');
      document.getElementById('auth-view').classList.remove('hidden');
      AB.toast('Signed out.', 'info');
    });

    document.getElementById('gdpr-delete-btn').addEventListener('click', async () => {
      if (!confirm('Are you sure you want to permanently erase your account and personal data under GDPR Article 17?')) return;
      const res = await fetch('/api/auth/delete-account', { method: 'DELETE' });
      const d = await res.json();
      if (!res.ok) return AB.toast(d.error || 'Could not delete account.', 'error');
      AB.setUser(null);
      AB.toast(d.message, 'success');
      document.getElementById('dashboard-view').classList.add('hidden');
      document.getElementById('auth-view').classList.remove('hidden');
    });

    document.getElementById('track-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const num = document.getElementById('track-input').value.trim();
      const box = document.getElementById('track-result');
      box.classList.remove('hidden');
      const res = await fetch('/api/orders/track/' + encodeURIComponent(num));
      const d = await res.json();
      if (!res.ok) {
        box.innerHTML = `<p class="text-sm text-rose-400">${AB.escapeHtml(d.error || 'Order not found.')}</p>`;
        return;
      }
      const o = d.order;
      box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div>
            <p class="font-mono-tech font-bold text-cyan-400">${AB.escapeHtml(o.order_number)}</p>
            <p class="text-xs mt-0.5" style="color:var(--text-muted)">${(o.items || []).map((i) => `${AB.escapeHtml(i.name)} × ${i.quantity}`).join(', ')}</p>
          </div>
          <div class="text-right">
            ${statusBadge(o.status)}
            <p class="font-display font-bold mt-1">${AB.formatPrice(o.total)}</p>
          </div>
        </div>
      `;
    });
  });
})();
