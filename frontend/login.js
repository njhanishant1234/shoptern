renderNavbar("login");

const LOGIN_API = `${API_BASE}/auth/login`;

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginButton = document.getElementById("loginButton");
const statusEl = document.getElementById("status");

loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    statusEl.textContent = "Please enter your email and password.";
    return;
  }

  try {
    loginButton.disabled = true;
    loginButton.textContent = "Logging in...";
    statusEl.textContent = "Checking your credentials...";

    const { response, data } = await apiFetch(
      LOGIN_API,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      },
      15000
    );

    if (!response.ok) {
      throw new Error(
        data?.message || `Login failed (HTTP ${response.status}).`
      );
    }

    if (!data?.token) {
      throw new Error("Login succeeded, but the backend did not return a token.");
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem(
      "user",
      JSON.stringify({
        id: data._id,
        name: data.name,
        email: data.email,
        role: data.role,
      })
    );

    statusEl.textContent = "Login successful! Redirecting...";

    const params = new URLSearchParams(window.location.search);
    const redirect = params.get("redirect");
    if (isSafeRedirect(redirect)) {
      window.location.href = redirect;
    } else if (data.role === "admin") {
      window.location.href = "admin.html";
    } else {
      window.location.href = "index.html";
    }
  } catch (error) {
    console.error("Login error:", error);
    statusEl.textContent = error.message;
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Login";
  }
});
