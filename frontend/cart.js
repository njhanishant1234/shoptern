renderNavbar("cart");

const cartContent = document.getElementById("cartContent");

function renderCart() {
  const cart = getCart();

  if (cart.length === 0) {
    cartContent.innerHTML = `
      <div class="empty-state">
        <h2>Your cart is empty</h2>
        <p style="color:var(--muted);">Explore the store and add products to your cart.</p>
        <a href="index.html" class="btn">Continue Shopping</a>
      </div>
    `;
    return;
  }

  const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
  const totalItems = getCartCount();

  cartContent.innerHTML = `
    <div class="two-col">
      <div class="panel" id="cartItemsList">
        ${cart
          .map(
            (item) => `
          <div class="cart-item" data-id="${escapeHTML(item.productId)}">
            ${
              item.imageUrl
                ? `<img src="${escapeHTML(item.imageUrl)}" alt="${escapeHTML(item.name)}" onerror="this.style.display='none'">`
                : ""
            }
            <div class="cart-item-info">
              <a class="product-title" href="product.html?id=${encodeURIComponent(item.productId)}">
                ${escapeHTML(item.name)}
              </a>
              <p style="margin: 2px 0; color: var(--muted); font-size: 13.5px;">Unit Price: ${formatPrice(item.price)}</p>
              <p style="margin: 4px 0 0; font-weight: 700;">Subtotal: ${formatPrice(item.price * item.qty)}</p>
            </div>
            <div class="qty-controls">
              <div class="qty-stepper">
                <button type="button" class="qty-dec">-</button>
                <input type="text" value="${item.qty}" readonly aria-label="Quantity">
                <button type="button" class="qty-inc">+</button>
              </div>
              <button type="button" class="btn-sm buy-single-item">Buy Now</button>
              <button type="button" class="btn-danger btn-sm remove-item">Remove</button>
            </div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="panel" style="position: sticky; top: 88px;">
        <h2>Order Summary</h2>
        <div class="summary-row">
          <span>Items (${totalItems})</span>
          <span>${formatPrice(subtotal)}</span>
        </div>
        <div class="summary-row">
          <span>Shipping</span>
          <span style="color: var(--success); font-weight: 700;">Free</span>
        </div>
        <div class="summary-row summary-total">
          <span>Total</span>
          <span>${formatPrice(subtotal)}</span>
        </div>
        <button type="button" id="checkoutBtn" style="width: 100%; margin-top: 16px; padding: 12px;">
          Proceed to Checkout
        </button>
        <button type="button" id="clearCartBtn" class="btn-secondary" style="width: 100%; margin-top: 10px;">
          Clear Cart
        </button>
      </div>
    </div>
  `;

  cartContent.querySelectorAll(".cart-item").forEach((row) => {
    const id = row.dataset.id;
    const item = cart.find((c) => c.productId === id);

    row.querySelector(".qty-dec").addEventListener("click", () => {
      updateCartQty(id, Number(item.qty) - 1);
      renderCart();
    });

    row.querySelector(".qty-inc").addEventListener("click", () => {
      updateCartQty(id, Number(item.qty) + 1);
      renderCart();
    });

    row.querySelector(".buy-single-item").addEventListener("click", () => {
      setBuyNowItem(item, item.qty, true);
      const target = "checkout.html?mode=buynow";
      window.location.href = getToken()
        ? target
        : `login.html?redirect=${encodeURIComponent(target)}`;
    });

    row.querySelector(".remove-item").addEventListener("click", () => {
      removeFromCart(id);
      renderCart();
    });
  });

  document.getElementById("clearCartBtn").addEventListener("click", () => {
    clearCart();
    renderCart();
  });

  document.getElementById("checkoutBtn").addEventListener("click", () => {
    clearBuyNowItem();
    if (!getToken()) {
      window.location.href = "login.html?redirect=checkout.html";
      return;
    }
    window.location.href = "checkout.html";
  });
}

renderCart();
