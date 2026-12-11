const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

async function request(path, { method = "GET", body = null, token = null } = {}) {
  const headers = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : null,
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }

  if (!response.ok) {
    const error = new Error(data?.message || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}

export const authApi = {
  sendStudentOtp(email) {
    return request("/api/auth/student/send-otp", {
      method: "POST",
      body: { email },
    });
  },

  verifyAndRegisterStudent(payload) {
    return request("/api/auth/student/verify-and-register", {
      method: "POST",
      body: payload,
    });
  },

  login(payload) {
    return request("/api/auth/login", {
      method: "POST",
      body: payload,
    });
  },

  createTeacher(payload, token) {
    return request("/api/auth/admin/create-teacher", {
      method: "POST",
      body: payload,
      token,
    });
  },

  getMe(token) {
    return request("/api/auth/me", {
      method: "GET",
      token,
    });
  },

  logout(token) {
    return request("/api/auth/logout", {
      method: "POST",
      token,
    });
  },
};
