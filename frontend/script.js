renderNavbar("shop");

const categoryFilter = document.getElementById("categoryFilter");
const sortFilter = document.getElementById("sortFilter");
const catalogTitleEl = document.getElementById("catalogTitle");
const resultCountEl = document.getElementById("resultCount");
const statusEl = document.getElementById("status");
const productsContainer = document.getElementById("products");
const viewAllBtn = document.getElementById("viewAllBtn");
const categoryCards = document.querySelectorAll(".category-card");

let currentSearch = "";
let categoriesLoaded = false;
let allCategories = [...STORE_CATEGORIES];

function getSearchInput() {
  return document.getElementById("navSearchInput");
}

function initHeroCarousel() {
  const slidesEl = document.getElementById("heroSlides");
  const prevBtn = document.getElementById("heroPrev");
  const nextBtn = document.getElementById("heroNext");
  const dots = document.querySelectorAll(".hero-dot");
  const banner = document.querySelector(".hero-banner");
  if (!slidesEl || dots.length === 0) return;

  let index = 0;
  const total = dots.length;
  let timer = null;

  function goTo(nextIndex) {
    index = (nextIndex + total) % total;
    slidesEl.style.transform = `translateX(-${index * 100}%)`;
    dots.forEach((dot, i) => dot.classList.toggle("active", i === index));
  }

  function startAuto() {
    stopAuto();
    timer = setInterval(() => goTo(index + 1), 6000);
  }

  function stopAuto() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  prevBtn?.addEventListener("click", () => {
    goTo(index - 1);
    startAuto();
  });

  nextBtn?.addEventListener("click", () => {
    goTo(index + 1);
    startAuto();
  });

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      goTo(Number(dot.dataset.slide || 0));
      startAuto();
    });
  });

  banner?.addEventListener("mouseenter", stopAuto);
  banner?.addEventListener("mouseleave", startAuto);

  document.querySelectorAll("[data-hero-cat]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      selectCategory(link.dataset.heroCat);
      document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
    });
  });

  startAuto();
}

function populateCategories(products) {
  const dynamicCats = products
    .map((p) => (p.category || "").trim())
    .filter(Boolean);

  const merged = new Set([...STORE_CATEGORIES, ...dynamicCats]);
  allCategories = Array.from(merged).sort((a, b) => a.localeCompare(b));

  const current = categoryFilter.value;
  categoryFilter.innerHTML = '<option value="all">All Categories</option>';
  allCategories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    categoryFilter.appendChild(opt);
  });

  if (allCategories.some((c) => c.toLowerCase() === current.toLowerCase())) {
    const match = allCategories.find((c) => c.toLowerCase() === current.toLowerCase());
    categoryFilter.value = match;
  }
}

function syncCategoryCards() {
  const active = (categoryFilter.value || "all").toLowerCase();
  categoryCards.forEach((card) => {
    const cardCat = (card.dataset.category || "").toLowerCase();
    card.classList.toggle("active", active !== "all" && cardCat === active);
  });

  if (catalogTitleEl) {
    catalogTitleEl.textContent =
      categoryFilter.value && categoryFilter.value !== "all"
        ? categoryFilter.value
        : "Featured Products";
  }
}

function selectCategory(cat) {
  if (!cat || cat === "all") {
    categoryFilter.value = "all";
  } else {
    const existingOpt = Array.from(categoryFilter.options).find(
      (opt) => opt.value.toLowerCase() === cat.toLowerCase()
    );
    if (!existingOpt) {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      categoryFilter.appendChild(opt);
    }
    categoryFilter.value = existingOpt ? existingOpt.value : cat;
  }
  syncCategoryCards();
  loadProducts();
}

window.__shopturnSelectCategory = selectCategory;
window.__shopturnSetSearch = function (term) {
  currentSearch = term || "";
  const input = getSearchInput();
  if (input) input.value = currentSearch;
  loadProducts();
};

async function loadProducts() {
  try {
    statusEl.textContent = "";
    const params = new URLSearchParams();
    const searchInput = getSearchInput();
    const search = (searchInput ? searchInput.value : currentSearch).trim();
    const category = categoryFilter.value;
    const sort = sortFilter.value;

    if (search) params.set("search", search);
    if (category && category !== "all") params.set("category", category);
    if (sort) params.set("sort", sort);

    const queryString = params.toString();
    const url = queryString
      ? `${API_BASE}/products?${queryString}`
      : `${API_BASE}/products`;

    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load products.");
    }

    const products = Array.isArray(data) ? data : data.products;
    if (!Array.isArray(products)) {
      throw new Error("The backend did not return a product list.");
    }

    if (!categoriesLoaded) {
      populateCategories(products);
      categoriesLoaded = true;
    }

    syncCategoryCards();
    renderProducts(products);
  } catch (error) {
    console.error("Load products error:", error);
    if (resultCountEl) resultCountEl.textContent = "Unavailable";
    productsContainer.innerHTML = `
      <div class="empty-state">
        <h3>Unable to reach the store API</h3>
        <p style="color:var(--muted);">Make sure the backend server and MongoDB are running.</p>
      </div>
    `;
    statusEl.textContent = error.message;
  }
}

