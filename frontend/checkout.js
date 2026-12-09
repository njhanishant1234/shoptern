renderNavbar("cart");

const checkoutContainer = document.getElementById("checkoutContainer");
const token = getToken();
const user = getUser();

const urlParams = new URLSearchParams(window.location.search);
const isBuyNow = urlParams.get("mode") === "buynow";
const buyNowItem = isBuyNow ? getBuyNowItem() : null;
const checkoutItems = isBuyNow ? (buyNowItem ? [buyNowItem] : []) : getCart();

if (!token) {
  const target = isBuyNow ? "checkout.html?mode=buynow" : "checkout.html";
  window.location.href = `login.html?redirect=${encodeURIComponent(target)}`;
} else if (checkoutItems.length === 0) {
  checkoutContainer.innerHTML = `
    <div class="empty-state">
      <h2>${isBuyNow ? "No item selected for instant checkout" : "Your cart is empty"}</h2>
      <p style="color:var(--muted);">Add some products before checking out.</p>
      <a href="index.html" class="btn">Shop Products</a>
    </div>
  `;
} else {
  initCheckout();
}

async function initCheckout() {
  let razorpayConfig = { enabled: false, keyId: "" };
  try {
    const { response: res, data } = await apiFetch(`${API_BASE}/payment/config`, {}, 8000);
    if (res.ok && data) {
      razorpayConfig = data;
    }
  } catch {
    // Fallback to COD only
  }

  const subtotal = checkoutItems.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
  const existingCartCount = getCartCount();
  let appliedPromo = (localStorage.getItem(PROMO_KEY) || "").trim().toUpperCase();
  if (appliedPromo !== "WELCOME") appliedPromo = "";

  const getDiscountedTotal = () =>
    appliedPromo === "WELCOME" ? Number((subtotal * 0.85).toFixed(2)) : subtotal;

  checkoutContainer.innerHTML = `
    <div class="two-col">
      <form id="checkoutForm" class="panel">
        <h2>Shipping Address</h2>

        <label for="fullName">Full Name</label>
        <input type="text" id="fullName" value="${escapeHTML(user?.name || "")}" required>

        <label for="street">Street Address</label>
        <input type="text" id="street" placeholder="House no, Street, Area" required>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 14px;">
          <div>
            <label for="city">City</label>
            <input type="text" id="city" placeholder="City" required>
          </div>
          <div>
            <label for="postalCode">Postal / PIN Code</label>
            <input type="text" id="postalCode" placeholder="Postal code" required>
          </div>
        </div>

        <label for="country">Country</label>
        <input type="text" id="country" value="India" required>

        <h2 style="margin-top: 26px;">Payment Method</h2>
        <label class="payment-option">
          <input type="radio" name="paymentMethod" value="COD" checked>
          <div>
            <strong>Cash on Delivery (COD)</strong>
            <div style="font-size:12.5px; color:var(--muted);">Pay when your order arrives</div>
          </div>
        </label>
        <label class="payment-option" style="${razorpayConfig.enabled ? "" : "opacity: 0.6;"}">
          <input type="radio" name="paymentMethod" value="RAZORPAY" ${razorpayConfig.enabled ? "" : "disabled"}>
          <div>
            <strong>Pay Online (Razorpay)</strong>
            <div style="font-size:12.5px; color:var(--muted);">
              ${razorpayConfig.enabled ? "Cards, UPI & Netbanking" : "Configure RAZORPAY_KEY_ID & SECRET in backend/.env"}
            </div>
          </div>
        </label>

        <button type="submit" id="placeOrderBtn" style="width: 100%; margin-top: 22px; padding: 12px;">
          Place Order (${formatPrice(getDiscountedTotal())})
        </button>
        <p id="status" class="status-msg" role="status"></p>
      </form>

      <div class="panel" style="position: sticky; top: 88px;">
        <h2>Order Summary</h2>
        ${
          isBuyNow
            ? `<p style="font-size:12.5px; color:var(--primary); font-weight:600; margin:-6px 0 12px;">
                 Single-item Buy Now checkout${
                   existingCartCount > 0 && !buyNowItem?.removeFromCartOnSuccess
                     ? ` (${existingCartCount} item${existingCartCount === 1 ? "" : "s"} saved in your cart will stay untouched)`
                     : ""
                 }
               </p>`
            : ""
        }
        ${checkoutItems
          .map(
            (item) => `
          <div class="summary-row">
            <span>${escapeHTML(item.name)} × ${item.qty}</span>
            <span>${formatPrice(item.price * item.qty)}</span>
          </div>
        `
          )
          .join("")}
        <div style="display:flex; gap:8px; margin: 14px 0 10px;">
          <input type="text" id="promoCodeInput" placeholder="Promo code (e.g. WELCOME)" value="${escapeHTML(appliedPromo)}" style="margin-top:0; flex:1; padding:8px 12px; font-size:13px;">
          <button type="button" id="applyPromoBtn" class="btn-secondary btn-sm">Apply</button>
        </div>
        <p id="promoFeedback" style="font-size:12.5px; margin:0 0 10px; color:${appliedPromo ? "var(--success)" : "var(--muted)"};">
          ${appliedPromo ? "Promo code WELCOME applied (15% off)!" : ""}
        </p>
        <div class="summary-row" id="promoDiscountRow" style="display:${appliedPromo ? "flex" : "none"}; color:var(--success); font-weight:600;">
          <span>Promo Discount (15%)</span>
          <span id="promoDiscountAmount">-${formatPrice(subtotal - getDiscountedTotal())}</span>
        </div>
        <div class="summary-row">
          <span>Shipping</span>
          <span style="color: var(--success); font-weight: 700;">Free</span>
        </div>
        <div class="summary-row summary-total">
          <span>Total</span>
          <span id="checkoutTotalAmount">${formatPrice(getDiscountedTotal())}</span>
        </div>
      </div>
    </div>
  `;

  const form = document.getElementById("checkoutForm");
  const statusEl = document.getElementById("status");
  const submitBtn = document.getElementById("placeOrderBtn");
  const promoInput = document.getElementById("promoCodeInput");
  const promoFeedback = document.getElementById("promoFeedback");
  const promoDiscountRow = document.getElementById("promoDiscountRow");
  const promoDiscountAmount = document.getElementById("promoDiscountAmount");
  const checkoutTotalAmount = document.getElementById("checkoutTotalAmount");

  function syncPromoUI() {
    const finalTotal = getDiscountedTotal();
    const discount = Number((subtotal - finalTotal).toFixed(2));
    if (promoDiscountRow) promoDiscountRow.style.display = discount > 0 ? "flex" : "none";
    if (promoDiscountAmount) promoDiscountAmount.textContent = `-${formatPrice(discount)}`;
    if (checkoutTotalAmount) checkoutTotalAmount.textContent = formatPrice(finalTotal);
    if (submitBtn) submitBtn.textContent = `Place Order (${formatPrice(finalTotal)})`;
  }

  document.getElementById("applyPromoBtn")?.addEventListener("click", () => {
    const code = (promoInput?.value || "").trim().toUpperCase();
    if (code === "WELCOME") {
      appliedPromo = "WELCOME";
      localStorage.setItem(PROMO_KEY, "WELCOME");
      if (promoFeedback) {
        promoFeedback.style.color = "var(--success)";
        promoFeedback.textContent = "Promo code WELCOME applied (15% off)!";
      }
    } else if (!code) {
      appliedPromo = "";
      localStorage.removeItem(PROMO_KEY);
      if (promoFeedback) promoFeedback.textContent = "";
    } else {
      appliedPromo = "";
      if (promoFeedback) {
        promoFeedback.style.color = "var(--danger)";
        promoFeedback.textContent = "Invalid code. Try WELCOME for 15% off.";
      }
    }
    syncPromoUI();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const shippingAddress = {
      fullName: document.getElementById("fullName").value.trim(),
      street: document.getElementById("street").value.trim(),
      city: document.getElementById("city").value.trim(),
      postalCode: document.getElementById("postalCode").value.trim(),
      country: document.getElementById("country").value.trim() || "India",
    };

    const paymentMethod = form.querySelector('input[name="paymentMethod"]:checked')?.value || "COD";

    try {
      submitBtn.disabled = true;
      statusEl.textContent = "Processing your order...";

      const finalTotal = getDiscountedTotal();
      if (paymentMethod === "RAZORPAY") {
        await payWithRazorpay(finalTotal, shippingAddress, razorpayConfig.keyId, statusEl, submitBtn, appliedPromo);
      } else {
        await submitOrder(shippingAddress, finalTotal, "COD", statusEl, appliedPromo);
      }
    } catch (error) {
      statusEl.textContent = error.message;
      submitBtn.disabled = false;
    }
  });
}

