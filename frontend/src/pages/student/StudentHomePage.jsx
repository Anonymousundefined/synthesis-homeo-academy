export default function StudentHomePage({
  studentName,
  enrolledCourses,
  catalogCourses,
  onOpenClassroom,
  onNavigate,
  onEnroll,
  loading,
}) {
  const activeBatch = enrolledCourses[0] || null;
  const previewCourses = catalogCourses.slice(0, 3);

  return (
    <div className="stack">
      <section className="hero-banner">
        <div>
          <div className="hero-kicker">SYNTHESIS HOMEO ACADEMY</div>
          <h2 className="hero-title">Welcome back, {studentName}</h2>
          <p className="hero-sub">
            Structured homeopathy batches, topic folders, recorded lectures, and PDF notes.
          </p>
        </div>
        <div className="hero-metrics">
          <div className="metric-box">
            <strong>{enrolledCourses.length}</strong>
            <span>Enrolled</span>
          </div>
          <div className="metric-box">
            <strong>{catalogCourses.length}</strong>
            <span>Courses</span>
          </div>
        </div>
      </section>

      {activeBatch ? (
        <section className="auth-card">
          <div className="section-head">
            <h3 className="section-title" style={{ margin: 0 }}>Resume Studying</h3>
            <button
              type="button"
              className="btn-link"
              onClick={() => onNavigate("batches")}
            >
              All Batches →
            </button>
          </div>
          <div className="resume-card">
            <div>
              <span className="batch-pill">CONTINUE LEARNING</span>
              <h4 className="resume-title">{activeBatch.title}</h4>
              <p className="muted-sm">
                {activeBatch.folders?.length || 0} topic folders available in Classroom.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={() => onOpenClassroom(activeBatch.id)}
            >
              Open Classroom
            </button>
          </div>
        </section>
      ) : (
        <section className="auth-card">
          <div className="section-head">
            <h3 className="section-title" style={{ margin: 0 }}>Recommended Courses</h3>
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => onNavigate("explore")}
            >
              Explore All
            </button>
          </div>
          <div className="course-grid course-grid-compact">
            {previewCourses.map((c) => (
              <div key={c.id} className="course-card">
                <div className="course-card-top">
                  <span className="batch-pill">COURSE</span>
                  <span className="price-tag">{c.price > 0 ? `₹${c.price}` : "FREE"}</span>
                </div>
                <strong className="course-card-title">{c.title}</strong>
                {c.description && <p className="muted-sm line-clamp-2">{c.description}</p>}
                <div className="course-card-foot">
                  <span className="counts">{c.folders?.length || 0} Folders</span>
                  <button
                    type="button"
                    disabled={loading}
                    className="btn-primary btn-sm"
                    onClick={() => onEnroll(c.id, true)}
                  >
                    Enroll
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