function getCartBtnSVG() {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>`;
}

function renderProducts(products) {
  productsContainer.replaceChildren();
  if (resultCountEl) {
    resultCountEl.textContent = `${products.length} item${products.length === 1 ? "" : "s"}`;
  }

  if (products.length === 0) {
    productsContainer.innerHTML = `
      <div class="empty-state">
        <h3>No products found</h3>
        <p style="color:var(--muted);">Try clearing your search or selecting a different category.</p>
        <button type="button" id="resetFiltersBtn" class="btn-secondary">Reset Filters</button>
      </div>
    `;
    document.getElementById("resetFiltersBtn")?.addEventListener("click", resetAllFilters);
    return;
  }

  products.forEach((product) => {
    const imgUrl = getProductImage(product);
    const stock = Number(product.stock ?? 0);
    const inStock = stock > 0;
    const stockClass = !inStock ? "stock-out" : stock <= 5 ? "stock-low" : "stock-ok";
    const stockLabel = !inStock ? "Out of Stock" : stock <= 5 ? `Only ${stock} left` : "In Stock";

    const price = Number(product.price || 0);
    const originalPrice = Number(product.originalPrice || product.mrp || 0);
    const hasDiscount = Number.isFinite(originalPrice) && originalPrice > price;
    const discountPct = hasDiscount
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : Number(product.discountPercent || 0);

    const hasRating = Number.isFinite(Number(product.rating)) && Number(product.rating) > 0;
    const ratingVal = hasRating ? Number(product.rating).toFixed(1) : null;
    const reviewCount = Number(product.numReviews || product.reviewCount || 0);

    const card = document.createElement("article");
    card.className = "product-card";

    card.innerHTML = `
      <div>
        <a class="product-thumb" href="product.html?id=${encodeURIComponent(product._id)}">
          ${discountPct > 0 ? `<span class="discount-badge">-${discountPct}%</span>` : ""}
          ${
            imgUrl
              ? `<img src="${escapeHTML(imgUrl)}" alt="${escapeHTML(product.name)}" onerror="this.style.display='none'">`
              : `<span style="color: var(--muted); font-size: 13px;">No Image</span>`
          }
        </a>
        <a class="product-title" href="product.html?id=${encodeURIComponent(product._id)}">
          ${escapeHTML(product.name || "Unnamed product")}
        </a>
        <div class="product-price-row">
          <span class="product-price">${formatPrice(price)}</span>
          ${hasDiscount ? `<span class="product-mrp">${formatPrice(originalPrice)}</span>` : ""}
        </div>
        <div class="product-rating-row">
          ${
            ratingVal
              ? `<span class="rating-stars">
                   <span class="star">&#9733;</span> ${ratingVal}
                   ${reviewCount > 0 ? `<span class="rating-count">(${reviewCount})</span>` : ""}
                 </span>`
              : `<span class="product-category" style="margin:0;">${escapeHTML(product.category || "General")}</span>`
          }
          <span class="${stockClass}">${stockLabel}</span>
        </div>
      </div>
      <button type="button" class="add-cart-btn" ${inStock ? "" : "disabled"}>
        ${getCartBtnSVG()}
        <span>${inStock ? "Add to Cart" : "Out of Stock"}</span>
      </button>
    `;

    const addBtn = card.querySelector(".add-cart-btn");
    if (addBtn && inStock) {
      addBtn.addEventListener("click", () => {
        addToCart(product, 1, true);
        addBtn.innerHTML = `<span>Added &#10003;</span>`;
        setTimeout(() => {
          addBtn.innerHTML = `${getCartBtnSVG()}<span>Add to Cart</span>`;
        }, 900);
      });
    }

    productsContainer.appendChild(card);
  });
}

function resetAllFilters() {
  const input = getSearchInput();
  if (input) input.value = "";
  currentSearch = "";
  categoryFilter.value = "all";
  sortFilter.value = "newest";
  syncCategoryCards();
  loadProducts();
}

categoryCards.forEach((card) => {
  card.addEventListener("click", () => {
    const clicked = card.dataset.category;
    const isAlreadyActive = categoryFilter.value.toLowerCase() === clicked.toLowerCase();
    selectCategory(isAlreadyActive ? "all" : clicked);
  });
});

let searchTimer;
const navSearchInput = getSearchInput();
if (navSearchInput) {
  navSearchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadProducts, 220);
  });
}

categoryFilter.addEventListener("change", () => {
  syncCategoryCards();
  loadProducts();
});
sortFilter.addEventListener("change", loadProducts);
viewAllBtn?.addEventListener("click", () => {
  resetAllFilters();
  document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
});

document.getElementById("newsletterForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const emailInput = document.getElementById("newsletterEmail");
  const email = emailInput?.value.trim();
  if (!email) return;
  showToast(`Subscribed ${email} to Shopturn deals!`);
  emailInput.value = "";
});

// Apply URL query parameters if navigated from another page
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("search")) {
  currentSearch = urlParams.get("search");
  if (navSearchInput) navSearchInput.value = currentSearch;
}
if (urlParams.get("sort") && ["newest", "price_asc", "price_desc"].includes(urlParams.get("sort"))) {
  sortFilter.value = urlParams.get("sort");
}
if (urlParams.get("category")) {
  selectCategory(urlParams.get("category"));
} else {
  loadProducts();
}

initHeroCarousel();
