/**
 * Cart Page — AJAX module
 * Handles quantity changes, removal, notes, and stock validation.
 * No jQuery dependency.
 */
(function () {
  'use strict';

  /* ══════════════════════════════════════
     Config
     ══════════════════════════════════════ */
  var DEBOUNCE_MS = 400;
  var ANIM_MS     = 300;
  var moneyFormat = document.getElementById('cart-page-data').dataset.moneyFormat;

  var debounceTimers = {};
  var busy = false;

  /* ══════════════════════════════════════
     Helpers
     ══════════════════════════════════════ */
  function formatMoney(cents) {
    var amount = (cents / 100).toFixed(2).replace('.', ',');
    var noDecimals = String(Math.round(cents / 100));
    return moneyFormat
      .replace(/\{\{\s*amount_with_comma_separator\s*\}\}/, amount)
      .replace(/\{\{\s*amount_no_decimals_with_comma_separator\s*\}\}/, noDecimals)
      .replace(/\{\{\s*amount_no_decimals\s*\}\}/, noDecimals)
      .replace(/\{\{\s*amount_with_apostrophe_separator\s*\}\}/, amount)
      .replace(/\{\{\s*amount\s*\}\}/, amount);
  }

  function q(sel)  { return document.querySelector(sel); }
  function qAll(sel) { return document.querySelectorAll(sel); }

  function setLoading(key, loading) {
    qAll('.cart-item[data-key="' + key + '"]').forEach(function (row) {
      row.style.opacity = loading ? '0.5' : '1';
      row.style.pointerEvents = loading ? 'none' : '';
    });
  }

  /* ══════════════════════════════════════
     Shopify Cart API
     ══════════════════════════════════════ */
  function cartChange(key, quantity) {
    return fetch('/cart/change.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: key, quantity: quantity })
    })
    .then(function () { return fetch('/cart.js'); })
    .then(function (r) { return r.json(); });
  }

  function cartUpdateNote(note) {
    return fetch('/cart/update.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note: note })
    });
  }

  /* ══════════════════════════════════════
     Stock validation
     ══════════════════════════════════════ */
  function getMaxStock(key) {
    var input = q('.cart-qty-input[data-key="' + key + '"]');
    if (!input) return Infinity;
    var max = parseInt(input.dataset.inventory, 10);
    return isNaN(max) ? Infinity : max;
  }

  function showStockWarning(key, show) {
    qAll('.cart-stock-warning[data-key="' + key + '"]').forEach(function (el) {
      el.classList.toggle('hidden', !show);
    });
  }

  /* ══════════════════════════════════════
     DOM rendering after API response
     ══════════════════════════════════════ */
  function renderCart(cart) {
    busy = false;

    /* Subtotal */
    var subtotalEl = q('#cart-subtotal');
    if (subtotalEl) subtotalEl.textContent = formatMoney(cart.total_price);

    /* Cart count badge (header) */
    var badge = document.getElementById('cart-count-badge');
    if (badge) {
      badge.textContent = cart.item_count;
      badge.classList.toggle('hidden', cart.item_count === 0);
    }

    /* Dispatch event so cart-drawer progress bar updates */
    document.dispatchEvent(new CustomEvent('buildCart'));

    /* Per-item updates */
    cart.items.forEach(function (item) {
      qAll('.cart-line-price[data-key="' + item.key + '"]').forEach(function (el) {
        el.textContent = formatMoney(item.final_line_price);
      });
      qAll('.cart-qty-input[data-key="' + item.key + '"]').forEach(function (el) {
        el.value = item.quantity;
      });
      setLoading(item.key, false);
      showStockWarning(item.key, false);
    });

    /* Animate out removed items */
    var activeKeys = cart.items.map(function (i) { return i.key; });
    qAll('.cart-item').forEach(function (row) {
      if (activeKeys.indexOf(row.dataset.key) === -1) {
        row.style.transition = 'opacity ' + ANIM_MS + 'ms, transform ' + ANIM_MS + 'ms';
        row.style.opacity = '0';
        row.style.transform = 'translateX(20px)';
        setTimeout(function () { row.remove(); }, ANIM_MS);
      }
    });

    /* Empty cart — show empty state */
    if (cart.item_count === 0) {
      setTimeout(function () { location.reload(); }, ANIM_MS + 50);
    }
  }

  /* ══════════════════════════════════════
     Change quantity (debounced per item)
     ══════════════════════════════════════ */
  function requestChange(key, quantity) {
    setLoading(key, true);
    clearTimeout(debounceTimers[key]);
    debounceTimers[key] = setTimeout(function () {
      busy = true;
      cartChange(key, quantity).then(renderCart).catch(function () {
        setLoading(key, false);
        busy = false;
      });
    }, DEBOUNCE_MS);
  }

  /* ══════════════════════════════════════
     Event: +/- buttons
     ══════════════════════════════════════ */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.cart-qty-btn');
    if (!btn || busy) return;

    var key    = btn.dataset.key;
    var inputs = qAll('.cart-qty-input[data-key="' + key + '"]');
    if (!inputs.length) return;

    var current  = parseInt(inputs[0].value, 10) || 0;
    var maxStock = getMaxStock(key);
    var next;

    if (btn.dataset.action === 'minus') {
      next = Math.max(0, current - 1);
      showStockWarning(key, false);
    } else {
      next = current + 1;
      if (maxStock !== Infinity && next > maxStock) {
        next = maxStock;
        showStockWarning(key, true);
        return;
      }
      showStockWarning(key, false);
    }

    inputs.forEach(function (inp) { inp.value = next; });
    requestChange(key, next);
  });

  /* ══════════════════════════════════════
     Event: manual input change
     ══════════════════════════════════════ */
  document.addEventListener('change', function (e) {
    if (!e.target.classList.contains('cart-qty-input') || busy) return;

    var key      = e.target.dataset.key;
    var qty      = Math.max(0, parseInt(e.target.value, 10) || 0);
    var maxStock = getMaxStock(key);

    if (maxStock !== Infinity && qty > maxStock) {
      qty = maxStock;
      showStockWarning(key, true);
    } else {
      showStockWarning(key, false);
    }

    qAll('.cart-qty-input[data-key="' + key + '"]').forEach(function (inp) {
      inp.value = qty;
    });
    requestChange(key, qty);
  });

  /* ══════════════════════════════════════
     Event: remove button
     ══════════════════════════════════════ */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.cart-remove-btn');
    if (!btn || busy) return;

    var key = btn.dataset.key;
    setLoading(key, true);
    busy = true;
    cartChange(key, 0).then(renderCart).catch(function () {
      setLoading(key, false);
      busy = false;
    });
  });

  /* ══════════════════════════════════════
     Event: cart note (save on blur)
     ══════════════════════════════════════ */
  var noteEl = q('#cart-note');
  if (noteEl) {
    noteEl.addEventListener('blur', function () {
      cartUpdateNote(noteEl.value);
    });
  }

})();
