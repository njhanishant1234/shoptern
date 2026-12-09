const API_HOST = window.location.hostname || "localhost";
const isLocalHost =
  API_HOST === "localhost" ||
  API_HOST === "127.0.0.1" ||
  API_HOST === "::1" ||
  API_HOST === "[::1]" ||
  /^(\d{1,3}\.){3}\d{1,3}$/.test(API_HOST);
const API_BASE = (
  localStorage.getItem("shopturn_api_base") ||
  (isLocalHost
    ? `http://${API_HOST === "[::1]" || API_HOST === "::1" ? "localhost" : API_HOST}:5000/api`
    : "/api")
).replace(/\/+$/, "");
const CART_KEY = "shopturn_cart";
const BUY_NOW_KEY = "shopturn_buy_now";
const WISHLIST_KEY = "shopturn_wishlist";
const PROMO_KEY = "shopturn_promo";
const THEME_KEY = "shopturn_theme";
const RECENT_KEY = "shopturn_recently_viewed";

function getSavedTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ? "dark" : "light";
}

function getThemeIconSVG(theme) {
  if (theme === "dark") {
    return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
  }
  return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
}

function applyTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  if (document.body) {
    document.body.classList.toggle("dark-mode", next === "dark");
  }
  const btn = document.getElementById("navThemeToggle");
  if (btn) {
    btn.innerHTML = getThemeIconSVG(next);
    btn.setAttribute("aria-label", next === "dark" ? "Switch to light mode" : "Switch to dark mode");
    btn.setAttribute("title", next === "dark" ? "Light mode" : "Dark mode");
    btn.setAttribute("aria-pressed", String(next === "dark"));
  }
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  const next = current === "dark" ? "light" : "dark";
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
  showToast(next === "dark" ? "Dark mode enabled" : "Light mode enabled");
}

applyTheme(getSavedTheme());

function isSafeRedirect(target) {
  if (!target || typeof target !== "string") return false;
  const trimmed = target.trim();
  if (!trimmed || trimmed.startsWith("//") || /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
    return false;
  }
  return true;
}

