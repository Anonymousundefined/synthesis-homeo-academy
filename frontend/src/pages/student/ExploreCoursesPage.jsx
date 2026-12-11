import { useState } from "react";

export default function ExploreCoursesPage({
  courses,
  enrolledCourseIds,
  onEnroll,
  onOpenClassroom,
  loading,
}) {
  const [search, setSearch] = useState("");
  const [priceFilter, setPriceFilter] = useState("all");

  const filtered = courses.filter((c) => {
    const matchesQuery =
      !search.trim() ||
      c.title.toLowerCase().includes(search.trim().toLowerCase()) ||
      (c.description || "").toLowerCase().includes(search.trim().toLowerCase());
    const matchesPrice =
      priceFilter === "all" ||
      (priceFilter === "free" && (!c.price || c.price <= 0)) ||
      (priceFilter === "paid" && c.price > 0);
    return matchesQuery && matchesPrice;
  });

  return (
    <section className="auth-card">
      <div className="section-head">
        <div>
          <h2 className="section-title" style={{ margin: 0 }}>Explore Courses</h2>
          <p className="muted-sm">
            Enroll in any batch to unlock its topic folders, recorded lectures, and PDF notes.
          </p>
        </div>
        <div className="pill-filter">
          <button
            type="button"
            className={`filter-btn ${priceFilter === "all" ? "filter-active" : ""}`}
            onClick={() => setPriceFilter("all")}
          >
            All
          </button>
          <button
            type="button"
            className={`filter-btn ${priceFilter === "free" ? "filter-active" : ""}`}
            onClick={() => setPriceFilter("free")}
          >
            Free
          </button>
          <button
            type="button"
            className={`filter-btn ${priceFilter === "paid" ? "filter-active" : ""}`}
            onClick={() => setPriceFilter("paid")}
          >
            Paid
          </button>
        </div>
      </div>

      <div className="search-row">
        <input
          type="search"
          className="search-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search courses by title or topic..."
        />
      </div>

      {filtered.length === 0 ? (
        <div className="empty-card">No courses match your current search or filter.</div>
      ) : (
        <div className="course-grid">
          {filtered.map((course) => {
            const enrolled = enrolledCourseIds.includes(course.id);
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
              <div key={course.id} className="course-card">
                <div className="course-card-top">
                  <span className="batch-pill">{enrolled ? "ENROLLED" : "AVAILABLE"}</span>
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
                  {enrolled ? (
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() => onOpenClassroom(course.id)}
                    >
                      Open Classroom
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={loading}
                      className="btn-primary btn-sm"
                      onClick={() => onEnroll(course.id, true)}
                    >
                      Enroll Now
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
