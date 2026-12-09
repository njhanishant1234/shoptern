renderNavbar("register");

const registerForm = document.getElementById("registerForm");
const registerButton = document.getElementById("registerButton");
const statusEl = document.getElementById("status");

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirmPassword").value;

  if (!name || !email || !password) {
    statusEl.textContent = "Please fill in all fields.";
    return;
  }

  if (password !== confirmPassword) {
    statusEl.textContent = "Passwords do not match.";
    return;
  }

  try {
    registerButton.disabled = true;
    registerButton.textContent = "Creating account...";
    statusEl.textContent = "Registering your account...";

    const { response, data } = await apiFetch(
      `${API_BASE}/auth/register`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      },
      15000
    );

    if (!response.ok) {
      throw new Error(data?.message || `Registration failed (HTTP ${response.status}).`);
    }

    if (!data?.token) {
      throw new Error("Registration succeeded, but the backend did not return a token.");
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

    statusEl.textContent = "Account created! Redirecting...";
    const params = new URLSearchParams(window.location.search);
    const redirect = params.get("redirect");
    window.location.href = isSafeRedirect(redirect) ? redirect : "index.html";
  } catch (error) {
    statusEl.textContent = error.message;
  } finally {
    registerButton.disabled = false;
    registerButton.textContent = "Register";
  }
});
