import { useEffect, useState } from "react";

function getCompletedSet() {
  try {
    return new Set(JSON.parse(localStorage.getItem("sha_completed_items") || "[]"));
  } catch {
    return new Set();
  }
}

export default function StudentHomePage({
  studentName,
  enrolledCourses,
  catalogCourses,
  onOpenClassroom,
  onNavigate,
  onEnroll,
  loading,
}) {
  const [completedSet, setCompletedSet] = useState(getCompletedSet);

  useEffect(() => {
    const sync = () => setCompletedSet(getCompletedSet());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const totalItems = enrolledCourses.reduce(
    (acc, c) =>
      acc +
      (c.folders || []).reduce(
        (fAcc, f) => fAcc + (f.videos?.length || 0) + (f.pdfs?.length || 0),
        0
      ),
    0
  );

  const completedCount = enrolledCourses.reduce(
    (acc, c) =>
      acc +
      (c.folders || []).reduce(
        (fAcc, f) =>
          fAcc +
          (f.videos || []).filter((v) => completedSet.has(`v-${v.id}`)).length +
          (f.pdfs || []).filter((p) => completedSet.has(`p-${p.id}`)).length,
        0
      ),
    0
  );

  const progressPct = totalItems > 0 ? Math.round((completedCount / totalItems) * 100) : 0;
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (progressPct / 100) * circumference;

  const previewCourses = catalogCourses.slice(0, 3);

  return (
    <div className="stack">
      <section className="clean-hero-card">
        <div>
          <h1 className="clean-hero-title">Welcome, {studentName}</h1>
        </div>

        {enrolledCourses.length > 0 && (
          <div className="clean-ring-box" title={`${completedCount} of ${totalItems} lessons completed`}>
            <svg width="54" height="54" viewBox="0 0 54 54">
              <circle
                cx="27"
                cy="27"
                r={radius}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="5"
              />
              <circle
                cx="27"
                cy="27"
                r={radius}
                fill="none"
                stroke="#0f766e"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                transform="rotate(-90 27 27)"
                style={{ transition: "stroke-dashoffset 0.4s ease" }}
              />
              <text
                x="27"
                y="31"
                textAnchor="middle"
                fill="#0f172a"
                fontSize="12"
                fontWeight="700"
              >
                {progressPct}%
              </text>
            </svg>
            <div className="clean-ring-meta">
              <strong>{completedCount}/{totalItems}</strong>
              <span>Completed</span>
            </div>
          </div>
        )}
      </section>

      {enrolledCourses.length > 0 ? (
        <section className="auth-card">
          <div className="section-head">
            <h2 className="section-title" style={{ margin: 0 }}>Continue Learning</h2>
            {enrolledCourses.length > 3 && (
              <button
                type="button"
                className="btn-link"
                onClick={() => onNavigate("batches")}
              >
                All Batches ({enrolledCourses.length}) →
              </button>
            )}
          </div>
          <div className="course-grid course-grid-compact">
            {enrolledCourses.slice(0, 3).map((batch) => {
              const bTotal = (batch.folders || []).reduce(
                (s, f) => s + (f.videos?.length || 0) + (f.pdfs?.length || 0),
                0
              );
              const bDone = (batch.folders || []).reduce(
                (s, f) =>
                  s +
                  (f.videos || []).filter((v) => completedSet.has(`v-${v.id}`)).length +
                  (f.pdfs || []).filter((p) => completedSet.has(`p-${p.id}`)).length,
                0
              );
              const bPct = bTotal > 0 ? Math.round((bDone / bTotal) * 100) : 0;

              return (
                <div
                  key={batch.id}
                  className="course-card clean-card"
                  onClick={() => onOpenClassroom(batch.id)}
                >
                  <div className="course-card-top">
                    <span className="batch-pill">BATCH</span>
                    <span className="counts">{bPct}%</span>
                  </div>
                  <strong className="course-card-title">{batch.title}</strong>
                  <div className="mini-progress-track">
                    <div className="mini-progress-fill" style={{ width: `${bPct}%` }} />
                  </div>
                  <div className="course-card-foot">
                    <span className="counts">
                      {batch.folders?.length || 0} Folders · {bTotal} Lessons
                    </span>
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenClassroom(batch.id);
                      }}
                    >
                      Open
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="auth-card">
          <div className="section-head">
            <h2 className="section-title" style={{ margin: 0 }}>Courses</h2>
            <button
              type="button"
              className="btn-link"
              onClick={() => onNavigate("explore")}
            >
              Explore All →
            </button>
          </div>
          <div className="course-grid course-grid-compact">
            {previewCourses.map((c) => (
              <div key={c.id} className="course-card clean-card">
                <div className="course-card-top">
                  <span className="batch-pill">COURSE</span>
                  <span className="price-tag">{c.price > 0 ? `₹${c.price}` : "FREE"}</span>
                </div>
                <strong className="course-card-title">{c.title}</strong>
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
