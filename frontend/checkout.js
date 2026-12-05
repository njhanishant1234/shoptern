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
    const res = await fetch(`${API_BASE}/payment/config`);
    if (res.ok) {
      razorpayConfig = await res.json();
    }
  } catch {
    // Fallback to COD only
  }

  const subtotal = checkoutItems.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
  const existingCartCount = getCartCount();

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
          Place Order (${formatPrice(subtotal)})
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
        <div class="summary-row">
          <span>Shipping</span>
          <span style="color: var(--success); font-weight: 700;">Free</span>
        </div>
        <div class="summary-row summary-total">
          <span>Total</span>
          <span>${formatPrice(subtotal)}</span>
        </div>
      </div>
    </div>
  `;

  const form = document.getElementById("checkoutForm");
  const statusEl = document.getElementById("status");
  const submitBtn = document.getElementById("placeOrderBtn");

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

      if (paymentMethod === "RAZORPAY") {
        await payWithRazorpay(subtotal, shippingAddress, razorpayConfig.keyId, statusEl, submitBtn);
      } else {
        await submitOrder(shippingAddress, subtotal, "COD", statusEl);
      }
    } catch (error) {
      statusEl.textContent = error.message;
      submitBtn.disabled = false;
    }
  });
}

async function payWithRazorpay(amount, shippingAddress, keyId, statusEl, submitBtn) {
  if (!window.Razorpay) {
    throw new Error("Razorpay SDK failed to load. Try Cash on Delivery.");
  }

  const orderRes = await fetch(`${API_BASE}/payment/order`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ amount }),
  });

  const rpOrder = await orderRes.json();
  if (!orderRes.ok) {
    throw new Error(rpOrder.message || "Could not initialize payment.");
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
        const verifyRes = await fetch(`${API_BASE}/payment/verify`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(response),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok) {
          throw new Error(verifyData.message || "Payment verification failed.");
        }
        await submitOrder(shippingAddress, amount, response.razorpay_payment_id, statusEl);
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

async function submitOrder(shippingAddress, totalAmount, paymentId, statusEl) {
  const payload = {
    items: checkoutItems.map((item) => ({
      productId: item.productId,
      quantity: item.qty,
      price: item.price,
    })),
    totalAmount,
    shippingAddress,
    paymentId,
  };

  const response = await fetch(`${API_BASE}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Failed to place order.");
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
