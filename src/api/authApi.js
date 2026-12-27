const API_BASE = "http://localhost:8080/api/auth";

export async function loginUser(email, password) {
  const res = await fetch(`${API_BASE}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!res.ok) {
    const error = new Error(data.message || "Login failed");
    error.status = res.status; // 401 = galat credentials, 403 = review pending
    throw error;
  }

  // Abhi ke liye user info browser mein save
  localStorage.setItem("user", JSON.stringify(data.user));
  return data.user;
}