async function apiFetch(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: options.signal || controller.signal,
    });
    const text = await response.text();
    let data = null;

    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }

    return { response, data, text };
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(
        `Request timed out after ${Math.round(timeoutMs / 1000)}s. Make sure the backend server (${API_BASE}) is running and reachable.`
      );
    }
    if (error instanceof TypeError) {
      throw new Error(
        `Cannot reach the backend server (${API_BASE}). Make sure your backend server is running.`
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

const STORE_CATEGORIES = [
  "Electronics",
  "Fashion",
  "Shoes",
  "Accessories",
  "Home & Living",
  "Beauty",
  "Sports",
  "Toys",
  "Gifts",
];

function getToken() {
  return localStorage.getItem("token") || "";
}

function getUser() {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function isAdmin() {
  const user = getUser();
  return Boolean(user && user.role === "admin");
}

function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.location.href = "login.html";
}

function getCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
  if (document.getElementById("cartDrawer")?.classList.contains("open")) {
    renderCartDrawer();
  }
}

function getCartCount() {
  return getCart().reduce((sum, item) => sum + Number(item.qty || 1), 0);
}

function addToCart(product, qty = 1, openDrawer = true) {
  const quantity = Math.max(1, Math.floor(Number(qty) || 1));
  const cart = getCart();
  const id = product._id;
  const maxStock = Number.isFinite(Number(product.stock)) ? Number(product.stock) : 99;
  const existing = cart.find((item) => item.productId === id);

  if (existing) {
    existing.qty = Math.min(maxStock, Number(existing.qty) + quantity);
    existing.stock = maxStock;
  } else {
    cart.push({
      productId: id,
      name: product.name || "Product",
      price: Number(product.price || 0),
      imageUrl: getProductImage(product),
      stock: maxStock,
      qty: Math.min(maxStock, quantity),
    });
  }

  saveCart(cart);
  showToast(`Added "${product.name}" to cart`);
  if (openDrawer) {
    openCartDrawer();
  }
}

function updateCartQty(productId, qty) {
  const cart = getCart();
  const item = cart.find((entry) => entry.productId === productId);
  if (!item) return;

  const numericQty = Math.floor(Number(qty));
  if (!Number.isFinite(numericQty) || numericQty <= 0) {
    removeFromCart(productId);
    return;
  }

  const maxStock = Number.isFinite(Number(item.stock)) ? Number(item.stock) : 99;
  item.qty = Math.min(maxStock, numericQty);
  saveCart(cart);
}

function removeFromCart(productId) {
  const next = getCart().filter((item) => item.productId !== productId);
  saveCart(next);
}

function clearCart() {
  localStorage.removeItem(CART_KEY);
  updateCartBadge();
  renderCartDrawer();
}

function setBuyNowItem(product, qty = 1, removeFromCartOnSuccess = false) {
  if (!product) return;
  const id = product._id || product.productId;
  const maxStock = Number.isFinite(Number(product.stock)) ? Number(product.stock) : 99;
  const quantity = Math.min(maxStock, Math.max(1, Math.floor(Number(qty) || 1)));

  const item = {
    productId: id,
    name: product.name || "Product",
    price: Number(product.price || 0),
    imageUrl: product.imageUrl || getProductImage(product),
    stock: maxStock,
    qty: quantity,
    removeFromCartOnSuccess: Boolean(removeFromCartOnSuccess),
  };

  localStorage.setItem(BUY_NOW_KEY, JSON.stringify(item));
}

function getBuyNowItem() {
  try {
    const raw = localStorage.getItem(BUY_NOW_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.productId ? parsed : null;
  } catch {
    return null;
  }
}

function clearBuyNowItem() {
  localStorage.removeItem(BUY_NOW_KEY);
}

function getWishlist() {
  try {
    const raw = localStorage.getItem(WISHLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveWishlist(list) {
  localStorage.setItem(WISHLIST_KEY, JSON.stringify(list));
  updateWishlistBadge();
}

function isWishlisted(productId) {
  return getWishlist().some((item) => item.productId === productId);
}

function toggleWishlist(product) {
  if (!product || !product._id) return false;
  const list = getWishlist();
  const idx = list.findIndex((item) => item.productId === product._id);
  let added = false;

  if (idx >= 0) {
    list.splice(idx, 1);
    showToast(`Removed "${product.name}" from wishlist`);
  } else {
    list.push({
      productId: product._id,
      name: product.name || "Product",
      price: Number(product.price || 0),
      imageUrl: getProductImage(product),
      stock: Number(product.stock ?? 0),
      category: product.category || "General",
    });
    added = true;
    showToast(`Saved "${product.name}" to wishlist`);
  }

  saveWishlist(list);
  return added;
}

function updateWishlistBadge() {
  const badge = document.getElementById("navWishlistCount");
  if (!badge) return;
  const count = getWishlist().length;
  badge.textContent = count;
  badge.style.display = count > 0 ? "inline-flex" : "none";
}

function openWishlistDrawer() {
  ensureWishlistDrawer();
  renderWishlistDrawer();
  document.getElementById("wishlistBackdrop")?.classList.add("open");
  document.getElementById("wishlistDrawer")?.classList.add("open");
}

function closeWishlistDrawer() {
  document.getElementById("wishlistBackdrop")?.classList.remove("open");
  document.getElementById("wishlistDrawer")?.classList.remove("open");
}

function ensureWishlistDrawer() {
  if (document.getElementById("wishlistDrawer")) return;

  const backdrop = document.createElement("div");
  backdrop.id = "wishlistBackdrop";
  backdrop.className = "drawer-backdrop";
  backdrop.addEventListener("click", closeWishlistDrawer);

  const drawer = document.createElement("aside");
  drawer.id = "wishlistDrawer";
  drawer.className = "cart-drawer";
  drawer.setAttribute("aria-label", "Wishlist drawer");
  drawer.innerHTML = `
    <div class="drawer-header">
      <h3>Your Wishlist</h3>
      <button type="button" id="closeWishlistBtn" class="btn-secondary btn-sm">Close</button>
    </div>
    <div class="drawer-body" id="wishlistBody"></div>
    <div class="drawer-footer" id="wishlistFooter"></div>
  `;

  document.body.append(backdrop, drawer);
  document.getElementById("closeWishlistBtn").addEventListener("click", closeWishlistDrawer);
}

function renderWishlistDrawer() {
  const body = document.getElementById("wishlistBody");
  const footer = document.getElementById("wishlistFooter");
  if (!body || !footer) return;

  const list = getWishlist();
  if (list.length === 0) {
    body.innerHTML = `
      <div style="text-align:center; padding: 48px 16px; color: var(--muted);">
        <p style="font-size: 16px; font-weight: 700; color: var(--text);">Your wishlist is empty</p>
        <p style="font-size: 13.5px;">Tap the heart icon on any product to save it here.</p>
      </div>
    `;
    footer.innerHTML = `<a href="index.html#catalog" class="btn" style="width:100%;">Explore Products</a>`;
    return;
  }

  body.innerHTML = list
    .map(
      (item) => `
      <div class="cart-item" data-id="${escapeHTML(item.productId)}">
        ${
          item.imageUrl
            ? `<img src="${escapeHTML(item.imageUrl)}" alt="${escapeHTML(item.name)}" style="width:58px;height:58px;" onerror="this.style.display='none'">`
            : ""
        }
        <div class="cart-item-info" style="min-width:130px;">
          <a href="product.html?id=${encodeURIComponent(item.productId)}" style="font-weight:700;color:var(--text);text-decoration:none;font-size:14px;">
            ${escapeHTML(item.name)}
          </a>
          <div style="font-size:13px;color:var(--primary);font-weight:700;">${formatPrice(item.price)}</div>
          <div style="display:flex;gap:6px;margin-top:6px;align-items:center;">
            <button type="button" class="btn-sm wl-add-cart">Add to Cart</button>
            <button type="button" class="btn-danger btn-sm wl-remove">Remove</button>
          </div>
        </div>
      </div>
    `
    )
    .join("");

  body.querySelectorAll(".cart-item").forEach((row) => {
    const id = row.dataset.id;
    const item = list.find((w) => w.productId === id);
    row.querySelector(".wl-add-cart").addEventListener("click", () => {
      if (!item) return;
      addToCart({ _id: item.productId, name: item.name, price: item.price, imageUrl: item.imageUrl, stock: item.stock }, 1, false);
    });
    row.querySelector(".wl-remove").addEventListener("click", () => {
      const next = getWishlist().filter((w) => w.productId !== id);
      saveWishlist(next);
      renderWishlistDrawer();
      document.querySelectorAll(`.wishlist-btn[data-id="${CSS.escape(id)}"]`).forEach((btn) => {
        btn.classList.remove("active");
        btn.setAttribute("aria-pressed", "false");
      });
    });
  });

  footer.innerHTML = `<button type="button" id="clearWishlistBtn" class="btn-secondary" style="width:100%;">Clear Wishlist</button>`;
  document.getElementById("clearWishlistBtn").addEventListener("click", () => {
    saveWishlist([]);
    renderWishlistDrawer();
    document.querySelectorAll(".wishlist-btn.active").forEach((btn) => {
      btn.classList.remove("active");
      btn.setAttribute("aria-pressed", "false");
    });
  });
}

function getProductImage(product) {
  if (!product) return "";
  if (product.imageUrl) return product.imageUrl;
  if (product.image && typeof product.image === "object" && product.image.url) {
    return product.image.url;
  }
  if (typeof product.image === "string") return product.image;
  if (Array.isArray(product.images) && product.images.length > 0) {
    return product.images[0];
  }
  return "";
}

function getProductImages(product) {
  if (!product) return [];
  const raw = [];
  if (Array.isArray(product.images)) {
    raw.push(...product.images);
  }
  if (product.imageUrl) raw.push(product.imageUrl);
  if (product.image && typeof product.image === "object" && product.image.url) {
    raw.push(product.image.url);
  }
  if (typeof product.image === "string") raw.push(product.image);
  return Array.from(
    new Set(raw.map((u) => (typeof u === "string" ? u.trim() : "")).filter(Boolean))
  );
}

function getRecentlyViewed() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function recordRecentlyViewed(product) {
  if (!product || !product._id) return;
  const entry = {
    _id: product._id,
    name: product.name || "Product",
    price: Number(product.price || 0),
    originalPrice: Number(product.originalPrice || product.mrp || 0),
    category: product.category || "General",
    stock: Number(product.stock ?? 0),
    rating: Number(product.rating || 0),
    numReviews: Number(product.numReviews || 0),
    imageUrl: getProductImage(product),
    images: getProductImages(product),
    viewedAt: Date.now(),
  };
  const next = [entry, ...getRecentlyViewed().filter((item) => item._id !== entry._id)].slice(0, 10);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

function clearRecentlyViewed() {
  localStorage.removeItem(RECENT_KEY);
}

function renderRecentlyViewedSection(containerId = "recentlyViewedSection", excludeId = "") {
  const section = document.getElementById(containerId);
  if (!section) return;

  const items = getRecentlyViewed().filter((item) => !excludeId || item._id !== excludeId);
  if (items.length === 0) {
    section.style.display = "none";
    section.innerHTML = "";
    return;
  }

  section.style.display = "block";
  section.innerHTML = `
    <div class="catalog-header" style="margin-bottom: 14px;">
      <div class="catalog-title-wrap">
        <span class="section-accent-bar" aria-hidden="true"></span>
        <h2 style="margin:0; font-size:22px;">Recently Viewed</h2>
        <span class="result-count">${items.length} item${items.length === 1 ? "" : "s"}</span>
      </div>
      <button type="button" class="btn-secondary btn-sm" id="${containerId}ClearBtn">Clear History</button>
    </div>
    <div class="recent-strip">
      ${items
        .map(
          (item) => `
          <article class="recent-card">
            <a class="recent-thumb" href="product.html?id=${encodeURIComponent(item._id)}">
              ${
                item.imageUrl
                  ? `<img src="${escapeHTML(item.imageUrl)}" alt="${escapeHTML(item.name)}" loading="lazy" onerror="this.style.display='none'">`
                  : `<span style="color:var(--muted);font-size:12px;">No Image</span>`
              }
            </a>
            <div class="recent-info">
              <span class="recent-cat">${escapeHTML(item.category || "General")}</span>
              <a class="recent-title" href="product.html?id=${encodeURIComponent(item._id)}">${escapeHTML(item.name)}</a>
              <div class="recent-bottom">
                <span class="product-price" style="font-size:15px;">${formatPrice(item.price)}</span>
                <button type="button" class="btn-sm recent-add-btn" data-id="${escapeHTML(item._id)}" ${Number(item.stock ?? 0) > 0 ? "" : "disabled"}>
                  ${Number(item.stock ?? 0) > 0 ? "+ Cart" : "Sold Out"}
                </button>
              </div>
            </div>
          </article>
        `
        )
        .join("")}
    </div>
  `;

  document.getElementById(`${containerId}ClearBtn`)?.addEventListener("click", () => {
    clearRecentlyViewed();
    renderRecentlyViewedSection(containerId, excludeId);
    showToast("Recently viewed history cleared");
  });

  section.querySelectorAll(".recent-add-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = items.find((i) => i._id === btn.dataset.id);
      if (target) addToCart(target, 1, true);
    });
  });
}

function getProductSkeletonsHTML(count = 5) {
  return Array.from({ length: count })
    .map(
      () => `
      <div class="product-card skeleton-card" aria-hidden="true">
        <div class="skeleton-box" style="height: 185px; margin-bottom: 12px;"></div>
        <div class="skeleton-box" style="height: 14px; width: 42%; margin-bottom: 10px;"></div>
        <div class="skeleton-box" style="height: 17px; width: 82%; margin-bottom: 8px;"></div>
        <div class="skeleton-box" style="height: 20px; width: 48%; margin-bottom: 14px;"></div>
        <div class="skeleton-box" style="height: 38px; border-radius: 999px;"></div>
      </div>
    `
    )
    .join("");
}

function openQuickViewModal(product) {
  if (!product) return;
  const images = getProductImages(product);
  const mainImg = images[0] || "";
  const stock = Number(product.stock ?? 0);
  const inStock = stock > 0;
  const price = Number(product.price || 0);
  const originalPrice = Number(product.originalPrice || product.mrp || 0);
  const hasDiscount = Number.isFinite(originalPrice) && originalPrice > price;

  let backdrop = document.getElementById("quickViewBackdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "quickViewBackdrop";
    backdrop.className = "info-modal-backdrop";
    backdrop.innerHTML = `<div class="info-modal quick-view-modal" role="dialog" aria-modal="true" aria-label="Product quick view"></div>`;
    document.body.appendChild(backdrop);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.classList.remove("open");
    });
  }

  const modal = backdrop.querySelector(".quick-view-modal");
  modal.innerHTML = `
    <div class="qv-grid">
      <div class="qv-media">
        ${
          mainImg
            ? `<img src="${escapeHTML(mainImg)}" alt="${escapeHTML(product.name)}">`
            : `<span style="color:var(--muted);">No Image</span>`
        }
      </div>
      <div class="qv-body">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
          <span class="product-category">${escapeHTML(product.category || "Featured")}</span>
          <button type="button" id="qvCloseBtn" class="btn-secondary btn-sm" aria-label="Close quick view">Close</button>
        </div>
        <h3 style="margin:6px 0 8px;font-size:21px;">${escapeHTML(product.name)}</h3>
        <div class="product-price-row" style="margin-bottom:10px;">
          <span class="product-price" style="font-size:22px;">${formatPrice(price)}</span>
          ${hasDiscount ? `<span class="product-mrp">${formatPrice(originalPrice)}</span>` : ""}
          <span class="${!inStock ? "stock-out" : stock <= 5 ? "stock-low" : "stock-ok"}">
            ${!inStock ? "Out of Stock" : stock <= 5 ? `Only ${stock} left` : "In Stock"}
          </span>
        </div>
        <p style="font-size:13.5px;color:var(--text-secondary);line-height:1.6;max-height:110px;overflow-y:auto;margin:0 0 16px;">
          ${escapeHTML(product.description || "High-quality Shopturn essential with fast shipping.")}
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" id="qvAddCartBtn" ${inStock ? "" : "disabled"}>${inStock ? "Add to Cart" : "Out of Stock"}</button>
          <a href="product.html?id=${encodeURIComponent(product._id)}" class="btn btn-secondary">Full Details</a>
        </div>
      </div>
    </div>
  `;

  document.getElementById("qvCloseBtn")?.addEventListener("click", () => {
    backdrop.classList.remove("open");
  });
  document.getElementById("qvAddCartBtn")?.addEventListener("click", () => {
    addToCart(product, 1, true);
    backdrop.classList.remove("open");
  });

  backdrop.classList.add("open");
}

function formatPrice(amount) {
  const num = Number(amount || 0);
  return "₹" + num.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

function updateCartBadge() {
  const badge = document.getElementById("navCartCount");
  if (badge) {
    const count = getCartCount();
    badge.textContent = count;
    if (badge.dataset.mode === "inline") {
      badge.style.display = "inline";
    } else {
      badge.style.display = count > 0 ? "inline-flex" : "none";
    }
  }
}

function showToast(message) {
  const existing = document.querySelector(".toast");
  if (existing) existing.remove();

  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  document.body.appendChild(el);

  setTimeout(() => {
    el.remove();
  }, 2400);
}

function ensureCartDrawer() {
  if (document.getElementById("cartDrawer")) return;

  const backdrop = document.createElement("div");
  backdrop.id = "drawerBackdrop";
  backdrop.className = "drawer-backdrop";
  backdrop.addEventListener("click", closeCartDrawer);

  const drawer = document.createElement("aside");
  drawer.id = "cartDrawer";
  drawer.className = "cart-drawer";
  drawer.setAttribute("aria-label", "Shopping cart drawer");
  drawer.innerHTML = `
    <div class="drawer-header">
      <h3>Your Cart</h3>
      <button type="button" id="closeDrawerBtn" class="btn-secondary btn-sm">Close</button>
    </div>
    <div class="drawer-body" id="drawerBody"></div>
    <div class="drawer-footer" id="drawerFooter"></div>
  `;

  document.body.append(backdrop, drawer);
  document.getElementById("closeDrawerBtn").addEventListener("click", closeCartDrawer);
}

function openCartDrawer() {
  ensureCartDrawer();
  renderCartDrawer();
  document.getElementById("drawerBackdrop")?.classList.add("open");
  document.getElementById("cartDrawer")?.classList.add("open");
}

function closeCartDrawer() {
  document.getElementById("drawerBackdrop")?.classList.remove("open");
  document.getElementById("cartDrawer")?.classList.remove("open");
}

function renderCartDrawer() {
  const body = document.getElementById("drawerBody");
  const footer = document.getElementById("drawerFooter");
  if (!body || !footer) return;

  const cart = getCart();
  if (cart.length === 0) {
    body.innerHTML = `
      <div style="text-align:center; padding: 48px 16px; color: var(--muted);">
        <p style="font-size: 16px; font-weight: 700; color: var(--text);">Your cart is empty</p>
        <p style="font-size: 13.5px;">Add items from the store to see them here.</p>
      </div>
    `;
    footer.innerHTML = `
      <a href="index.html#catalog" class="btn" style="width:100%;">Browse Store</a>
    `;
    return;
  }

  const subtotal = cart.reduce((sum, i) => sum + Number(i.price) * Number(i.qty), 0);

  body.innerHTML = cart
    .map(
      (item) => `
      <div class="cart-item" data-id="${escapeHTML(item.productId)}">
        ${
          item.imageUrl
            ? `<img src="${escapeHTML(item.imageUrl)}" alt="${escapeHTML(item.name)}" style="width:58px;height:58px;" onerror="this.style.display='none'">`
            : ""
        }
        <div class="cart-item-info" style="min-width:130px;">
          <a href="product.html?id=${encodeURIComponent(item.productId)}" style="font-weight:700;color:var(--text);text-decoration:none;font-size:14px;">
            ${escapeHTML(item.name)}
          </a>
          <div style="font-size:13px;color:var(--muted);">${formatPrice(item.price)} × ${item.qty}</div>
          <div style="display:flex;gap:6px;margin-top:6px;align-items:center;">
            <button type="button" class="btn-secondary btn-sm drawer-dec">-</button>
            <span style="font-size:13px;font-weight:700;min-width:18px;text-align:center;">${item.qty}</span>
            <button type="button" class="btn-secondary btn-sm drawer-inc">+</button>
            <button type="button" class="btn-danger btn-sm drawer-rm" style="margin-left:auto;">Remove</button>
          </div>
        </div>
      </div>
    `
    )
    .join("");

  body.querySelectorAll(".cart-item").forEach((row) => {
    const id = row.dataset.id;
    const item = cart.find((c) => c.productId === id);
    row.querySelector(".drawer-dec").addEventListener("click", () => {
      updateCartQty(id, Number(item.qty) - 1);
      renderCartDrawer();
    });
    row.querySelector(".drawer-inc").addEventListener("click", () => {
      updateCartQty(id, Number(item.qty) + 1);
      renderCartDrawer();
    });
    row.querySelector(".drawer-rm").addEventListener("click", () => {
      removeFromCart(id);
      renderCartDrawer();
    });
  });

  footer.innerHTML = `
    <div class="summary-row" style="margin-top:0; font-weight:700; color:var(--text);">
      <span>Subtotal (${getCartCount()} items)</span>
      <span>${formatPrice(subtotal)}</span>
    </div>
    <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px;">
      <a href="cart.html" class="btn btn-secondary">View Cart</a>
      <button type="button" id="drawerCheckoutBtn">Checkout</button>
    </div>
  `;

  document.getElementById("drawerCheckoutBtn").addEventListener("click", () => {
    clearBuyNowItem();
    window.location.href = getToken() ? "checkout.html" : "login.html?redirect=checkout.html";
  });
}

function getLogoBagSVG(color = "#2563eb", innerColor = "#ffffff") {
  return `
    <svg width="40" height="40" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="shopturnBagGrad" x1="8" y1="12" x2="36" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#60a5fa"/>
          <stop offset="45%" stop-color="${color}"/>
          <stop offset="100%" stop-color="#1e40af"/>
        </linearGradient>
      </defs>
      <path d="M15 14V11C15 7.13 18.13 4 22 4C25.87 4 29 7.13 29 11V14" stroke="#1d4ed8" stroke-width="3.2" stroke-linecap="round"/>
      <rect x="7" y="13" width="30" height="26" rx="8" fill="url(#shopturnBagGrad)"/>
      <rect x="9" y="15" width="26" height="5" rx="2.5" fill="rgba(255,255,255,0.18)"/>
      <circle cx="15" cy="18" r="1.6" fill="#1e3a8a"/>
      <circle cx="29" cy="18" r="1.6" fill="#1e3a8a"/>
      <text x="22" y="32" text-anchor="middle" fill="${innerColor}" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="17" font-weight="800">S</text>
    </svg>
  `;
}

function openInfoModal(title, bodyHtml) {
  let backdrop = document.getElementById("infoModalBackdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "infoModalBackdrop";
    backdrop.className = "info-modal-backdrop";
    backdrop.innerHTML = `
      <div class="info-modal" role="dialog" aria-modal="true" aria-labelledby="infoModalTitle">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;">
          <h3 id="infoModalTitle" style="margin:0;font-size:20px;"></h3>
          <button type="button" id="infoModalClose" class="btn-secondary btn-sm">Close</button>
        </div>
        <div id="infoModalBody" style="font-size:14px;color:var(--text-secondary);line-height:1.65;"></div>
      </div>
    `;
    document.body.appendChild(backdrop);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.classList.remove("open");
    });
    document.getElementById("infoModalClose").addEventListener("click", () => {
      backdrop.classList.remove("open");
    });
  }
  document.getElementById("infoModalTitle").textContent = title;
  document.getElementById("infoModalBody").innerHTML = bodyHtml;
  backdrop.classList.add("open");
}

