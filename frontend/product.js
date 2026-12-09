renderNavbar("shop");

const params = new URLSearchParams(window.location.search);
const productId = params.get("id");

const detailEl = document.getElementById("productDetail");
const reviewsListEl = document.getElementById("reviewsList");
const reviewSummaryEl = document.getElementById("reviewSummary");
const reviewForm = document.getElementById("reviewForm");
const reviewStatus = document.getElementById("reviewStatus");

let currentProduct = null;

function openImageLightbox(images, startIndex = 0, altText = "Product image") {
  if (!Array.isArray(images) || images.length === 0) return;
  let idx = Math.max(0, Math.min(images.length - 1, startIndex));

  let backdrop = document.getElementById("galleryLightboxBackdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "galleryLightboxBackdrop";
    backdrop.className = "info-modal-backdrop lightbox-backdrop";
    backdrop.innerHTML = `
      <div class="lightbox-dialog" role="dialog" aria-modal="true" aria-label="Product image zoom">
        <button type="button" id="lightboxCloseBtn" class="lightbox-close" aria-label="Close zoom">&times;</button>
        <button type="button" id="lightboxPrevBtn" class="lightbox-nav prev" aria-label="Previous image">&#8249;</button>
        <img id="lightboxImg" src="" alt="">
        <button type="button" id="lightboxNextBtn" class="lightbox-nav next" aria-label="Next image">&#8250;</button>
        <div id="lightboxCounter" class="lightbox-counter"></div>
      </div>
    `;
    document.body.appendChild(backdrop);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.classList.remove("open");
    });
    document.getElementById("lightboxCloseBtn")?.addEventListener("click", () => {
      backdrop.classList.remove("open");
    });
  }

  const imgEl = document.getElementById("lightboxImg");
  const prevBtn = document.getElementById("lightboxPrevBtn");
  const nextBtn = document.getElementById("lightboxNextBtn");
  const counterEl = document.getElementById("lightboxCounter");

  function renderSlide() {
    imgEl.src = images[idx];
    imgEl.alt = altText;
    const multi = images.length > 1;
    prevBtn.style.display = multi ? "inline-flex" : "none";
    nextBtn.style.display = multi ? "inline-flex" : "none";
    counterEl.textContent = `${idx + 1} / ${images.length}`;
  }

  prevBtn.onclick = () => {
    idx = (idx - 1 + images.length) % images.length;
    renderSlide();
  };
  nextBtn.onclick = () => {
    idx = (idx + 1) % images.length;
    renderSlide();
  };

  renderSlide();
  backdrop.classList.add("open");
}

