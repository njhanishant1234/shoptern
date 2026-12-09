renderNavbar("shop");

const categoryFilter = document.getElementById("categoryFilter");
const sortFilter = document.getElementById("sortFilter");
const catalogTitleEl = document.getElementById("catalogTitle");
const resultCountEl = document.getElementById("resultCount");
const statusEl = document.getElementById("status");
const productsContainer = document.getElementById("products");
const viewAllBtn = document.getElementById("viewAllBtn");
const categoryCards = document.querySelectorAll(".category-card");
const toggleAdvFiltersBtn = document.getElementById("toggleAdvFiltersBtn");
const advancedFiltersPanel = document.getElementById("advancedFiltersPanel");
const catalogSearchInput = document.getElementById("catalogSearchInput");
const minPriceInput = document.getElementById("minPriceInput");
const maxPriceInput = document.getElementById("maxPriceInput");
const minRatingFilter = document.getElementById("minRatingFilter");
const inStockFilter = document.getElementById("inStockFilter");
const applyAdvFiltersBtn = document.getElementById("applyAdvFiltersBtn");
const clearAdvFiltersBtn = document.getElementById("clearAdvFiltersBtn");
const activeFilterChipsEl = document.getElementById("activeFilterChips");

let currentSearch = "";
let categoriesLoaded = false;
let allCategories = [...STORE_CATEGORIES];
let cachedCatalogProducts = [];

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
    slidesEl.querySelectorAll(".hero-slide").forEach((slide, i) => {
      slide.classList.toggle("is-active", i === index);
    });
  }
  goTo(0);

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

  const isFiltered = Boolean(categoryFilter.value && categoryFilter.value !== "all");
  if (catalogTitleEl) {
    catalogTitleEl.textContent = isFiltered ? categoryFilter.value : "Trending Products";
  }
  const flameEl = document.getElementById("trendingFlame");
  if (flameEl) {
    flameEl.style.display = isFiltered ? "none" : "inline";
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
  if (catalogSearchInput) catalogSearchInput.value = currentSearch;
  loadProducts();
};

function renderProductSkeletons(count = 5) {
  productsContainer.innerHTML = getProductSkeletonsHTML(count);
}

function getEffectiveSearchTerm() {
  const navVal = getSearchInput()?.value ?? "";
  const catVal = catalogSearchInput?.value ?? "";
  return (navVal || catVal || currentSearch).trim();
}

function renderActiveFilterChips() {
  if (!activeFilterChipsEl) return;
  const chips = [];
  const search = getEffectiveSearchTerm();
  const category = categoryFilter?.value || "all";
  const minPrice = minPriceInput?.value.trim();
  const maxPrice = maxPriceInput?.value.trim();
  const minRating = Number(minRatingFilter?.value || 0);
  const inStock = Boolean(inStockFilter?.checked);

  if (search) chips.push({ key: "search", label: `Search: "${search}"` });
  if (category !== "all") chips.push({ key: "category", label: `Category: ${category}` });
  if (minPrice) chips.push({ key: "minPrice", label: `Min: ₹${minPrice}` });
  if (maxPrice) chips.push({ key: "maxPrice", label: `Max: ₹${maxPrice}` });
  if (minRating > 0) chips.push({ key: "minRating", label: `${minRating}★ & up` });
  if (inStock) chips.push({ key: "inStock", label: "In Stock Only" });

  if (chips.length === 0) {
    activeFilterChipsEl.innerHTML = "";
    return;
  }

  activeFilterChipsEl.innerHTML =
    chips
      .map(
        (c) => `
        <button type="button" class="filter-chip" data-clear="${c.key}">
          <span>${escapeHTML(c.label)}</span>
          <span aria-hidden="true">&times;</span>
        </button>
      `
      )
      .join("") +
    `<button type="button" class="filter-chip filter-chip--clear" data-clear="all">Clear All</button>`;

  activeFilterChipsEl.querySelectorAll(".filter-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.clear;
      if (key === "all") {
        resetAllFilters();
        return;
      }
      if (key === "search") {
        currentSearch = "";
        if (getSearchInput()) getSearchInput().value = "";
        if (catalogSearchInput) catalogSearchInput.value = "";
      } else if (key === "category") {
        categoryFilter.value = "all";
      } else if (key === "minPrice" && minPriceInput) {
        minPriceInput.value = "";
      } else if (key === "maxPrice" && maxPriceInput) {
        maxPriceInput.value = "";
      } else if (key === "minRating" && minRatingFilter) {
        minRatingFilter.value = "0";
      } else if (key === "inStock" && inStockFilter) {
        inStockFilter.checked = false;
      }
      syncCategoryCards();
      loadProducts();
    });
  });
}

