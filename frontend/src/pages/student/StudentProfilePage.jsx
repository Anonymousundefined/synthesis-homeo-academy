export default function StudentProfilePage({
  auth,
  enrolledCount,
  onCheckSession,
  onLogout,
  loading,
}) {
  return (
    <section className="auth-card">
      <div className="profile-row">
        <div>
          <div className="profile-name">{auth.fullName}</div>
          <div className="profile-email">{auth.email}</div>
        </div>
        <span className="role-badge">{auth.role}</span>
      </div>

      <div className="profile-stats">
        <div className="stat-tile">
          <span>Enrolled Batches</span>
          <strong>{enrolledCount}</strong>
        </div>
        <div className="stat-tile">
          <span>Active Session</span>
          <strong>Single-Device Protected</strong>
        </div>
      </div>

      <div className="actions">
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
