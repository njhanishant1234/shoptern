renderNavbar("shop");

const params = new URLSearchParams(window.location.search);
const productId = params.get("id");

const detailEl = document.getElementById("productDetail");
const reviewsListEl = document.getElementById("reviewsList");
const reviewSummaryEl = document.getElementById("reviewSummary");
const reviewForm = document.getElementById("reviewForm");
const reviewStatus = document.getElementById("reviewStatus");

let currentProduct = null;

async function loadProduct() {
  if (!productId) {
    detailEl.innerHTML = `<p class="error-msg">Missing product ID.</p>`;
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/products/${encodeURIComponent(productId)}`);
    const product = await response.json();

    if (!response.ok) {
      throw new Error(product.message || "Product not found.");
    }

    currentProduct = product;
    document.title = `${product.name} — Shopturn`;
    document.getElementById("crumbCategory").textContent = product.category || "General";
    document.getElementById("crumbName").textContent = product.name || "Product";

    const imgUrl = getProductImage(product);
    const stock = Number(product.stock ?? 0);
    const inStock = stock > 0;
    const stockClass = !inStock ? "stock-out" : stock <= 5 ? "stock-low" : "stock-ok";
    const stockText = !inStock ? "Currently Out of Stock" : `In Stock (${stock} available)`;

    detailEl.className = "product-detail";
    detailEl.innerHTML = `
      <div class="detail-img-box">
        ${
          imgUrl
            ? `<img src="${escapeHTML(imgUrl)}" alt="${escapeHTML(product.name)}">`
            : `<span style="color:var(--muted);">No image available</span>`
        }
      </div>
      <div>
        <span class="product-category">${escapeHTML(product.category || "General")}</span>
        <h1 style="font-size: 28px; margin-bottom: 10px;">${escapeHTML(product.name)}</h1>
        <p class="product-price" style="font-size: 28px; margin: 10px 0;">${formatPrice(product.price)}</p>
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
        </div>

        <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--border); font-size: 13.5px; color: var(--muted);">
          <div>&#10003; Free delivery on all orders</div>
          <div>&#10003; Cash on Delivery &amp; secure online checkout</div>
        </div>
      </div>
    `;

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
    const response = await fetch(`${API_BASE}/products/${encodeURIComponent(productId)}/reviews`);
    const reviews = await response.json();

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
    const response = await fetch(`${API_BASE}/products/${encodeURIComponent(productId)}/reviews`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ rating, comment }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "Could not submit review.");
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
