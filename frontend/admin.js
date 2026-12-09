renderNavbar("admin");

const CLOUD_NAME = "ixyf7ayp";
const UPLOAD_PRESET = "shop_preset";

const token = getToken();
if (!token || !isAdmin()) {
  window.location.href = "login.html?redirect=admin.html";
}

const formTitle = document.getElementById("formTitle");
const productForm = document.getElementById("productForm");
const editingProductId = document.getElementById("editingProductId");
const imageUrlInput = document.getElementById("imageUrlInput");
const galleryImagesInput = document.getElementById("galleryImagesInput");
const uploadButton = document.getElementById("uploadButton");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const preview = document.getElementById("preview");
const statusEl = document.getElementById("status");
const productsBody = document.getElementById("adminProductsBody");
const ordersBody = document.getElementById("adminOrdersBody");
const usersBody = document.getElementById("adminUsersBody");

const productSearchInput = document.getElementById("productSearchInput");
const orderStatusFilter = document.getElementById("orderStatusFilter");
const userSearchInput = document.getElementById("userSearchInput");
const userRoleFilter = document.getElementById("userRoleFilter");

const controlTabs = document.querySelectorAll(".admin-ctrl-btn[data-tab]");
const panels = {
  add: document.getElementById("panelAddProduct"),
  products: document.getElementById("panelManageProducts"),
  orders: document.getElementById("panelManageOrders"),
  users: document.getElementById("panelUsersDirectory"),
};

let adminProducts = [];
let adminOrders = [];
let adminUsers = [];
let usersLoaded = false;

function setActiveTab(tabName) {
  Object.entries(panels).forEach(([key, panel]) => {
    if (panel) {
      panel.style.display = key === tabName ? "block" : "none";
    }
  });

  controlTabs.forEach((btn) => {
    const isTarget = btn.dataset.tab === tabName;
    btn.classList.toggle("is-active", isTarget);
    btn.setAttribute("aria-selected", String(isTarget));
  });

  if (tabName === "users" && !usersLoaded) {
    loadAdminUsers();
  }
}

controlTabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    if (tab === "add" && !editingProductId.value) {
      resetProductForm();
      statusEl.textContent = "";
    }
    setActiveTab(tab);
  });
});

document.getElementById("quickAddProductBtn")?.addEventListener("click", () => {
  resetProductForm();
  statusEl.textContent = "";
  setActiveTab("add");
  document.getElementById("name")?.focus();
});

document.getElementById("backToProductsBtn")?.addEventListener("click", () => {
  setActiveTab("products");
});

document.getElementById("refreshOrdersBtn")?.addEventListener("click", loadAdminOrders);

function initCloudinary() {
  if (!window.cloudinary) return;
  const widget = window.cloudinary.createUploadWidget(
    {
      cloudName: CLOUD_NAME,
      uploadPreset: UPLOAD_PRESET,
      sources: ["local"],
      multiple: false,
      maxFileSize: 5000000,
      clientAllowedFormats: ["jpg", "jpeg", "png", "webp"],
      resourceType: "image",
    },
    (error, result) => {
      if (error) {
        statusEl.textContent = "Image upload failed: " + (error.message || "Try again.");
        return;
      }
      if (result && result.event === "success") {
        imageUrlInput.value = result.info.secure_url;
        renderPreview(result.info.secure_url);
        statusEl.textContent = "Image uploaded successfully!";
      }
    }
  );

  uploadButton.addEventListener("click", () => {
    statusEl.textContent = "";
    widget.open();
  });
}

function renderPreview(url) {
  preview.replaceChildren();
  if (!url) return;
  const img = document.createElement("img");
  img.src = url;
  img.alt = "Preview";
  preview.appendChild(img);
}

imageUrlInput.addEventListener("input", () => {
  renderPreview(imageUrlInput.value.trim());
});

async function loadAnalytics() {
  try {
    const { response: res, data } = await apiFetch(`${API_BASE}/analytics`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok || !data) return;

    document.getElementById("statRevenue").textContent = formatPrice(data.totalRevenue || 0);
    document.getElementById("statOrders").textContent = data.totalOrders ?? 0;
    document.getElementById("statProducts").textContent = data.totalProducts ?? 0;
    document.getElementById("statUsers").textContent = data.totalUsers ?? 0;
  } catch (err) {
    console.error("Analytics error:", err);
  }
}

async function loadAdminProducts() {
  try {
    const { response: res, data: products } = await apiFetch(`${API_BASE}/products`);
    if (!res.ok || !Array.isArray(products)) {
      throw new Error(products?.message || "Could not load products.");
    }

    adminProducts = products;
    renderAdminProducts();
  } catch (err) {
    productsBody.innerHTML = `<tr><td colspan="6">${escapeHTML(err.message)}</td></tr>`;
  }
}

