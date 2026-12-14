import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5032";

function resolveJwt(auth, contextToken) {
  if (contextToken) return contextToken;
  if (auth?.token) return auth.token;
  if (auth?.accessToken) return auth.accessToken;
  for (const key of ["sha_token", "token", "accessToken", "auth"]) {
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    if (raw.startsWith("eyJ")) return raw;
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.token) return parsed.token;
      if (parsed?.accessToken) return parsed.accessToken;
    } catch {
      // ignore non-JSON
    }
  }
  return "";
}

export default function StudentProfilePage({
  auth,
  enrolledCount,
  onCheckSession,
  onLogout,
  loading,
}) {
  const {
    token,
    checkSession,
    updateName,
    updatePhone,
    sendEmailChangeOtp,
    verifyEmailChangeOtp,
    updatePassword,
  } = useAuth();

  // Active row editor: null | "name" | "phone" | "email" | "password"
  const [editingRow, setEditingRow] = useState(null);
  const [busyRow, setBusyRow] = useState("");
  const [banner, setBanner] = useState({ type: "", text: "" });

  // Saved payment receipts
  const [receipts, setReceipts] = useState([]);
  const [loadingReceipts, setLoadingReceipts] = useState(false);
  const [activePdfId, setActivePdfId] = useState("");

  // Row states
  const [nameInput, setNameInput] = useState(auth?.fullName || "");
  const [phoneInput, setPhoneInput] = useState(auth?.phoneNumber || "");
  const [savedPhone, setSavedPhone] = useState(auth?.phoneNumber || "");

  // Email with OTP states
  const [newEmailInput, setNewEmailInput] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpInput, setEmailOtpInput] = useState("");

  // Password with current password states
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    setNameInput(auth?.fullName || "");
  }, [auth?.fullName]);

  useEffect(() => {
    let active = true;
    checkSession()
      .then((me) => {
        if (!active || !me) return;
        const phone = me.phoneNumber || me.PhoneNumber || "";
        if (phone) {
          setSavedPhone(phone);
          setPhoneInput(phone);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const jwt = resolveJwt(auth, token);
    if (!jwt || auth?.role !== "Student") {
      setReceipts([]);
      setLoadingReceipts(false);
      return;
    }
    let active = true;
    setLoadingReceipts(true);
    fetch(`${API_BASE}/api/payments/my-receipts`, {
      headers: { Authorization: `Bearer ${jwt}` },
    })
      .then(async (r) => {
        if (!r.ok) return [];
        return r.json();
      })
      .then((data) => {
        if (active) setReceipts(Array.isArray(data) ? data : []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingReceipts(false);
      });
    return () => {
      active = false;
    };
  }, [token, auth, enrolledCount]);

  async function fetchReceiptBlob(receiptId) {
    const jwt = resolveJwt(auth, token);
    if (!jwt) throw new Error("Session token missing. Please log in again.");
    const res = await fetch(`${API_BASE}/api/payments/receipts/${receiptId}/pdf`, {
      headers: { Authorization: `Bearer ${jwt}` },
    });
    if (!res.ok) throw new Error("Could not load PDF invoice.");
    return res.blob();
  }

  async function handleViewReceipt(r) {
    setActivePdfId(r.id);
    setBanner({ type: "", text: "" });
    try {
      const blob = await fetchReceiptBlob(r.id);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setBanner({ type: "error", text: err?.message || "Failed to open PDF invoice." });
    } finally {
      setActivePdfId("");
    }
  }

  async function handleDownloadReceipt(r) {
    setActivePdfId(r.id);
    setBanner({ type: "", text: "" });
    try {
      const blob = await fetchReceiptBlob(r.id);
      const url = URL.createObjectURL(blob);
      const safeCourse = (r.courseTitle || "Course").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
      const a = document.createElement("a");
      a.href = url;
      a.download = `Synthesis_Homeo_Academy_Invoice_${safeCourse}_${r.receiptNumber || "Receipt"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBanner({ type: "error", text: err?.message || "Failed to download PDF invoice." });
    } finally {
      setActivePdfId("");
    }
  }

  const initials = (auth?.fullName || "ST")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  function openRow(row) {
    setBanner({ type: "", text: "" });
    setEditingRow(row);
    if (row === "name") setNameInput(auth?.fullName || "");
    if (row === "phone") setPhoneInput(savedPhone || "");
    if (row === "email") {
      setNewEmailInput("");
      setEmailOtpSent(false);
      setEmailOtpInput("");
    }
    if (row === "password") {
      setCurrentPassword("");
      setNewPassword("");
    }
  }

  async function handleSaveName(e) {
    e.preventDefault();
    setBanner({ type: "", text: "" });
    setBusyRow("name");
    try {
      await updateName(nameInput.trim());
      setEditingRow(null);
      setBanner({ type: "success", text: "Name updated." });
    } catch (err) {
      setBanner({ type: "error", text: err?.message || "Failed to update name." });
    } finally {
      setBusyRow("");
    }
  }

  async function handleSavePhone(e) {
    e.preventDefault();
    setBanner({ type: "", text: "" });
    setBusyRow("phone");
    try {
      await updatePhone(phoneInput.trim());
      setSavedPhone(phoneInput.trim());
      setEditingRow(null);
      setBanner({ type: "success", text: "Phone number updated." });
    } catch (err) {
      setBanner({ type: "error", text: err?.message || "Failed to update phone number." });
    } finally {
      setBusyRow("");
    }
  }

  async function handleSendEmailOtp(e) {
    e.preventDefault();
    setBanner({ type: "", text: "" });
    setBusyRow("email");
    try {
      await sendEmailChangeOtp(newEmailInput.trim());
      setEmailOtpSent(true);
      setBanner({ type: "success", text: `OTP sent to ${newEmailInput.trim()}.` });
    } catch (err) {
      setBanner({ type: "error", text: err?.message || "Could not send OTP." });
    } finally {
      setBusyRow("");
    }
  }

  async function handleVerifyEmailOtp(e) {
    e.preventDefault();
    setBanner({ type: "", text: "" });
    setBusyRow("email");
    try {
      await verifyEmailChangeOtp(newEmailInput.trim(), emailOtpInput.trim());
      setEditingRow(null);
      setEmailOtpSent(false);
      setEmailOtpInput("");
      setNewEmailInput("");
      setBanner({ type: "success", text: "Email address verified and updated." });
    } catch (err) {
      setBanner({ type: "error", text: err?.message || "Invalid or expired OTP." });
    } finally {
      setBusyRow("");
    }
  }

  async function handleSavePassword(e) {
    e.preventDefault();
    setBanner({ type: "", text: "" });
    setBusyRow("password");
    try {
      await updatePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setEditingRow(null);
      setBanner({ type: "success", text: "Password updated successfully." });
    } catch (err) {
      setBanner({ type: "error", text: err?.message || "Failed to update password." });
    } finally {
      setBusyRow("");
    }
  }

  return (
    <section className="auth-card">
      <div className="profile-hero-strip">
        <div className="profile-avatar-circle">{initials}</div>
        <div style={{ flex: 1 }}>
          <div className="profile-name">{auth.fullName}</div>
          <div className="profile-email">{auth.email}</div>
        </div>
        <span className="role-badge">{auth.role}</span>
      </div>

      <div className="profile-stats" style={{ marginBottom: 16 }}>
        <div className="stat-tile">
          <span>Enrolled Batches</span>
          <strong>{enrolledCount}</strong>
        </div>
        {auth?.role === "Student" && (
          <div className="stat-tile">
            <span>Payment Invoices</span>
            <strong>{receipts.length}</strong>
          </div>
        )}
      </div>

      {banner.text && (
        <div
          className={`alert ${banner.type === "error" ? "alert-error" : "alert-success"}`}
          style={{ marginBottom: 14 }}
        >
          {banner.text}
        </div>
      )}

      <div className="profile-rows-list">
        {/* 1. Full Name Row */}
        <div className="profile-edit-row">
          <div className="profile-row-head">
            <div>
              <div className="profile-row-label">Full Name</div>
              <div className="profile-row-value">{auth.fullName}</div>
            </div>
            {editingRow !== "name" && (
              <button type="button" className="btn-secondary btn-sm" onClick={() => openRow("name")}>
                Edit
              </button>
            )}
          </div>
          {editingRow === "name" && (
            <form onSubmit={handleSaveName} className="profile-inline-form">
              <input
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Full name"
              />
              <div className="actions">
                <button type="submit" disabled={busyRow === "name"} className="btn-primary btn-sm">
                  {busyRow === "name" ? "Saving..." : "Save"}
                </button>
                <button type="button" className="btn-secondary btn-sm" onClick={() => setEditingRow(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        {/* 2. Phone Number Row */}
        <div className="profile-edit-row">
          <div className="profile-row-head">
            <div>
              <div className="profile-row-label">Phone Number</div>
              <div className="profile-row-value">{savedPhone || "Not set"}</div>
            </div>
            {editingRow !== "phone" && (
              <button type="button" className="btn-secondary btn-sm" onClick={() => openRow("phone")}>
                Edit
              </button>
            )}
          </div>
          {editingRow === "phone" && (
            <form onSubmit={handleSavePhone} className="profile-inline-form">
              <input
                type="tel"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Phone number"
              />
              <div className="actions">
                <button type="submit" disabled={busyRow === "phone"} className="btn-primary btn-sm">
                  {busyRow === "phone" ? "Saving..." : "Save"}
                </button>
                <button type="button" className="btn-secondary btn-sm" onClick={() => setEditingRow(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        {/* 3. Email Address Row (OTP Flow) */}
        <div className="profile-edit-row">
          <div className="profile-row-head">
            <div>
              <div className="profile-row-label">Email Address</div>
              <div className="profile-row-value">{auth.email}</div>
            </div>
            {editingRow !== "email" && (
              <button type="button" className="btn-secondary btn-sm" onClick={() => openRow("email")}>
                Change Email
              </button>
            )}
          </div>
          {editingRow === "email" && (
            <form
              onSubmit={emailOtpSent ? handleVerifyEmailOtp : handleSendEmailOtp}
              className="profile-inline-form"
            >
              <input
                type="email"
                required
                disabled={emailOtpSent}
                value={newEmailInput}
                onChange={(e) => setNewEmailInput(e.target.value)}
                placeholder="Enter new email address"
              />
              {emailOtpSent && (
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={emailOtpInput}
                  onChange={(e) => setEmailOtpInput(e.target.value)}
                  placeholder="Enter 6-digit OTP"
                />
              )}
              <div className="actions">
                <button type="submit" disabled={busyRow === "email"} className="btn-primary btn-sm">
                  {busyRow === "email"
                    ? "Please wait..."
                    : emailOtpSent
                    ? "Verify & Update Email"
                    : "Send OTP"}
                </button>
                {emailOtpSent && (
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => {
                      setEmailOtpSent(false);
                      setEmailOtpInput("");
                    }}
                  >
                    Change Address
                  </button>
                )}
                <button type="button" className="btn-secondary btn-sm" onClick={() => setEditingRow(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        {/* 4. Password Row (Current Password Flow) */}
        <div className="profile-edit-row">
          <div className="profile-row-head">
            <div>
              <div className="profile-row-label">Password</div>
              <div className="profile-row-value">••••••••</div>
            </div>
            {editingRow !== "password" && (
              <button type="button" className="btn-secondary btn-sm" onClick={() => openRow("password")}>
                Change Password
              </button>
            )}
          </div>
          {editingRow === "password" && (
            <form onSubmit={handleSavePassword} className="profile-inline-form">
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 characters)"
              />
              <div className="actions">
                <button type="submit" disabled={busyRow === "password"} className="btn-primary btn-sm">
                  {busyRow === "password" ? "Updating..." : "Update Password"}
                </button>
                <button type="button" className="btn-secondary btn-sm" onClick={() => setEditingRow(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Saved Payment Invoices / Receipts Section */}
      {auth?.role === "Student" && (
      <div style={{ marginTop: 22 }}>
        <h3 className="section-title" style={{ marginBottom: 10 }}>Payment Receipts &amp; Invoices (PDF)</h3>
        {loadingReceipts ? (
          <div className="empty-card">Loading payment receipts...</div>
        ) : receipts.length === 0 ? (
          <div className="empty-card">No payment receipts saved yet.</div>
        ) : (
          <div className="profile-rows-list">
            {receipts.map((r) => (
              <div key={r.id} className="profile-edit-row">
                <div className="profile-row-head">
                  <div>
                    <div className="profile-row-label">
                      Invoice {r.receiptNumber} · {new Date(r.paidAtUtc).toLocaleDateString()}
                    </div>
                    <div className="profile-row-value">
                      {r.courseTitle} — {r.currency} {Number(r.amountPaid).toFixed(2)}
                    </div>
                    <div className="counts" style={{ marginTop: 2 }}>
                      Order: {r.razorpayOrderId} · Payment: {r.razorpayPaymentId}
                    </div>
                  </div>
                  <div className="actions">
                    <button
                      type="button"
                      disabled={activePdfId === r.id}
                      className="btn-secondary btn-sm"
                      onClick={() => handleViewReceipt(r)}
                    >
                      View PDF
                    </button>
                    <button
                      type="button"
                      disabled={activePdfId === r.id}
                      className="btn-primary btn-sm"
                      onClick={() => handleDownloadReceipt(r)}
                    >
                      {activePdfId === r.id ? "Loading..." : "Download PDF"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      <div className="actions" style={{ marginTop: 18 }}>
        <button type="button" onClick={onCheckSession} disabled={loading} className="btn-secondary">
          Verify Session
        </button>
        <button type="button" onClick={onLogout} disabled={loading} className="btn-danger">
          Logout
        </button>
      </div>
    </section>
  );
}
