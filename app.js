/* ══════════════════════════════════════════════
   myMarket — Application Logic
   ══════════════════════════════════════════════ */

// ─── DATA LAYER ───
const Store = {
  _key(name) { return `mymarket_${name}`; },

  get(name, fallback = []) {
    try {
      const raw = localStorage.getItem(this._key(name));
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  },

  set(name, data) {
    localStorage.setItem(this._key(name), JSON.stringify(data));
  },

  // Products
  getProducts()       { return this.get('products', []); },
  saveProducts(list)  { this.set('products', list); },

  // Current market (shopping list in progress)
  getMarket()         { return this.get('current_market', []); },
  saveMarket(list)    { this.set('current_market', list); },

  // History (finished markets)
  getHistory()        { return this.get('history', []); },
  saveHistory(list)   { this.set('history', list); },
};

// ─── HELPERS ───
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function fmt(n) {
  return 'R$' + Number(n).toFixed(2);
}

function dateStr(ts) {
  return new Date(ts).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 2800);
}

// ─── CATEGORY COLORS ───
const CATEGORY_COLORS = {
  fruits:     { bg: 'rgba(255,179,71,.12)', color: '#ffb347' },
  vegetables: { bg: 'rgba(52,212,164,.12)', color: '#34d4a4' },
  dairy:      { bg: 'rgba(100,149,237,.12)', color: '#6495ed' },
  meat:       { bg: 'rgba(255,107,129,.12)', color: '#ff6b81' },
  bakery:     { bg: 'rgba(255,215,0,.12)', color: '#ffd700' },
  beverages:  { bg: 'rgba(124,106,255,.12)', color: '#7c6aff' },
  snacks:     { bg: 'rgba(255,140,0,.12)', color: '#ff8c00' },
  cleaning:   { bg: 'rgba(0,206,209,.12)', color: '#00ced1' },
  hygiene:    { bg: 'rgba(221,160,221,.12)', color: '#dda0dd' },
  other:      { bg: 'rgba(160,164,184,.12)', color: '#a0a4b8' },
};

const CATEGORIES = Object.keys(CATEGORY_COLORS);

// ─── DOM REFS ───
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

// ─── NAVIGATION ───
function switchView(viewId) {
  $$('.view').forEach(v => v.classList.remove('active'));
  $$('.nav-btn').forEach(b => b.classList.remove('active'));
  $(`#view-${viewId}`).classList.add('active');
  $(`[data-view="${viewId}"]`).classList.add('active');
  // Close sidebar on mobile
  $('#sidebar').classList.remove('open');
}

$$('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

$('#menu-toggle').addEventListener('click', () => {
  $('#sidebar').classList.toggle('open');
});

// Close sidebar when clicking outside on mobile
document.addEventListener('click', (e) => {
  const sidebar = $('#sidebar');
  const toggle = $('#menu-toggle');
  if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && !toggle.contains(e.target)) {
    sidebar.classList.remove('open');
  }
});

// ══════════════════════════════════════════════
//  PRODUCTS CRUD
// ══════════════════════════════════════════════
function renderProducts() {
  const products = Store.getProducts();
  const search = $('#product-search').value.toLowerCase();
  const cat = $('#product-category-filter').value;

  let filtered = products;
  if (search) filtered = filtered.filter(p => p.name.toLowerCase().includes(search));
  if (cat !== 'all') filtered = filtered.filter(p => p.category === cat);

  const grid = $('#products-grid');
  const empty = $('#products-empty');

  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.classList.add('show');
    return;
  }

  empty.classList.remove('show');
  grid.innerHTML = filtered.map(p => {
    const cc = CATEGORY_COLORS[p.category] || CATEGORY_COLORS.other;
    return `
      <div class="product-card" data-id="${p.id}">
        <div class="product-card-top">
          <span class="product-name">${esc(p.name)}</span>
          <span class="product-category" style="background:${cc.bg};color:${cc.color}">${esc(p.category)}</span>
        </div>
        <div class="product-card-bottom">
          <span class="product-price">${fmt(p.price)} <span class="product-unit">/ ${esc(p.unit)}</span></span>
          <div class="product-actions">
            <button class="btn-icon" onclick="editProduct('${p.id}')" title="Edit">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
            </button>
            <button class="btn-icon danger" onclick="deleteProduct('${p.id}')" title="Delete">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
            </button>
          </div>
        </div>
      </div>`;
  }).join('');
}