function renderAdminProducts() {
  const query = (productSearchInput?.value || "").trim().toLowerCase();
  const filtered = adminProducts.filter((p) => {
    if (!query) return true;
    return (
      (p.name || "").toLowerCase().includes(query) ||
      (p.category || "").toLowerCase().includes(query)
    );
  });

  if (filtered.length === 0) {
    productsBody.innerHTML = '<tr><td colspan="6">No matching products found.</td></tr>';
    return;
  }

  productsBody.innerHTML = filtered
    .map((p) => {
      const imgUrl = getProductImage(p);
      const stock = Number(p.stock ?? 0);
      const stockClass = stock <= 0 ? "stock-out" : stock <= 5 ? "stock-low" : "stock-ok";
      return `
        <tr>
          <td>
            ${
              imgUrl
                ? `<img src="${escapeHTML(imgUrl)}" alt="" style="width:46px;height:46px;object-fit:contain;border-radius:8px;background:#151821;padding:4px;" onerror="this.style.display='none'">`
                : "--"
            }
          </td>
          <td><strong>${escapeHTML(p.name)}</strong></td>
          <td>${escapeHTML(p.category)}</td>
          <td>${formatPrice(p.price)}</td>
          <td><span class="${stockClass}">${stock}</span></td>
          <td>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn-secondary btn-sm edit-btn" data-id="${escapeHTML(p._id)}">Edit</button>
              <button type="button" class="btn-danger btn-sm delete-btn" data-id="${escapeHTML(p._id)}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  productsBody.querySelectorAll(".edit-btn").forEach((btn) => {
    btn.addEventListener("click", () => startEditProduct(btn.dataset.id));
  });

  productsBody.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", () => deleteProduct(btn.dataset.id));
  });
}

function startEditProduct(id) {
  const product = adminProducts.find((p) => p._id === id);
  if (!product) return;

  editingProductId.value = product._id;
  document.getElementById("name").value = product.name || "";
  document.getElementById("description").value = product.description || "";
  document.getElementById("price").value = product.price ?? 0;
  document.getElementById("originalPrice").value = product.originalPrice > 0 ? product.originalPrice : "";
  document.getElementById("category").value = product.category || "";
  document.getElementById("stock").value = product.stock ?? 0;
  const imgUrl = getProductImage(product);
  imageUrlInput.value = imgUrl;
  if (galleryImagesInput) {
    galleryImagesInput.value = Array.isArray(product.images) ? product.images.join("\n") : "";
  }
  renderPreview(imgUrl);

  formTitle.textContent = "Edit Product";
  cancelEditBtn.style.display = "inline-block";
  statusEl.textContent = "";
  setActiveTab("add");
  panels.add?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetProductForm() {
  productForm.reset();
  editingProductId.value = "";
  formTitle.textContent = "Add New Product";
  cancelEditBtn.style.display = "none";
  preview.replaceChildren();
}

cancelEditBtn.addEventListener("click", () => {
  resetProductForm();
  setActiveTab("products");
});

productForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const id = editingProductId.value.trim();
  const rawOriginalPrice = document.getElementById("originalPrice")?.value.trim();
  const galleryUrls = (galleryImagesInput?.value || "")
    .split(/[\n,]+/)
    .map((u) => u.trim())
    .filter(Boolean);
  const payload = {
    name: document.getElementById("name").value.trim(),
    description: document.getElementById("description").value.trim(),
    price: Number(document.getElementById("price").value),
    originalPrice: rawOriginalPrice ? Number(rawOriginalPrice) : 0,
    category: document.getElementById("category").value.trim(),
    stock: Number(document.getElementById("stock").value),
    imageUrl: imageUrlInput.value.trim(),
    images: galleryUrls,
  };

  if (!payload.imageUrl) {
    statusEl.textContent = "Please upload a product photo or enter an image URL.";
    return;
  }

  try {
    statusEl.textContent = id ? "Updating product..." : "Saving product...";
    const url = id ? `${API_BASE}/products/${encodeURIComponent(id)}` : `${API_BASE}/products`;
    const method = id ? "PUT" : "POST";

    const { response: res, data } = await apiFetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(data?.message || "Failed to save product.");
    }

    showToast(id ? "Product updated!" : "Product created!");
    statusEl.textContent = id ? "Product updated successfully!" : "Product created successfully!";
    resetProductForm();
    await Promise.all([loadAdminProducts(), loadAnalytics()]);
    setActiveTab("products");
  } catch (err) {
    statusEl.textContent = err.message;
  }
});

async function deleteProduct(id) {
  const confirmed = await showConfirmModal(
    "Delete Product",
    "Are you sure you want to permanently remove this product from your store?",
    "Delete"
  );
  if (!confirmed) return;

  try {
    const { response: res, data } = await apiFetch(
      `${API_BASE}/products/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!res.ok) {
      throw new Error(data?.message || "Failed to delete product.");
    }
    showToast("Product deleted");
    await Promise.all([loadAdminProducts(), loadAnalytics()]);
  } catch (err) {
    showToast(err.message);
  }
}

