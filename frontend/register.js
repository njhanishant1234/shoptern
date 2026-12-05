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

    const response = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "Registration failed.");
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

    const params = new URLSearchParams(window.location.search);
    window.location.href = params.get("redirect") || "index.html";
  } catch (error) {
    statusEl.textContent = error.message;
  } finally {
    registerButton.disabled = false;
    registerButton.textContent = "Register";
  }
});