function populateCategoryFilter() {
  const sel = $('#product-category-filter');
  sel.innerHTML = '<option value="all">All categories</option>';
  CATEGORIES.forEach(c => {
    sel.innerHTML += `<option value="${c}">${capitalize(c)}</option>`;
  });
}

$('#product-search').addEventListener('input', renderProducts);
$('#product-category-filter').addEventListener('change', renderProducts);

// Add product modal
$('#btn-add-product').addEventListener('click', () => openProductModal());

function openProductModal(product = null) {
  const isEdit = !!product;
  $('#modal-title').textContent = isEdit ? 'Edit Product' : 'New Product';
  $('#modal-body').innerHTML = `
    <form id="product-form">
      <div class="form-group">
        <label for="pf-name">Product Name</label>
        <input type="text" id="pf-name" value="${isEdit ? esc(product.name) : ''}" placeholder="e.g. Organic Milk" required />
      </div>
      <div class="form-group">
        <label for="pf-category">Category</label>
        <select id="pf-category">
          ${CATEGORIES.map(c => `<option value="${c}" ${isEdit && product.category === c ? 'selected' : ''}>${capitalize(c)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label for="pf-price">Default Price</label>
        <input type="number" id="pf-price" step="0.01" min="0" value="${isEdit ? product.price : ''}" placeholder="0.00" required />
      </div>
      <div class="form-group">
        <label for="pf-unit">Unit</label>
        <input type="text" id="pf-unit" value="${isEdit ? esc(product.unit) : 'unit'}" placeholder="unit, kg, L…" />
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Update' : 'Add Product'}</button>
      </div>
    </form>`;
  openModal();

  $('#product-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name  = $('#pf-name').value.trim();
    const cat   = $('#pf-category').value;
    const price = parseFloat($('#pf-price').value) || 0;
    const unit  = $('#pf-unit').value.trim() || 'unit';

    if (!name) return;

    const products = Store.getProducts();
    if (isEdit) {
      const idx = products.findIndex(p => p.id === product.id);
      if (idx > -1) { products[idx] = { ...products[idx], name, category: cat, price, unit }; }
      toast('Product updated!');
    } else {
      products.push({ id: uid(), name, category: cat, price, unit });
      toast('Product added!');
    }

    Store.saveProducts(products);
    renderProducts();
    closeModal();
  });
}

window.editProduct = function(id) {
  const p = Store.getProducts().find(p => p.id === id);
  if (p) openProductModal(p);
};

window.deleteProduct = function(id) {
  if (!confirm('Delete this product?')) return;
  const products = Store.getProducts().filter(p => p.id !== id);
  Store.saveProducts(products);
  renderProducts();
  toast('Product deleted', 'error');
};

// ══════════════════════════════════════════════
//  NEXT MARKET
// ══════════════════════════════════════════════
function renderMarket() {
  const items = Store.getMarket();
  const list = $('#market-list');
  const empty = $('#market-empty');

  // Summary
  const total = items.reduce((s, i) => s + (i.price * i.qty), 0);
  $('#market-item-count').textContent = items.length;
  $('#market-total').textContent = fmt(total);

  if (items.length === 0) {
    list.innerHTML = '';
    empty.classList.add('show');
    return;
  }

  empty.classList.remove('show');
  list.innerHTML = items.map(item => `
    <div class="market-item ${item.checked ? 'checked' : ''}" data-id="${item.id}">
      <div class="mi-check ${item.checked ? 'checked' : ''}" onclick="toggleMarketItem('${item.id}')">
        ${item.checked ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
      </div>
      <span class="mi-name">${esc(item.name)}</span>
      <span class="mi-qty">×${item.qty}</span>
      <span class="mi-price">${fmt(item.price)}</span>
      <span class="mi-subtotal">${fmt(item.price * item.qty)}</span>
      <div class="mi-actions">
        <button class="btn-icon" onclick="editMarketItem('${item.id}')" title="Edit">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
        </button>
        <button class="btn-icon danger" onclick="removeMarketItem('${item.id}')" title="Remove">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
        </button>
      </div>
    </div>
  `).join('');
}

$('#btn-add-to-market').addEventListener('click', () => openMarketItemModal());

function openMarketItemModal(item = null) {
  const isEdit = !!item;
  const products = Store.getProducts();

  $('#modal-title').textContent = isEdit ? 'Edit Item' : 'Add Item to Market';
  $('#modal-body').innerHTML = `
    <form id="market-item-form">
      <div class="form-group">
        <label for="mf-product">Product</label>
        ${products.length > 0 && !isEdit ? `
          <select id="mf-product" onchange="marketProductSelected()">
            <option value="">— Select a product —</option>
            ${products.map(p => `<option value="${p.id}" data-price="${p.price}" data-unit="${p.unit}">${esc(p.name)}</option>`).join('')}
            <option value="__custom">+ Custom item</option>
          </select>` : `
          <input type="text" id="mf-custom-name" value="${isEdit ? esc(item.name) : ''}" placeholder="Item name" required />`
        }
      </div>
      <div id="mf-custom-wrap" style="display:${isEdit || products.length === 0 ? 'block' : 'none'}">
        ${!isEdit && products.length > 0 ? `<div class="form-group"><label for="mf-custom-name">Item Name</label><input type="text" id="mf-custom-name" placeholder="Item name" /></div>` : ''}
      </div>
      <div class="form-group">
        <label for="mf-qty">Quantity</label>
        <input type="number" id="mf-qty" min="1" value="${isEdit ? item.qty : 1}" required />
      </div>
      <div class="form-group">
        <label for="mf-price">Unit Price</label>
        <input type="number" id="mf-price" step="0.01" min="0" value="${isEdit ? item.price : ''}" placeholder="0.00" required />
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Update' : 'Add'}</button>
      </div>
    </form>`;
  openModal();

  $('#market-item-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const market = Store.getMarket();

    let name;
    const sel = $('#mf-product');
    const customInput = $('#mf-custom-name');

    if (isEdit) {
      name = customInput ? customInput.value.trim() : item.name;
    } else if (sel && sel.value && sel.value !== '__custom') {
      const prod = products.find(p => p.id === sel.value);
      name = prod ? prod.name : '';
    } else if (customInput) {
      name = customInput.value.trim();
    }

    const qty   = parseInt($('#mf-qty').value) || 1;
    const price = parseFloat($('#mf-price').value) || 0;

    if (!name) { toast('Please enter an item name', 'error'); return; }

    if (isEdit) {
      const idx = market.findIndex(m => m.id === item.id);
      if (idx > -1) market[idx] = { ...market[idx], name, qty, price };
      toast('Item updated!');
    } else {
      market.push({ id: uid(), name, qty, price, checked: false });
      toast('Item added to market!');
    }

    Store.saveMarket(market);
    renderMarket();
    closeModal();
  });
}

window.marketProductSelected = function() {
  const sel = $('#mf-product');
  const wrap = $('#mf-custom-wrap');
  const priceInput = $('#mf-price');

  if (sel.value === '__custom') {
    wrap.style.display = 'block';
    priceInput.value = '';
  } else if (sel.value) {
    wrap.style.display = 'none';
    const opt = sel.selectedOptions[0];
    priceInput.value = opt.dataset.price || '';
  } else {
    wrap.style.display = 'none';
    priceInput.value = '';
  }
};

window.toggleMarketItem = function(id) {
  const market = Store.getMarket();
  const idx = market.findIndex(m => m.id === id);
  if (idx > -1) market[idx].checked = !market[idx].checked;
  Store.saveMarket(market);
  renderMarket();
};

window.editMarketItem = function(id) {
  const item = Store.getMarket().find(m => m.id === id);
  if (item) openMarketItemModal(item);
};

window.removeMarketItem = function(id) {
  const market = Store.getMarket().filter(m => m.id !== id);
  Store.saveMarket(market);
  renderMarket();
  toast('Item removed');
};

$('#btn-finish-market').addEventListener('click', () => {
  const market = Store.getMarket();
  if (market.length === 0) { toast('Add items to your market first!', 'error'); return; }

  if (!confirm('Finish this market and move it to history?')) return;

  const total = market.reduce((s, i) => s + (i.price * i.qty), 0);
  const history = Store.getHistory();
  history.unshift({
    id: uid(),
    date: Date.now(),
    items: market,
    total,
  });
  Store.saveHistory(history);
  Store.saveMarket([]);

  renderMarket();
  renderHistory();
  renderDashboardSelectors();
  toast('Market saved to history! 🎉');
});

// ══════════════════════════════════════════════
//  HISTORY
// ══════════════════════════════════════════════
function renderHistory() {
  const history = Store.getHistory();
  const list = $('#history-list');
  const empty = $('#history-empty');

  if (history.length === 0) {
    list.innerHTML = '';
    empty.classList.add('show');
    return;
  }

  empty.classList.remove('show');
  list.innerHTML = history.map(h => `
    <div class="history-card" onclick="viewHistoryDetail('${h.id}')">
      <div class="hc-info">
        <span class="hc-date">${dateStr(h.date)}</span>
        <span class="hc-count">${h.items.length} item${h.items.length !== 1 ? 's' : ''}</span>
      </div>
      <span class="hc-total">${fmt(h.total)}</span>
    </div>
  `).join('');
}

window.viewHistoryDetail = function(id) {
  const h = Store.getHistory().find(h => h.id === id);
  if (!h) return;

  $('#history-modal-title').textContent = dateStr(h.date);
  $('#history-modal-body').innerHTML = `
    <ul class="history-detail-list">
      ${h.items.map(item => `
        <li>
          <span>${esc(item.name)} × ${item.qty}</span>
          <span>${fmt(item.price * item.qty)}</span>
        </li>
      `).join('')}
    </ul>
    <div class="hd-total">
      <span>Total</span>
      <span class="accent">${fmt(h.total)}</span>
    </div>
    <div class="form-actions" style="margin-top:20px;">
      <button class="btn btn-danger btn-sm" onclick="deleteHistoryEntry('${h.id}')">Delete Market</button>
    </div>`;

  $('#history-modal-overlay').classList.add('open');
};

$('#history-modal-close').addEventListener('click', () => {
  $('#history-modal-overlay').classList.remove('open');
});

$('#history-modal-overlay').addEventListener('click', (e) => {
  if (e.target === $('#history-modal-overlay')) {
    $('#history-modal-overlay').classList.remove('open');
  }
});

window.deleteHistoryEntry = function(id) {
  if (!confirm('Delete this market from history?')) return;
  const history = Store.getHistory().filter(h => h.id !== id);
  Store.saveHistory(history);
  renderHistory();
  renderDashboardSelectors();
  $('#history-modal-overlay').classList.remove('open');
  toast('Market deleted from history', 'error');
};

// ══════════════════════════════════════════════
//  DASHBOARD
// ══════════════════════════════════════════════
function renderDashboardSelectors() {
  const history = Store.getHistory();
  const optHtml = history.map(h =>
    `<option value="${h.id}">${dateStr(h.date)} — ${fmt(h.total)}</option>`
  ).join('');

  const placeholder = '<option value="">— Select —</option>';
  $('#dash-market-a').innerHTML = placeholder + optHtml;
  $('#dash-market-b').innerHTML = placeholder + optHtml;
}

$('#dash-market-a').addEventListener('change', renderDashboard);
$('#dash-market-b').addEventListener('change', renderDashboard);

function renderDashboard() {
  const history = Store.getHistory();
  const aId = $('#dash-market-a').value;
  const bId = $('#dash-market-b').value;
  const cards = $('#dashboard-cards');
  const chartContainer = $('#chart-container');
  const tableWrap = $('.comparison-table-wrap');
  const empty = $('#dashboard-empty');

  if (!aId || !bId) {
    cards.style.display = 'none';
    chartContainer.style.display = 'none';
    tableWrap.style.display = 'none';
    empty.classList.add('show');
    return;
  }

  const a = history.find(h => h.id === aId);
  const b = history.find(h => h.id === bId);
  if (!a || !b) return;

  cards.style.display = 'grid';
  chartContainer.style.display = 'block';
  tableWrap.style.display = 'block';
  empty.classList.remove('show');

  // Totals
  $('#dash-total-a').textContent = fmt(a.total);
  $('#dash-total-b').textContent = fmt(b.total);

  const diff = b.total - a.total;
  const diffEl = $('#dash-diff');
  diffEl.textContent = (diff >= 0 ? '+' : '') + fmt(diff);
  diffEl.style.color = diff > 0 ? 'var(--danger)' : diff < 0 ? 'var(--accent)' : 'var(--text)';

  const pct = a.total !== 0 ? ((diff / a.total) * 100).toFixed(1) : '—';
  $('#dash-diff-pct').textContent = pct !== '—' ? `${diff >= 0 ? '+' : ''}${pct}% from Market A` : '';

  // Chart — per-category comparison
  const catTotals = {};
  [a, b].forEach((market, mi) => {
    market.items.forEach(item => {
      // Try to find product category
      const prod = Store.getProducts().find(p => p.name.toLowerCase() === item.name.toLowerCase());
      const cat = prod ? prod.category : 'other';
      if (!catTotals[cat]) catTotals[cat] = [0, 0];
      catTotals[cat][mi] += item.price * item.qty;
    });
  });

  const cats = Object.keys(catTotals);
  const maxVal = Math.max(...cats.flatMap(c => catTotals[c]), 1);

  $('#chart-bars').innerHTML = cats.map(cat => {
    const [va, vb] = catTotals[cat];
    const hA = Math.max((va / maxVal) * 180, 4);
    const hB = Math.max((vb / maxVal) * 180, 4);
    return `
      <div class="chart-col">
        <div style="display:flex;gap:6px;align-items:flex-end;height:200px;">
          <div>
            <div class="chart-bar-value">${fmt(va)}</div>
            <div class="chart-bar a" style="height:${hA}px;width:40px;"></div>
          </div>
          <div>
            <div class="chart-bar-value">${fmt(vb)}</div>
            <div class="chart-bar b" style="height:${hB}px;width:40px;"></div>
          </div>
        </div>
        <div class="chart-bar-label">${capitalize(cat)}</div>
      </div>`;
  }).join('');

  $('#chart-legend').innerHTML = `
    <div class="legend-item"><span class="legend-dot a"></span> Market A (${dateStr(a.date)})</div>
    <div class="legend-item"><span class="legend-dot b"></span> Market B (${dateStr(b.date)})</div>`;

  // Comparison Table
  const allItems = {};
  a.items.forEach(i => { allItems[i.name.toLowerCase()] = { name: i.name, aTotal: i.price * i.qty, bTotal: 0 }; });
  b.items.forEach(i => {
    const key = i.name.toLowerCase();
    if (allItems[key]) { allItems[key].bTotal = i.price * i.qty; }
    else { allItems[key] = { name: i.name, aTotal: 0, bTotal: i.price * i.qty }; }
  });

  const tbody = $('#comparison-tbody');
  tbody.innerHTML = Object.values(allItems).map(row => {
    const delta = row.bTotal - row.aTotal;
    const cls = delta > 0 ? 'delta-positive' : delta < 0 ? 'delta-negative' : '';
    return `<tr>
      <td>${esc(row.name)}</td>
      <td>${fmt(row.aTotal)}</td>
      <td>${fmt(row.bTotal)}</td>
      <td class="${cls}">${delta !== 0 ? (delta > 0 ? '+' : '') + fmt(delta) : '—'}</td>
    </tr>`;
  }).join('');
}

// ══════════════════════════════════════════════
//  MODAL UTILITIES
// ══════════════════════════════════════════════
function openModal() {
  $('#modal-overlay').classList.add('open');
}

function closeModal() {
  $('#modal-overlay').classList.remove('open');
}
window.closeModal = closeModal;

$('#modal-close').addEventListener('click', closeModal);
$('#modal-overlay').addEventListener('click', (e) => {
  if (e.target === $('#modal-overlay')) closeModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModal();
    $('#history-modal-overlay').classList.remove('open');
  }
});

// ──── UTILITY ────
function esc(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// ══════════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════════
function init() {
  populateCategoryFilter();
  renderProducts();
  renderMarket();
  renderHistory();
  renderDashboardSelectors();
}

init();