async function loadAdminOrders() {
  try {
    const { response: res, data: orders } = await apiFetch(`${API_BASE}/orders`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok || !Array.isArray(orders)) {
      throw new Error(orders?.message || "Could not load orders.");
    }

    adminOrders = orders;
    renderAdminOrders();
  } catch (err) {
    ordersBody.innerHTML = `<tr><td colspan="5">${escapeHTML(err.message)}</td></tr>`;
  }
}

function renderAdminOrders() {
  const statusFilter = orderStatusFilter?.value || "all";
  const filtered = adminOrders.filter(
    (order) => statusFilter === "all" || (order.status || "Pending") === statusFilter
  );

  if (filtered.length === 0) {
    ordersBody.innerHTML = '<tr><td colspan="5">No matching orders found.</td></tr>';
    return;
  }

  const statuses = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];

  ordersBody.innerHTML = filtered
    .map((order) => {
      const customerName = order.address?.fullName || order.shippingAddress?.fullName || order.userId?.name || "Customer";
      const customerEmail = order.userId?.email ? ` (${order.userId.email})` : "";
      const itemCount = Array.isArray(order.items)
        ? order.items.reduce((sum, i) => sum + Number(i.qty ?? i.quantity ?? 1), 0)
        : 0;

      return `
        <tr>
          <td><code>${escapeHTML(order._id)}</code></td>
          <td>${escapeHTML(customerName + customerEmail)}</td>
          <td>${itemCount} item(s)</td>
          <td>${formatPrice(order.totalAmount)}</td>
          <td>
            <select class="order-status-select" data-id="${escapeHTML(order._id)}" style="margin-top: 0; min-width: 135px;">
              ${statuses
                .map(
                  (s) =>
                    `<option value="${s}" ${order.status === s ? "selected" : ""}>${s}</option>`
                )
                .join("")}
            </select>
          </td>
        </tr>
      `;
    })
    .join("");

  ordersBody.querySelectorAll(".order-status-select").forEach((select) => {
    select.addEventListener("change", async () => {
      try {
        const { response: res, data } = await apiFetch(
          `${API_BASE}/orders/${encodeURIComponent(select.dataset.id)}/status`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ status: select.value }),
          }
        );
        if (!res.ok) {
          throw new Error(data?.message || "Could not update order status.");
        }
        const targetOrder = adminOrders.find((o) => o._id === select.dataset.id);
        if (targetOrder) targetOrder.status = select.value;
        showToast(`Order updated to ${select.value}`);
      } catch (err) {
        showToast(err.message);
        loadAdminOrders();
      }
    });
  });
}

async function loadAdminUsers() {
  try {
    usersBody.innerHTML = '<tr><td colspan="4">Loading users...</td></tr>';
    const { response: res, data: users } = await apiFetch(`${API_BASE}/auth/users`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok || !Array.isArray(users)) {
      throw new Error(users?.message || "Could not load users.");
    }

    adminUsers = users;
    usersLoaded = true;
    renderAdminUsers();
  } catch (err) {
    usersBody.innerHTML = `<tr><td colspan="4">${escapeHTML(err.message)}</td></tr>`;
  }
}

function renderAdminUsers() {
  const query = (userSearchInput?.value || "").trim().toLowerCase();
  const roleFilter = userRoleFilter?.value || "all";

  const filtered = adminUsers.filter((u) => {
    const matchesRole = roleFilter === "all" || (u.role || "user") === roleFilter;
    const matchesQuery =
      !query ||
      (u.name || "").toLowerCase().includes(query) ||
      (u.email || "").toLowerCase().includes(query);
    return matchesRole && matchesQuery;
  });

  if (filtered.length === 0) {
    usersBody.innerHTML = '<tr><td colspan="4">No matching users found.</td></tr>';
    return;
  }

  usersBody.innerHTML = filtered
    .map((u) => {
      const initial = (u.name || u.email || "U").trim().charAt(0).toUpperCase();
      const role = u.role || "user";
      const roleClass = role === "admin" ? "role-pill role-admin" : "role-pill role-user";
      const joined = u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "--";

      return `
        <tr>
          <td>
            <div class="admin-user-cell">
              <span class="admin-user-avatar">${escapeHTML(initial)}</span>
              <strong>${escapeHTML(u.name || "Unnamed User")}</strong>
            </div>
          </td>
          <td>${escapeHTML(u.email || "--")}</td>
          <td><span class="${roleClass}">${escapeHTML(role)}</span></td>
          <td>${escapeHTML(joined)}</td>
        </tr>
      `;
    })
    .join("");
}

productSearchInput?.addEventListener("input", renderAdminProducts);
orderStatusFilter?.addEventListener("change", renderAdminOrders);
userSearchInput?.addEventListener("input", renderAdminUsers);
userRoleFilter?.addEventListener("change", renderAdminUsers);

initCloudinary();
loadAnalytics();
loadAdminProducts();
loadAdminOrders();
loadAdminUsers();
