export default function MyBatchesPage({
  enrolledCourses,
  onOpenClassroom,
  onExploreMore,
}) {
  return (
    <section className="auth-card">
      <div className="section-head">
        <div>
          <h2 className="section-title" style={{ margin: 0 }}>My Batches</h2>
          <p className="muted-sm">
            Your enrolled batches for Synthesis Homeo Academy. Select one to enter its classroom.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={onExploreMore}>
          + Explore Courses
        </button>
      </div>

      {enrolledCourses.length === 0 ? (
        <div className="empty-card">
          <p style={{ margin: "0 0 10px" }}>You are not enrolled in any batch yet.</p>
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

            return (
              <div
                key={course.id}
                className="course-card"
                onClick={() => onOpenClassroom(course.id)}
              >
                <div className="course-card-top">
                  <span className="batch-pill">ENROLLED</span>
                  <span className="price-tag">{course.price > 0 ? `₹${course.price}` : "FREE"}</span>
                </div>
                <strong className="course-card-title">{course.title}</strong>
                {course.description && (
                  <p className="muted-sm line-clamp-2">{course.description}</p>
                )}
                <div className="course-stats">
                  <span>📁 {folderCount} Folders</span>
                  <span>·</span>
                  <span>🎬 {videoCount} Videos</span>
                  <span>·</span>
                  <span>📄 {pdfCount} PDFs</span>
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
                    Open Classroom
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
