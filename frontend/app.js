const API_HOST = window.location.hostname || "localhost";
const isLocalHost =
  API_HOST === "localhost" ||
  API_HOST === "127.0.0.1" ||
  /^(\d{1,3}\.){3}\d{1,3}$/.test(API_HOST);
const API_BASE = isLocalHost ? `http://${API_HOST}:5000/api` : "/api";
const CART_KEY = "shopturn_cart";
const BUY_NOW_KEY = "shopturn_buy_now";

const STORE_CATEGORIES = [
  "Electronics",
  "Fashion",
  "Shoes",
  "Accessories",
  "Home & Living",
  "Beauty",
  "Sports",
  "Toys",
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

function getProductImage(product) {
  if (!product) return "";
  if (product.imageUrl) return product.imageUrl;
  if (product.image && typeof product.image === "object" && product.image.url) {
    return product.image.url;
  }
  if (typeof product.image === "string") return product.image;
  return "";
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

function getLogoBagSVG(color = "#1d63f0", innerColor = "#ffffff") {
  return `
    <svg width="38" height="38" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M13 13V10.5C13 6.91 15.91 4 19.5 4H20.5C24.09 4 27 6.91 27 10.5V13" stroke="${color}" stroke-width="3" stroke-linecap="round"/>
      <rect x="6" y="12" width="28" height="24" rx="5.5" fill="${color}"/>
      <circle cx="14.5" cy="17.5" r="1.6" fill="${innerColor}"/>
      <circle cx="25.5" cy="17.5" r="1.6" fill="${innerColor}"/>
      <path d="M13.5 23.5C15.4 27.2 24.6 27.2 26.5 23.5" stroke="${innerColor}" stroke-width="2.6" stroke-linecap="round"/>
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

  header.className = "navbar";
  header.innerHTML = `
    <div class="nav-inner">
      <a href="index.html" class="brand">
        <span class="brand-bag">${getLogoBagSVG("#1d63f0", "#ffffff")}</span>
        <span class="brand-text-group">
          <span class="brand-name">Shop<span>turn</span></span>
          <span class="brand-tagline">Shop Smart &bull; Live Better</span>
        </span>
      </a>

      <nav class="nav-links" aria-label="Main navigation">
        <a href="index.html" class="${activePage === "shop" ? "active" : ""}">Home</a>

        <div class="nav-dropdown">
          <a href="index.html#catalog" class="nav-dropdown-trigger">
            Shop
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m6 9 6 6 6-6"/></svg>
          </a>
          <div class="nav-dropdown-menu">
            <a href="index.html#catalog">Featured Products</a>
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
          placeholder="Search products..."
          aria-label="Search products"
        >
      </div>

      <div class="nav-actions">
        ${
          token
            ? `<span class="nav-user-chip">
                 <span class="user-avatar">${escapeHTML(initials)}</span>
                 <span>${escapeHTML(user?.name || "Account")}</span>
               </span>
               <button type="button" id="navLogoutBtn" class="nav-logout-btn">Logout</button>`
            : `<div class="nav-auth-group">
                 <span class="nav-auth-icon" aria-hidden="true">
                   <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
                 </span>
                 <div class="nav-auth-links">
                   <a href="login.html">Login /</a>
                   <a href="register.html">Sign Up</a>
                 </div>
               </div>`
        }

        <button type="button" id="navCartTrigger" class="cart-icon-btn" aria-label="Shopping cart">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
          <span id="navCartCount" class="cart-badge" style="display:${cartCount > 0 ? "inline-flex" : "none"};">${cartCount}</span>
        </button>
      </div>
    </div>
  `;

  document.getElementById("navLogoutBtn")?.addEventListener("click", logout);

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

  ensureCartDrawer();
  renderFooter();
}