async function loadProduct() {
  if (!productId) {
    detailEl.innerHTML = `<p class="error-msg">Missing product ID.</p>`;
    return;
  }

  try {
    const { response, data: product } = await apiFetch(
      `${API_BASE}/products/${encodeURIComponent(productId)}`
    );

    if (!response.ok || !product) {
      throw new Error(product?.message || "Product not found.");
    }

    currentProduct = product;
    recordRecentlyViewed(product);
    renderRecentlyViewedSection("recentlyViewedSection", product._id);

    document.title = `${product.name} — Shopturn`;
    document.getElementById("crumbCategory").textContent = product.category || "General";
    document.getElementById("crumbName").textContent = product.name || "Product";

    const images = getProductImages(product);
    const mainImg = images[0] || "";
    const stock = Number(product.stock ?? 0);
    const inStock = stock > 0;
    const stockClass = !inStock ? "stock-out" : stock <= 5 ? "stock-low" : "stock-ok";
    const stockText = !inStock ? "Currently Out of Stock" : `In Stock (${stock} available)`;

    const price = Number(product.price || 0);
    const originalPrice = Number(product.originalPrice || product.mrp || 0);
    const hasDiscount = Number.isFinite(originalPrice) && originalPrice > price;
    const discountPct = hasDiscount ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;
    const wishlisted = isWishlisted(product._id);

    detailEl.className = "product-detail";
    detailEl.innerHTML = `
      <div class="gallery-wrap">
        <div class="detail-img-box gallery-stage">
          ${
            mainImg
              ? `<img id="galleryMainImg" src="${escapeHTML(mainImg)}" alt="${escapeHTML(product.name)}">`
              : `<span style="color:var(--muted);">No image available</span>`
          }
          ${
            images.length > 1
              ? `<button type="button" id="galleryPrevBtn" class="gallery-arrow prev" aria-label="Previous photo">&#8249;</button>
                 <button type="button" id="galleryNextBtn" class="gallery-arrow next" aria-label="Next photo">&#8250;</button>
                 <span id="galleryCounter" class="gallery-counter">1 / ${images.length}</span>`
              : ""
          }
          ${
            mainImg
              ? `<button type="button" id="galleryZoomBtn" class="gallery-zoom-btn" aria-label="Zoom product image" title="Zoom image">
                   <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6"/><path d="M8 11h6"/></svg>
                 </button>`
              : ""
          }
        </div>
        ${
          images.length > 0
            ? `<div class="gallery-thumbs" id="galleryThumbs">
                 ${images
                   .map(
                     (url, i) => `
                   <button type="button" class="gallery-thumb ${i === 0 ? "active" : ""}" data-index="${i}" aria-label="View image ${i + 1}">
                     <img src="${escapeHTML(url)}" alt="${escapeHTML(product.name)} thumbnail ${i + 1}">
                   </button>
                 `
                   )
                   .join("")}
               </div>`
            : ""
        }
      </div>
      <div>
        <span class="product-category">${escapeHTML(product.category || "General")}</span>
        <h1 style="font-size: 28px; margin-bottom: 10px;">${escapeHTML(product.name)}</h1>
        <div class="product-price-row" style="margin: 10px 0 12px;">
          <span class="product-price" style="font-size: 28px;">${formatPrice(price)}</span>
          ${hasDiscount ? `<span class="product-mrp" style="font-size: 16px;">${formatPrice(originalPrice)}</span>` : ""}
          ${discountPct > 0 ? `<span class="discount-badge" style="position:static;">-${discountPct}% OFF</span>` : ""}
        </div>
        <span class="${stockClass}">${stockText}</span>

        <p style="margin-top: 18px; color: var(--text-secondary); line-height: 1.7;">
          ${escapeHTML(product.description || "")}
        </p>

        <div class="detail-actions">
          <div class="qty-stepper">
            <button type="button" id="qtyDecBtn" ${inStock ? "" : "disabled"}>-</button>
            <input type="number" id="qtyInput" min="1" max="${Math.max(1, stock)}" value="1" ${inStock ? "" : "disabled"}>
            <button type="button" id="qtyIncBtn" ${inStock ? "" : "disabled"}>+</button>
          </div>
          <button type="button" id="addToCartBtn" ${inStock ? "" : "disabled"}>Add to Cart</button>
          <button type="button" id="buyNowBtn" class="btn-dark" ${inStock ? "" : "disabled"}>Buy Now</button>
          <button type="button" id="detailWishlistBtn" class="btn-secondary detail-wishlist-btn ${wishlisted ? "active" : ""}" aria-pressed="${wishlisted}">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="${wishlisted ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
            <span>${wishlisted ? "Wishlisted" : "Wishlist"}</span>
          </button>
        </div>

        <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--border); font-size: 13.5px; color: var(--muted);">
          <div>&#10003; Free delivery on orders above &#8377;999</div>
          <div>&#10003; Cash on Delivery &amp; secure online checkout</div>
        </div>
      </div>
    `;

    // Gallery interactivity
    let activeImgIdx = 0;
    const mainImgEl = document.getElementById("galleryMainImg");
    const counterEl = document.getElementById("galleryCounter");
    const thumbBtns = detailEl.querySelectorAll(".gallery-thumb");

    function setActiveImage(nextIdx) {
      if (images.length === 0) return;
      activeImgIdx = (nextIdx + images.length) % images.length;
      if (mainImgEl) mainImgEl.src = images[activeImgIdx];
      if (counterEl) counterEl.textContent = `${activeImgIdx + 1} / ${images.length}`;
      thumbBtns.forEach((btn, i) => btn.classList.toggle("active", i === activeImgIdx));
    }

    thumbBtns.forEach((btn) => {
      btn.addEventListener("click", () => setActiveImage(Number(btn.dataset.index || 0)));
    });
    document.getElementById("galleryPrevBtn")?.addEventListener("click", () => setActiveImage(activeImgIdx - 1));
    document.getElementById("galleryNextBtn")?.addEventListener("click", () => setActiveImage(activeImgIdx + 1));
    document.getElementById("galleryZoomBtn")?.addEventListener("click", () => openImageLightbox(images, activeImgIdx, product.name));
    mainImgEl?.addEventListener("click", () => openImageLightbox(images, activeImgIdx, product.name));

    const detailWishlistBtn = document.getElementById("detailWishlistBtn");
    detailWishlistBtn?.addEventListener("click", () => {
      const saved = toggleWishlist(currentProduct);
      detailWishlistBtn.classList.toggle("active", saved);
      detailWishlistBtn.setAttribute("aria-pressed", String(saved));
      const svg = detailWishlistBtn.querySelector("svg");
      const label = detailWishlistBtn.querySelector("span");
      if (svg) svg.setAttribute("fill", saved ? "currentColor" : "none");
      if (label) label.textContent = saved ? "Wishlisted" : "Wishlist";
    });

    const qtyInput = document.getElementById("qtyInput");
    const qtyDecBtn = document.getElementById("qtyDecBtn");
    const qtyIncBtn = document.getElementById("qtyIncBtn");
    const addBtn = document.getElementById("addToCartBtn");
    const buyBtn = document.getElementById("buyNowBtn");

    if (inStock) {
      qtyDecBtn.addEventListener("click", () => {
        qtyInput.value = Math.max(1, Number(qtyInput.value || 1) - 1);
      });
      qtyIncBtn.addEventListener("click", () => {
        qtyInput.value = Math.min(stock, Number(qtyInput.value || 1) + 1);
      });
      addBtn.addEventListener("click", () => {
        addToCart(currentProduct, Number(qtyInput.value || 1), true);
      });
      buyBtn.addEventListener("click", () => {
        setBuyNowItem(currentProduct, Number(qtyInput.value || 1), false);
        const target = "checkout.html?mode=buynow";
        window.location.href = getToken()
          ? target
          : `login.html?redirect=${encodeURIComponent(target)}`;
      });
    }
  } catch (error) {
    detailEl.innerHTML = `<p class="error-msg">${escapeHTML(error.message)}</p>`;
  }
}