function applyClientFiltersAndSort(rawProducts) {
  const search = getEffectiveSearchTerm().toLowerCase();
  const category = (categoryFilter?.value || "all").toLowerCase();
  const minPrice = minPriceInput?.value.trim() ? Number(minPriceInput.value) : null;
  const maxPrice = maxPriceInput?.value.trim() ? Number(maxPriceInput.value) : null;
  const minRating = Number(minRatingFilter?.value || 0);
  const inStock = Boolean(inStockFilter?.checked);
  const sort = sortFilter?.value || "newest";

  let list = rawProducts.filter((p) => {
    if (search) {
      const hay = `${p.name || ""} ${p.description || ""} ${p.category || ""}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    if (category !== "all" && (p.category || "").toLowerCase() !== category) {
      return false;
    }
    const price = Number(p.price || 0);
    if (Number.isFinite(minPrice) && price < minPrice) return false;
    if (Number.isFinite(maxPrice) && price > maxPrice) return false;
    if (inStock && Number(p.stock ?? 0) <= 0) return false;
    if (minRating > 0 && Number(p.rating || 0) < minRating) return false;
    return true;
  });

  if (sort === "price_asc") {
    list.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
  } else if (sort === "price_desc") {
    list.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
  } else if (sort === "popular") {
    list.sort((a, b) => {
      const scoreA = Number(a.popularityScore ?? (Number(a.soldCount || 0) * 3 + Number(a.numReviews || 0) * 2 + Number(a.rating || 0)));
      const scoreB = Number(b.popularityScore ?? (Number(b.soldCount || 0) * 3 + Number(b.numReviews || 0) * 2 + Number(b.rating || 0)));
      return scoreB - scoreA || Number(b.rating || 0) - Number(a.rating || 0);
    });
  } else if (sort === "rating") {
    list.sort(
      (a, b) =>
        Number(b.rating || 0) - Number(a.rating || 0) ||
        Number(b.numReviews || 0) - Number(a.numReviews || 0)
    );
  }

  return list;
}

async function loadProducts() {
  try {
    statusEl.textContent = "";
    renderProductSkeletons();
    renderActiveFilterChips();

    const params = new URLSearchParams();
    const search = getEffectiveSearchTerm();
    const category = categoryFilter.value;
    const sort = sortFilter.value;
    const minPrice = minPriceInput?.value.trim();
    const maxPrice = maxPriceInput?.value.trim();
    const minRating = Number(minRatingFilter?.value || 0);
    const inStock = Boolean(inStockFilter?.checked);

    if (search) params.set("search", search);
    if (category && category !== "all") params.set("category", category);
    if (sort) params.set("sort", sort);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (minRating > 0) params.set("minRating", String(minRating));
    if (inStock) params.set("inStock", "true");

    const queryString = params.toString();
    const url = queryString
      ? `${API_BASE}/products?${queryString}`
      : `${API_BASE}/products`;

    const { response, data } = await apiFetch(url, {}, 15000);

    if (!response.ok) {
      throw new Error(data?.message || "Unable to load products.");
    }

    const rawProducts = Array.isArray(data) ? data : data?.products;
    if (!Array.isArray(rawProducts)) {
      throw new Error("The backend did not return a product list.");
    }

    if (!queryString) {
      cachedCatalogProducts = rawProducts;
    } else if (cachedCatalogProducts.length === 0) {
      cachedCatalogProducts = rawProducts;
    }

    if (!categoriesLoaded) {
      populateCategories(rawProducts);
      categoriesLoaded = true;
    }

    const products = applyClientFiltersAndSort(rawProducts);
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
    const formattedReviews =
      reviewCount >= 1000
        ? `${(reviewCount / 1000).toFixed(reviewCount % 1000 === 0 ? 0 : 1)}k`
        : String(reviewCount);

    const wishlisted = isWishlisted(product._id);
    const heartSVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="${wishlisted ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;

    const card = document.createElement("article");
    card.className = "product-card";
    const isPopular = Number(product.soldCount || 0) >= 3 || Number(product.popularityScore || 0) >= 8;

    card.innerHTML = `
      <div>
        <div class="product-thumb-wrap">
          ${
            discountPct > 0
              ? `<span class="discount-badge">-${discountPct}%</span>`
              : isPopular
              ? `<span class="popular-badge">Popular</span>`
              : `<span class="cat-badge">${escapeHTML(product.category || "Featured")}</span>`
          }
          <button type="button" class="quick-view-btn" aria-label="Quick view ${escapeHTML(product.name)}" title="Quick View">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button type="button" class="wishlist-btn ${wishlisted ? "active" : ""}" data-id="${escapeHTML(product._id)}" aria-label="Save to wishlist" aria-pressed="${wishlisted}">
            ${heartSVG}
          </button>
          <a class="product-thumb" href="product.html?id=${encodeURIComponent(product._id)}">
            ${
              imgUrl
                ? `<img src="${escapeHTML(imgUrl)}" alt="${escapeHTML(product.name)}" loading="lazy" onerror="this.style.display='none'">`
                : `<span style="color: var(--muted); font-size: 13px;">No Image</span>`
            }
          </a>
        </div>
        <div class="product-rating-row">
          ${
            ratingVal
              ? `<span class="rating-stars">
                   <span class="star">&#9733;</span> ${ratingVal}
                   ${reviewCount > 0 ? `<span class="rating-count">(${formattedReviews})</span>` : ""}
                 </span>`
              : `<span class="rating-stars"><span class="star">&#9733;</span> 4.8</span>`
          }
          ${!inStock || stock <= 5 ? `<span class="${stockClass}">${stockLabel}</span>` : ""}
        </div>
        <a class="product-title" href="product.html?id=${encodeURIComponent(product._id)}">
          ${escapeHTML(product.name || "Unnamed product")}
        </a>
        <div class="product-price-row">
          <span class="product-price">${formatPrice(price)}</span>
          ${hasDiscount ? `<span class="product-mrp">${formatPrice(originalPrice)}</span>` : ""}
        </div>
      </div>
      <button type="button" class="add-cart-btn" ${inStock ? "" : "disabled"}>
        ${getCartBtnSVG()}
        <span>${inStock ? "Add to Cart" : "Out of Stock"}</span>
      </button>
    `;

    card.querySelector(".quick-view-btn")?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openQuickViewModal(product);
    });

    const wishlistBtn = card.querySelector(".wishlist-btn");
    wishlistBtn?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const isNowSaved = toggleWishlist(product);
      wishlistBtn.classList.toggle("active", isNowSaved);
      wishlistBtn.setAttribute("aria-pressed", String(isNowSaved));
      const svg = wishlistBtn.querySelector("svg");
      if (svg) svg.setAttribute("fill", isNowSaved ? "currentColor" : "none");
    });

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
  if (catalogSearchInput) catalogSearchInput.value = "";
  if (minPriceInput) minPriceInput.value = "";
  if (maxPriceInput) maxPriceInput.value = "";
  if (minRatingFilter) minRatingFilter.value = "0";
  if (inStockFilter) inStockFilter.checked = false;
  currentSearch = "";
  categoryFilter.value = "all";
  sortFilter.value = "newest";
  syncCategoryCards();
  loadProducts();
}

function renderSearchSuggestions(term) {
  const box = document.getElementById("navSearchSuggestions");
  if (!box) return;
  const query = (term || "").trim().toLowerCase();
  if (!query || cachedCatalogProducts.length === 0) {
    box.classList.remove("open");
    box.innerHTML = "";
    return;
  }

  const matches = cachedCatalogProducts
    .filter(
      (p) =>
        (p.name || "").toLowerCase().includes(query) ||
        (p.category || "").toLowerCase().includes(query)
    )
    .slice(0, 5);

  if (matches.length === 0) {
    box.innerHTML = `<div class="search-sugg-empty">No quick matches for "${escapeHTML(term)}"</div>`;
    box.classList.add("open");
    return;
  }

  box.innerHTML = matches
    .map((p) => {
      const thumb = getProductImage(p);
      return `
        <a href="product.html?id=${encodeURIComponent(p._id)}" class="search-sugg-item">
          ${
            thumb
              ? `<img src="${escapeHTML(thumb)}" alt="" onerror="this.style.display='none'">`
              : `<span class="search-sugg-placeholder"></span>`
          }
          <span class="search-sugg-meta">
            <strong>${escapeHTML(p.name)}</strong>
            <small>${escapeHTML(p.category || "General")} &bull; ${formatPrice(p.price)}</small>
          </span>
        </a>
      `;
    })
    .join("");
  box.classList.add("open");
}

categoryCards.forEach((card) => {
  card.addEventListener("click", () => {
    const clicked = card.dataset.category;
    if (!clicked) {
      resetAllFilters();
      document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    const isAlreadyActive = categoryFilter.value.toLowerCase() === clicked.toLowerCase();
    selectCategory(isAlreadyActive ? "all" : clicked);
  });
});

document.getElementById("promoCodeBtn")?.addEventListener("click", async () => {
  localStorage.setItem(PROMO_KEY, "WELCOME");
  try {
    await navigator.clipboard?.writeText("WELCOME");
  } catch {
    // Clipboard optional
  }
  showToast("Promo code WELCOME copied! (15% off first order)");
});

let searchTimer;
const navSearchInput = getSearchInput();
if (navSearchInput) {
  navSearchInput.addEventListener("input", () => {
    if (catalogSearchInput) catalogSearchInput.value = navSearchInput.value;
    renderSearchSuggestions(navSearchInput.value);
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadProducts, 220);
  });

  navSearchInput.addEventListener("focus", () => {
    if (navSearchInput.value.trim()) {
      renderSearchSuggestions(navSearchInput.value);
    }
  });
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".nav-search")) {
    document.getElementById("navSearchSuggestions")?.classList.remove("open");
  }
});

toggleAdvFiltersBtn?.addEventListener("click", () => {
  if (!advancedFiltersPanel) return;
  const isHidden = advancedFiltersPanel.hasAttribute("hidden");
  if (isHidden) {
    advancedFiltersPanel.removeAttribute("hidden");
  } else {
    advancedFiltersPanel.setAttribute("hidden", "");
  }
  toggleAdvFiltersBtn.setAttribute("aria-expanded", String(isHidden));
  toggleAdvFiltersBtn.classList.toggle("is-open", isHidden);
});

applyAdvFiltersBtn?.addEventListener("click", () => {
  if (catalogSearchInput && navSearchInput) {
    navSearchInput.value = catalogSearchInput.value;
  }
  loadProducts();
});

clearAdvFiltersBtn?.addEventListener("click", resetAllFilters);

catalogSearchInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    if (navSearchInput) navSearchInput.value = catalogSearchInput.value;
    loadProducts();
  }
});

[minRatingFilter, inStockFilter].forEach((el) => {
  el?.addEventListener("change", loadProducts);
});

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
  if (catalogSearchInput) catalogSearchInput.value = currentSearch;
}
if (urlParams.get("sort") && ["newest", "popular", "rating", "price_asc", "price_desc"].includes(urlParams.get("sort"))) {
  sortFilter.value = urlParams.get("sort");
}
if (urlParams.get("category")) {
  selectCategory(urlParams.get("category"));
} else {
  loadProducts();
}

renderRecentlyViewedSection("recentlyViewedSection");
initHeroCarousel();