async function payWithRazorpay(amount, shippingAddress, keyId, statusEl, submitBtn, promoCode = "") {
  if (!window.Razorpay) {
    throw new Error("Razorpay SDK failed to load. Try Cash on Delivery.");
  }

  const { response: orderRes, data: rpOrder } = await apiFetch(
    `${API_BASE}/payment/order`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ amount }),
    }
  );

  if (!orderRes.ok || !rpOrder) {
    throw new Error(rpOrder?.message || "Could not initialize payment.");
  }

  const options = {
    key: keyId,
    amount: rpOrder.amount,
    currency: rpOrder.currency || "INR",
    name: "Shopturn",
    description: "Order Payment",
    order_id: rpOrder.id,
    prefill: {
      name: shippingAddress.fullName,
      email: user?.email || "",
    },
    handler: async function (response) {
      try {
        statusEl.textContent = "Verifying payment...";
        const { response: verifyRes, data: verifyData } = await apiFetch(
          `${API_BASE}/payment/verify`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(response),
          }
        );
        if (!verifyRes.ok) {
          throw new Error(verifyData?.message || "Payment verification failed.");
        }
        await submitOrder(shippingAddress, amount, response.razorpay_payment_id, statusEl, promoCode);
      } catch (err) {
        statusEl.textContent = err.message;
        submitBtn.disabled = false;
      }
    },
    modal: {
      ondismiss: function () {
        statusEl.textContent = "Payment cancelled.";
        submitBtn.disabled = false;
      },
    },
  };

  const rzp = new window.Razorpay(options);
  rzp.open();
}

async function submitOrder(shippingAddress, totalAmount, paymentId, statusEl, promoCode = "") {
  const payload = {
    items: checkoutItems.map((item) => ({
      productId: item.productId,
      quantity: item.qty,
      price: item.price,
    })),
    totalAmount,
    shippingAddress,
    paymentId,
    promoCode,
  };

  const { response, data } = await apiFetch(`${API_BASE}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(data?.message || "Failed to place order.");
  }

  if (isBuyNow) {
    if (buyNowItem?.removeFromCartOnSuccess) {
      removeFromCart(buyNowItem.productId);
    }
    clearBuyNowItem();
  } else {
    clearCart();
  }
  statusEl.textContent = "Order placed successfully! Redirecting to My Orders...";
  setTimeout(() => {
    window.location.href = "myorder.html";
  }, 800);
}
