/* AB Laptops — Cart & Checkout + Printable Invoice */
(function () {
  let appliedPromo = null;

  function calcTotals() {
    const items = AB.getCart();
    const subtotal = items.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0);
    let discount = 0;
    if (appliedPromo) {
      discount = Math.min((subtotal * appliedPromo.value) / 100, appliedPromo.max);
    }
    const discounted = Math.max(0, subtotal - discount);
    const shipping = subtotal === 0 ? 0 : discounted >= 999 ? 0 : 29;
    const tax = Number((discounted * 0.08).toFixed(2));
    const total = Number((discounted + shipping + tax).toFixed(2));
    return { subtotal, discount, shipping, tax, total };
  }

  function renderSummary() {
    const items = AB.getCart();
    const box = document.getElementById('co-items');
    if (!items.length) {
      box.innerHTML = `<div class="text-center py-8 text-sm" style="color:var(--text-dim)">Your cart is empty. <a href="/shop.html" class="text-cyan-400 underline">Browse laptops</a></div>`;
    } else {
      box.innerHTML = items.map((i) => `
        <div class="flex items-center gap-3 p-2.5 rounded-2xl border" style="border-color:var(--border)">
          <img src="${AB.escapeHtml(i.image)}" alt="${AB.escapeHtml(i.name)}" class="w-16 h-12 rounded-xl object-cover bg-slate-900 shrink-0"/>
          <div class="flex-1 min-w-0">
            <p class="font-semibold text-xs truncate">${AB.escapeHtml(i.name)}</p>
            <p class="text-[11px]" style="color:var(--text-dim)">${AB.escapeHtml(i.color || 'Obsidian Black')} × ${i.quantity}</p>
          </div>
          <span class="font-display font-bold text-sm text-cyan-400 shrink-0">${AB.formatPrice(i.price * i.quantity)}</span>
        </div>
      `).join('');
    }
    const t = calcTotals();
    document.getElementById('co-subtotal').textContent = AB.formatPrice(t.subtotal);
    const dr = document.getElementById('co-discount-row');
    if (t.discount > 0) {
      dr.classList.remove('hidden');
      document.getElementById('co-discount').textContent = '-' + AB.formatPrice(t.discount);
    } else {
      dr.classList.add('hidden');
    }
    document.getElementById('co-shipping').textContent = t.shipping === 0 ? 'Free' : AB.formatPrice(t.shipping);
    document.getElementById('co-tax').textContent = AB.formatPrice(t.tax);
    document.getElementById('co-total').textContent = AB.formatPrice(t.total);
  }

  function prefillUser() {
    const u = AB.getUser();
    if (!u) return;
    if (!document.getElementById('co-name').value) document.getElementById('co-name').value = u.name || '';
    if (!document.getElementById('co-email').value) document.getElementById('co-email').value = u.email || '';
    if (!document.getElementById('co-contact').value) document.getElementById('co-contact').value = u.contact || '';
    if (!document.getElementById('co-address').value) document.getElementById('co-address').value = u.address || '';
  }

  function showConfirmation(order) {
    document.getElementById('checkout-view').classList.add('hidden');
    const conf = document.getElementById('order-confirmation');
    conf.classList.remove('hidden');
    conf.innerHTML = `
      <div class="text-center border-b pb-6" style="border-color:var(--border)">
        <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center text-3xl">✓</div>
        <h2 class="font-display font-bold text-3xl">Order Confirmed!</h2>
        <p class="text-sm mt-1" style="color:var(--text-muted)">Order <code class="font-mono-tech text-cyan-400 font-bold">${AB.escapeHtml(order.order_number)}</code> is now <strong>${AB.escapeHtml(order.status)}</strong>.</p>
      </div>
      <div class="grid sm:grid-cols-2 gap-6 text-sm">
        <div>
          <p class="text-xs uppercase font-bold mb-1" style="color:var(--text-dim)">Customer</p>
          <p class="font-semibold">${AB.escapeHtml(order.customer_name)}</p>
          <p style="color:var(--text-muted)">${AB.escapeHtml(order.customer_email)}</p>
          <p style="color:var(--text-muted)">${AB.escapeHtml(order.customer_contact)}</p>
        </div>
        <div>
          <p class="text-xs uppercase font-bold mb-1" style="color:var(--text-dim)">Shipping To</p>
          <p style="color:var(--text-muted)">${AB.escapeHtml(order.shipping_address)}</p>
          <p class="mt-1 text-xs">Payment: <strong class="uppercase">${AB.escapeHtml(order.payment_method)}</strong></p>
        </div>
      </div>
      <div class="space-y-2 border-t border-b py-4" style="border-color:var(--border)">
        ${order.items.map((it) => `
          <div class="flex justify-between text-sm">
            <span>${AB.escapeHtml(it.name)} (${AB.escapeHtml(it.color)}) × ${it.quantity}</span>
            <span class="font-semibold">${AB.formatPrice(it.price * it.quantity)}</span>
          </div>
        `).join('')}
      </div>
      <div class="space-y-1.5 text-sm max-w-xs ml-auto">
        <div class="flex justify-between"><span style="color:var(--text-muted)">Subtotal</span><span>${AB.formatPrice(order.subtotal)}</span></div>
        ${order.discount > 0 ? `<div class="flex justify-between text-emerald-400"><span>Discount (${AB.escapeHtml(order.promo_code)})</span><span>-${AB.formatPrice(order.discount)}</span></div>` : ''}
        <div class="flex justify-between"><span style="color:var(--text-muted)">Shipping</span><span>${order.shipping === 0 ? 'Free' : AB.formatPrice(order.shipping)}</span></div>
        <div class="flex justify-between"><span style="color:var(--text-muted)">Tax</span><span>${AB.formatPrice(order.tax)}</span></div>
        <div class="flex justify-between font-display font-bold text-xl pt-2 border-t" style="border-color:var(--border)"><span>Total</span><span class="text-cyan-400">${AB.formatPrice(order.total)}</span></div>
      </div>
      <div class="flex flex-wrap gap-3 pt-4 no-print justify-center">
        <button type="button" onclick="window.print()" class="btn-primary text-sm">Print Invoice</button>
        <a href="/account.html" class="btn-ghost text-sm">View Order History</a>
        <a href="/shop.html" class="btn-ghost text-sm">Continue Shopping</a>
      </div>
    `;
  }

  window.addEventListener('ab:ready', () => {
    prefillUser();
    renderSummary();
  });
  window.addEventListener('ab:cart-updated', renderSummary);

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('co-apply-promo').addEventListener('click', async () => {
      const code = document.getElementById('co-promo').value.trim().toUpperCase();
      const msg = document.getElementById('co-promo-msg');
      msg.classList.remove('hidden', 'text-emerald-400', 'text-rose-400');
      if (!code) return;
      const res = await fetch('/api/promo/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const d = await res.json();
      if (res.ok && d.valid) {
        appliedPromo = d;
        msg.textContent = `Applied ${d.code}: ${d.label}`;
        msg.classList.add('text-emerald-400');
      } else {
        appliedPromo = null;
        msg.textContent = d.error || 'Invalid promo code.';
        msg.classList.add('text-rose-400');
      }
      renderSummary();
    });

    document.getElementById('checkout-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const items = AB.getCart();
      if (!items.length) {
        AB.toast('Add at least one laptop to your cart first.', 'error');
        return;
      }
      const btn = document.getElementById('place-order-btn');
      btn.disabled = true;
      btn.textContent = 'Processing Order...';
      try {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customer_name: document.getElementById('co-name').value.trim(),
            customer_email: document.getElementById('co-email').value.trim(),
            customer_contact: document.getElementById('co-contact').value.trim(),
            shipping_address: document.getElementById('co-address').value.trim(),
            payment_method: document.querySelector('input[name="payment_method"]:checked').value,
            promo_code: appliedPromo ? appliedPromo.code : '',
            items
          })
        });
        const d = await res.json();
        if (!res.ok) {
          AB.toast(d.error || 'Checkout failed.', 'error');
          btn.disabled = false;
          btn.textContent = 'Place Order Securely →';
          return;
        }
        AB.clearLocalCart();
        await AB.fetchCart();
        AB.toast('Order placed successfully!', 'success');
        showConfirmation(d.order);
      } catch {
        AB.toast('Network error while placing order.', 'error');
        btn.disabled = false;
        btn.textContent = 'Place Order Securely →';
      }
    });
  });
})();
