import { useState } from "react";

function getCompletedSet() {
  try {
    return new Set(JSON.parse(localStorage.getItem("sha_completed_items") || "[]"));
  } catch {
    return new Set();
  }
}

export default function MyBatchesPage({
  enrolledCourses,
  onOpenClassroom,
  onExploreMore,
}) {
  const [completedSet] = useState(getCompletedSet);

  return (
    <section className="auth-card">
      <div className="section-head">
        <h2 className="section-title" style={{ margin: 0 }}>My Batches</h2>
        <button type="button" className="btn-secondary btn-sm" onClick={onExploreMore}>
          + Explore
        </button>
      </div>

      {enrolledCourses.length === 0 ? (
        <div className="empty-card">
          <p style={{ margin: "0 0 12px" }}>No enrolled batches yet.</p>
          <button type="button" className="btn-primary btn-sm" onClick={onExploreMore}>
            Browse Courses
          </button>
        </div>
      ) : (
        <div className="course-grid">
          {enrolledCourses.map((course) => {
            const folderCount = course.folders?.length || 0;
            const videoCount = (course.folders || []).reduce(
              (sum, f) => sum + (f.videos?.length || 0),
              0
            );
            const pdfCount = (course.folders || []).reduce(
              (sum, f) => sum + (f.pdfs?.length || 0),
              0
            );
            const totalItems = videoCount + pdfCount;
            const doneItems = (course.folders || []).reduce(
              (sum, f) =>
                sum +
                (f.videos || []).filter((v) => completedSet.has(`v-${v.id}`)).length +
                (f.pdfs || []).filter((p) => completedSet.has(`p-${p.id}`)).length,
              0
            );
            const pct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

            return (
              <div
                key={course.id}
                className="course-card clean-card"
                onClick={() => onOpenClassroom(course.id)}
              >
                <div className="course-card-top">
                  <span className="batch-pill">ENROLLED</span>
                  <span className="counts">{pct}% Complete</span>
                </div>
                <strong className="course-card-title">{course.title}</strong>
                <div className="mini-progress-track">
                  <div className="mini-progress-fill" style={{ width: `${pct}%` }} />
                </div>
                <div className="course-stats">
                  <span>{folderCount} Folders</span>
                  <span>·</span>
                  <span>{videoCount} Videos</span>
                  <span>·</span>
                  <span>{pdfCount} PDFs</span>
                </div>
                <div className="course-card-foot">
                  <span className="faculty-chip">
                    {course.assignedTeachers?.length
                      ? course.assignedTeachers.map((t) => t.fullName).join(", ")
                      : "Synthesis Faculty"}
                  </span>
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenClassroom(course.id);
                    }}
                  >
                    Classroom →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