function showConfirmModal(title, message, confirmLabel = "Confirm") {
  return new Promise((resolve) => {
    let backdrop = document.getElementById("confirmModalBackdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "confirmModalBackdrop";
      backdrop.className = "info-modal-backdrop";
      backdrop.innerHTML = `
        <div class="info-modal" role="dialog" aria-modal="true" aria-labelledby="confirmModalTitle" style="max-width:420px;">
          <h3 id="confirmModalTitle" style="margin:0 0 8px;font-size:18px;"></h3>
          <p id="confirmModalMessage" style="margin:0 0 18px;font-size:14px;color:var(--text-secondary);"></p>
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button type="button" id="confirmCancelBtn" class="btn-secondary btn-sm">Cancel</button>
            <button type="button" id="confirmOkBtn" class="btn-danger btn-sm"></button>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);
    }

    document.getElementById("confirmModalTitle").textContent = title;
    document.getElementById("confirmModalMessage").textContent = message;
    const okBtn = document.getElementById("confirmOkBtn");
    const cancelBtn = document.getElementById("confirmCancelBtn");
    okBtn.textContent = confirmLabel;

    const cleanup = (result) => {
      backdrop.classList.remove("open");
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      backdrop.onclick = null;
      resolve(result);
    };

    okBtn.onclick = () => cleanup(true);
    cancelBtn.onclick = () => cleanup(false);
    backdrop.onclick = (e) => {
      if (e.target === backdrop) cleanup(false);
    };
    backdrop.classList.add("open");
  });
}

const INFO_PAGES = {
  about: {
    title: "About Shopturn",
    body: "<p><strong>Shopturn</strong> is your one-stop destination for curated electronics, fashion, footwear, accessories, and everyday essentials at unbeatable prices.</p><p>We focus on fast dispatch across India, verified buyer reviews, live stock transparency, and flexible Cash on Delivery &amp; online payments.</p>",
  },
  faqs: {
    title: "Frequently Asked Questions",
    body: "<p><strong>How long does delivery take?</strong><br>Orders dispatch within 24 hours and typically arrive in 2–5 business days.</p><p><strong>What payment methods are accepted?</strong><br>You can pay via Cash on Delivery (COD) or securely online via UPI, cards, and netbanking.</p>",
  },
  shipping: {
    title: "Shipping Policy",
    body: "<p>We offer free standard shipping on all Shopturn orders across India. Live tracking updates are available under <strong>My Orders</strong> as soon as your order ships.</p>",
  },
  returns: {
    title: "Return Policy",
    body: "<p>Eligible items can be returned or exchanged within 7 days of delivery in original unused condition with tags and packaging intact.</p>",
  },
  privacy: {
    title: "Privacy Policy",
    body: "<p>Your personal details and shipping addresses are encrypted and used strictly to fulfill orders and provide order status updates.</p>",
  },
  terms: {
    title: "Terms & Conditions",
    body: "<p>All listed prices are in Indian Rupees (₹) inclusive of applicable taxes. Inventory updates in real time upon order confirmation.</p>",
  },
};

function renderFooter() {
  if (document.querySelector(".site-footer")) return;
  const footer = document.createElement("footer");
  footer.className = "site-footer";
  footer.id = "footerContact";
  footer.innerHTML = `
    <div class="footer-grid">
      <div>
        <div class="footer-brand-row">
          ${getLogoBagSVG("#ffffff", "#0d1930")}
          <div>
            <div class="footer-brand-title">Shopturn</div>
            <div class="footer-brand-sub">Shop Smart &bull; Live Better</div>
          </div>
        </div>
        <p class="footer-desc">Your one-stop destination for the best products at the best prices.</p>
        <div class="footer-socials" aria-label="Social media">
          <a href="#footerContact" class="footer-social-btn" aria-label="Facebook" title="Facebook">f</a>
          <a href="#footerContact" class="footer-social-btn" aria-label="Instagram" title="Instagram">&#9673;</a>
          <a href="#footerContact" class="footer-social-btn" aria-label="YouTube" title="YouTube">&#9654;</a>
          <a href="#footerContact" class="footer-social-btn" aria-label="X" title="X">&#120143;</a>
          <a href="#footerContact" class="footer-social-btn" aria-label="LinkedIn" title="LinkedIn">in</a>
        </div>
      </div>

      <div class="footer-col">
        <h4>Quick Links</h4>
        <ul class="footer-list">
          <li><a href="index.html">Home</a></li>
          <li><a href="index.html#catalog">Shop</a></li>
          <li><a href="index.html#categoryStrip">Categories</a></li>
          <li><a href="#about" data-info="about">About</a></li>
          <li><a href="#footerContact">Contact</a></li>
        </ul>
      </div>

      <div class="footer-col">
        <h4>Customer Support</h4>
        <ul class="footer-list">
          <li><a href="#faqs" data-info="faqs">FAQs</a></li>
          <li><a href="#shipping" data-info="shipping">Shipping Policy</a></li>
          <li><a href="#returns" data-info="returns">Return Policy</a></li>
          <li><a href="#privacy" data-info="privacy">Privacy Policy</a></li>
          <li><a href="#terms" data-info="terms">Terms &amp; Conditions</a></li>
        </ul>
      </div>

      <div class="footer-col">
        <h4>Contact Us</h4>
        <ul class="footer-list">
          <li>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
            <a href="mailto:support@shopturn.in">support@shopturn.in</a>
          </li>
          <li>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            <span>+91 98765 43210</span>
          </li>
          <li>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
            <span>Noida, India</span>
          </li>
        </ul>
      </div>

      <div class="footer-signature" aria-hidden="true">
        <div class="signature-script">Shopturn</div>
        <div class="signature-sub">&mdash; Shop Smart!</div>
      </div>
    </div>
    <div class="footer-bottom">
      &copy; 2026 Shopturn. All rights reserved.
    </div>
  `;
  document.body.appendChild(footer);

  footer.querySelectorAll("[data-info]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const entry = INFO_PAGES[link.dataset.info];
      if (entry) openInfoModal(entry.title, entry.body);
    });
  });
}

function renderNavbar(activePage = "") {
  const header = document.getElementById("navbar");
  if (!header) return;

  const token = getToken();
  const user = getUser();
  const adminUser = isAdmin();
  const initials = (user?.name || "U").trim().charAt(0).toUpperCase();
  const cartCount = getCartCount();

  if (activePage === "login" || activePage === "register") {
    header.className = "auth-navbar";
    header.innerHTML = `
      <div class="auth-nav-inner">
        <a href="index.html" class="admin-brand">
          <span class="admin-brand-mark">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M8 8V6.5C8 4.57 9.57 3 11.5 3H12.5C14.43 3 16 4.57 16 6.5V8" stroke="#111827" stroke-width="2.2" stroke-linecap="round"/>
              <rect x="4" y="7.5" width="16" height="13.5" rx="3" fill="#f59e0b"/>
              <path d="M10.5 12.5L13.5 14.5L11.8 15.2L12.5 17.2L11.2 17.7L10.5 15.7L9.3 16.5L10.5 12.5Z" fill="#111827"/>
            </svg>
          </span>
          <span class="admin-brand-text">Shopturn<span class="admin-brand-dot"></span></span>
        </a>

        <nav class="admin-nav-links" aria-label="Auth navigation">
          <a href="index.html" class="admin-nav-link">Shop</a>
          <button type="button" id="navCartTrigger" class="admin-nav-link admin-nav-btn">
            Cart (<span id="navCartCount" data-mode="inline">${cartCount}</span>)
          </button>
          <a href="login.html" class="admin-nav-link ${activePage === "login" ? "active" : ""}">Login</a>
          <a href="register.html" class="admin-nav-link ${activePage === "register" ? "active" : ""}">Register</a>
        </nav>
      </div>
    `;

    document.getElementById("navCartTrigger")?.addEventListener("click", openCartDrawer);
    ensureCartDrawer();
    return;
  }

  if (activePage === "admin") {
    header.className = "admin-navbar";
    header.innerHTML = `
      <div class="admin-nav-inner">
        <a href="index.html" class="admin-brand">
          <span class="admin-brand-mark">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M8 8V6.5C8 4.57 9.57 3 11.5 3H12.5C14.43 3 16 4.57 16 6.5V8" stroke="#111827" stroke-width="2.2" stroke-linecap="round"/>
              <rect x="4" y="7.5" width="16" height="13.5" rx="3" fill="#f59e0b"/>
              <path d="M10.5 12.5L13.5 14.5L11.8 15.2L12.5 17.2L11.2 17.7L10.5 15.7L9.3 16.5L10.5 12.5Z" fill="#111827"/>
            </svg>
          </span>
          <span class="admin-brand-text">Shopturn<span class="admin-brand-dot"></span></span>
        </a>

        <nav class="admin-nav-links" aria-label="Admin navigation">
          <a href="index.html" class="admin-nav-link">Shop</a>
          <button type="button" id="navCartTrigger" class="admin-nav-link admin-nav-btn">
            Cart (<span id="navCartCount" data-mode="inline">${cartCount}</span>)
          </button>
          <span class="admin-nav-greeting">Hi, ${escapeHTML(user?.name || "Admin User")}</span>
          <a href="admin.html" class="admin-nav-link active">Admin</a>
          <button type="button" id="navLogoutBtn" class="admin-logout-btn">Logout</button>
        </nav>
      </div>
    `;

    document.getElementById("navLogoutBtn")?.addEventListener("click", logout);
    document.getElementById("navCartTrigger")?.addEventListener("click", openCartDrawer);
    ensureCartDrawer();
    renderFooter();
    return;
  }

  const wishlistCount = getWishlist().length;

  header.className = "navbar";
  header.innerHTML = `
    <div class="nav-inner">
      <a href="index.html" class="brand">
        <span class="brand-bag">${getLogoBagSVG("#2563eb", "#ffffff")}</span>
        <span class="brand-text-group">
          <span class="brand-name">Shop<span>turn</span></span>
          <span class="brand-tagline">Shop Smart &bull; Live Better</span>
        </span>
      </a>

      <nav class="nav-links" aria-label="Main navigation">
        <a href="index.html" class="${activePage === "shop" ? "active" : ""}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.2 3 10.6V21a1 1 0 0 0 1 1h5.5v-6.5h5V22H20a1 1 0 0 0 1-1V10.6L12 3.2z"/></svg>
          <span>Home</span>
        </a>

        <div class="nav-dropdown">
          <a href="index.html#catalog" class="nav-dropdown-trigger">
            Shop
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m6 9 6 6 6-6"/></svg>
          </a>
          <div class="nav-dropdown-menu">
            <a href="index.html#catalog">Trending Products</a>
            <a href="index.html?sort=popular#catalog">Most Popular</a>
            <a href="index.html?sort=newest#catalog">New Arrivals</a>
            <a href="index.html?sort=price_asc#catalog">Best Value</a>
            <a href="cart.html">Shopping Cart</a>
            ${token ? `<a href="myorder.html">My Orders</a>` : ""}
          </div>
        </div>

        <div class="nav-dropdown">
          <button type="button" class="nav-btn nav-dropdown-trigger">
            Categories
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          <div class="nav-dropdown-menu">
            ${STORE_CATEGORIES.map(
              (cat) => `<a href="index.html?category=${encodeURIComponent(cat)}#catalog" data-nav-cat="${escapeHTML(cat)}">${escapeHTML(cat)}</a>`
            ).join("")}
          </div>
        </div>

        <a href="#about" id="navAboutLink">About</a>
        <a href="#footerContact">Contact</a>

        ${
          token
            ? `<a href="myorder.html" class="${activePage === "orders" ? "active" : ""}">My Orders</a>`
            : ""
        }
        ${
          adminUser
            ? `<a href="admin.html" class="${activePage === "admin" ? "active" : ""}">Admin</a>`
            : ""
        }
      </nav>

      <div class="nav-search">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input
          type="search"
          id="navSearchInput"
          placeholder="Search products, categories..."
          aria-label="Search products"
          autocomplete="off"
        >
        <div id="navSearchSuggestions" class="nav-search-suggestions" role="listbox" aria-label="Search suggestions"></div>
      </div>

      <div class="nav-actions">
        <button type="button" id="navThemeToggle" class="cart-icon-btn theme-toggle-btn" aria-label="Toggle dark mode" title="Toggle dark mode">
          ${getThemeIconSVG(getSavedTheme())}
        </button>

        <button type="button" id="navWishlistTrigger" class="cart-icon-btn" aria-label="Wishlist" title="Wishlist">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
          <span id="navWishlistCount" class="cart-badge" style="display:${wishlistCount > 0 ? "inline-flex" : "none"};">${wishlistCount}</span>
        </button>

        <button type="button" id="navCartTrigger" class="cart-icon-btn" aria-label="Shopping cart" title="Cart">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
          <span id="navCartCount" class="cart-badge" style="display:${cartCount > 0 ? "inline-flex" : "none"};">${cartCount}</span>
        </button>

        ${
          token
            ? `<div class="nav-dropdown user-dropdown">
                 <button type="button" class="nav-user-chip" aria-label="Account menu">
                   <span class="user-avatar">${escapeHTML(initials)}</span>
                   <span>Hi, ${escapeHTML((user?.name || "Account").split(" ")[0])}</span>
                   <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m6 9 6 6 6-6"/></svg>
                 </button>
                 <div class="nav-dropdown-menu" style="left:auto; right:0;">
                   <a href="myorder.html">My Orders</a>
                   ${adminUser ? `<a href="admin.html">Admin Dashboard</a>` : ""}
                   <button type="button" id="navLogoutBtn">Logout</button>
                 </div>
               </div>`
            : `<div class="nav-auth-group">
                 <span class="nav-auth-icon" aria-hidden="true">
                   <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
                 </span>
                 <div class="nav-auth-links">
                   <a href="login.html">Login /</a>
                   <a href="register.html">Sign Up</a>
                 </div>
               </div>`
        }
      </div>
    </div>
  `;

  document.getElementById("navLogoutBtn")?.addEventListener("click", logout);
  document.getElementById("navThemeToggle")?.addEventListener("click", toggleTheme);
  document.getElementById("navWishlistTrigger")?.addEventListener("click", openWishlistDrawer);
  applyTheme(getSavedTheme());

  document.getElementById("navAboutLink")?.addEventListener("click", (e) => {
    e.preventDefault();
    openInfoModal(INFO_PAGES.about.title, INFO_PAGES.about.body);
  });

  document.getElementById("navCartTrigger")?.addEventListener("click", () => {
    if (activePage === "cart") {
      window.location.href = "cart.html";
    } else {
      openCartDrawer();
    }
  });

  const navSearchInput = document.getElementById("navSearchInput");
  if (navSearchInput) {
    const initialSearch = new URLSearchParams(window.location.search).get("search");
    if (initialSearch) navSearchInput.value = initialSearch;

    navSearchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const term = navSearchInput.value.trim();
        if (typeof window.__shopturnSetSearch === "function") {
          window.__shopturnSetSearch(term);
          document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
        } else {
          window.location.href = term
            ? `index.html?search=${encodeURIComponent(term)}#catalog`
            : "index.html#catalog";
        }
      }
    });
  }

  header.querySelectorAll("[data-nav-cat]").forEach((link) => {
    link.addEventListener("click", (e) => {
      if (typeof window.__shopturnSelectCategory === "function") {
        e.preventDefault();
        window.__shopturnSelectCategory(link.dataset.navCat);
        document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
      }
    });
  });

  header.querySelectorAll(".nav-user-chip, button.nav-dropdown-trigger").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const parent = btn.closest(".nav-dropdown");
      if (!parent) return;
      const wasOpen = parent.classList.contains("open");
      header.querySelectorAll(".nav-dropdown.open").forEach((d) => d.classList.remove("open"));
      if (!wasOpen) parent.classList.add("open");
    });
  });

  if (!window.__shopturnDropdownDismissBound) {
    window.__shopturnDropdownDismissBound = true;
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".nav-dropdown")) {
        document.querySelectorAll(".nav-dropdown.open").forEach((d) => d.classList.remove("open"));
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".nav-dropdown.open").forEach((d) => d.classList.remove("open"));
      }
    });
  }

  ensureCartDrawer();
  renderFooter();
}