async function loadReviews() {
  if (!productId) return;
  try {
    const { response, data: reviews } = await apiFetch(
      `${API_BASE}/products/${encodeURIComponent(productId)}/reviews`
    );

    if (!response.ok || !Array.isArray(reviews)) {
      reviewsListEl.innerHTML = "<p>Could not load reviews.</p>";
      return;
    }

    if (reviews.length === 0) {
      reviewSummaryEl.textContent = "0 reviews";
      reviewsListEl.innerHTML = "<p style='color:var(--muted);'>No reviews yet. Be the first to review this product!</p>";
      return;
    }

    const avg = reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length;
    reviewSummaryEl.textContent = `${avg.toFixed(1)} ★ (${reviews.length} review${reviews.length === 1 ? "" : "s"})`;

    reviewsListEl.innerHTML = reviews
      .map((r) => {
        const stars = "★".repeat(r.rating) + "☆".repeat(Math.max(0, 5 - r.rating));
        const date = r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "";
        return `
          <div class="review-card">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
              <strong>${escapeHTML(r.name || "Customer")}</strong>
              <span style="color: var(--amber); font-size: 15px;">${stars}</span>
            </div>
            <p style="margin: 8px 0 4px; color: var(--text-secondary);">${escapeHTML(r.comment)}</p>
            <small style="color: var(--muted);">${escapeHTML(date)}</small>
          </div>
        `;
      })
      .join("");
  } catch {
    reviewsListEl.innerHTML = "<p>Could not load reviews.</p>";
  }
}

reviewForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const token = getToken();
  if (!token) {
    reviewStatus.textContent = "Please log in to submit a review.";
    return;
  }

  const rating = Number(document.getElementById("rating").value);
  const comment = document.getElementById("comment").value.trim();

  try {
    reviewStatus.textContent = "Submitting review...";
    const { response, data } = await apiFetch(
      `${API_BASE}/products/${encodeURIComponent(productId)}/reviews`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rating, comment }),
      }
    );

    if (!response.ok) {
      throw new Error(data?.message || "Could not submit review.");
    }

    reviewStatus.textContent = "Review submitted!";
    reviewForm.reset();
    await loadReviews();
  } catch (error) {
    reviewStatus.textContent = error.message;
  }
});

loadProduct();
loadReviews();
