import { useEffect, useState } from "react";

export default function ClassroomPage({
  apiBase,
  accessToken,
  courses,
  enrolledCourseIds,
  selectedCourseId,
  onSelectCourse,
  onEnroll,
  loading,
}) {
  const [selectedFolderId, setSelectedFolderId] = useState("");
  const [expandedFolders, setExpandedFolders] = useState({});
  const [contentCategory, setContentCategory] = useState("videos");
  const [activeVideo, setActiveVideo] = useState(null);
  const [videoPlaybackError, setVideoPlaybackError] = useState("");
  const [activePdf, setActivePdf] = useState(null);
  const [quizAnswers, setQuizAnswers] = useState({});

  const enrolledCourses = courses.filter((c) => enrolledCourseIds.includes(c.id));
  const selectedCourse =
    courses.find((c) => c.id === selectedCourseId) ||
    enrolledCourses[0] ||
    courses[0] ||
    null;

  useEffect(() => {
    const firstFolder = selectedCourse?.folders?.[0];
    if (firstFolder) {
      setSelectedFolderId((prev) =>
        selectedCourse.folders.some((f) => f.id === prev) ? prev : firstFolder.id
      );
      setExpandedFolders((prev) => ({ ...prev, [firstFolder.id]: true }));
    } else {
      setSelectedFolderId("");
    }
    setActiveVideo(null);
    setVideoPlaybackError("");
    setActivePdf(null);
  }, [selectedCourse?.id]);

  if (!selectedCourse) {
    return (
      <section className="auth-card">
        <div className="empty-card">
          No course available yet. Explore the catalog to enroll in a batch.
        </div>
      </section>
    );
  }

  const selectedFolder =
    selectedCourse.folders?.find((f) => f.id === selectedFolderId) ||
    selectedCourse.folders?.[0] ||
    null;

  const isEnrolled = enrolledCourseIds.includes(selectedCourse.id);
  const folderVideos = selectedFolder?.videos || [];
  const folderPdfs = selectedFolder?.pdfs || [];
  const folderQuizzes = selectedFolder?.quizzes || [];

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return "";
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
  }

  function handleSelectFolder(folderId) {
    setSelectedFolderId(folderId);
    setExpandedFolders((prev) => ({ ...prev, [folderId]: true }));
    setActiveVideo(null);
    setVideoPlaybackError("");
    setActivePdf(null);
  }

  return (
    <section className="auth-card">
      <div className="workspace-shell" style={{ marginTop: 0, borderTop: "none", paddingTop: 0 }}>
        <div className="course-banner">
          <div>
            <div className="banner-kicker">CLASSROOM WORKSPACE</div>
            <h2 className="banner-title">{selectedCourse.title}</h2>
            <div className="teachers-line">
              Faculty:{" "}
              {selectedCourse.assignedTeachers?.length
                ? selectedCourse.assignedTeachers.map((t) => t.fullName).join(", ")
                : "Synthesis Faculty"}
            </div>
          </div>

          <div className="actions">
            {courses.length > 0 && (
              <select
                className="batch-select"
                value={selectedCourse.id}
                onChange={(e) => onSelectCourse(e.target.value)}
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} {enrolledCourseIds.includes(c.id) ? "(Enrolled)" : ""}
                  </option>
                ))}
              </select>
            )}
            {!isEnrolled && (
              <button
                type="button"
                disabled={loading}
                className="btn-primary"
                onClick={() => onEnroll(selectedCourse.id, false)}
              >
                Enroll to Unlock
              </button>
            )}
          </div>
        </div>

        <div className="folder-layout">
          <aside className="folder-tree" aria-label="Course Topic Folders">
            <div className="tree-header">
              <span>TOPIC FOLDERS ({selectedCourse.folders?.length || 0})</span>
            </div>

            {(selectedCourse.folders || []).length === 0 ? (
              <div className="empty-tree">No topic folders added yet.</div>
            ) : (
              <div className="tree-list">
                {(selectedCourse.folders || []).map((f, idx) => {
                  const isSelected = selectedFolder?.id === f.id;
                  const isOpen = !!expandedFolders[f.id];
                  return (
                    <div
                      key={f.id}
                      className={`tree-node ${isSelected ? "tree-node-active" : ""}`}
                    >
                      <button
                        type="button"
                        className="tree-folder-btn"
                        onClick={() => {
                          if (isSelected) {
                            setExpandedFolders((prev) => ({
                              ...prev,
                              [f.id]: !prev[f.id],
                            }));
                          } else {
                            handleSelectFolder(f.id);
                          }
                        }}
                      >
                        <span className="tree-caret">{isOpen ? "▾" : "▸"}</span>
                        <span className="tree-folder-icon">📁</span>
                        <span className="tree-folder-name">
                          {idx + 1}. {f.title}
                        </span>
                        <span className="tree-badge">
                          {(f.videos?.length || 0) + (f.pdfs?.length || 0)}
                        </span>
                      </button>

                      {isOpen && (
                        <div className="tree-children">
                          {(f.videos || []).map((v) => (
                            <button
                              key={v.id}
                              type="button"
                              disabled={!isEnrolled}
                              className={`tree-leaf ${activeVideo?.id === v.id ? "tree-leaf-active" : ""}`}
                              onClick={() => {
                                setSelectedFolderId(f.id);
                                setContentCategory("videos");
                                setVideoPlaybackError("");
                                setActiveVideo(v);
                                setActivePdf(null);
                              }}
                            >
                              <span className="leaf-tag leaf-video">VIDEO</span>
                              <span className="leaf-title">{v.title}</span>
                            </button>
                          ))}
                          {(f.pdfs || []).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              disabled={!isEnrolled}
                              className={`tree-leaf ${activePdf?.id === p.id ? "tree-leaf-active" : ""}`}
                              onClick={() => {
                                setSelectedFolderId(f.id);
                                setContentCategory("pdfs");
                                setActivePdf(p);
                                setActiveVideo(null);
                                setVideoPlaybackError("");
                              }}
                            >
                              <span className="leaf-tag leaf-pdf">PDF</span>
                              <span className="leaf-title">{p.title}</span>
                            </button>
                          ))}
                          {!(f.videos?.length || f.pdfs?.length) && (
                            <div className="tree-empty-leaf">Empty folder</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </aside>

          <div className="folder-stage">
            {!selectedFolder ? (
              <div className="empty-stage">
                Select a topic folder on the left to view videos and PDF notes.
              </div>
            ) : (
              <>
                <div className="stage-header">
                  <div>
                    <div className="stage-kicker">SELECTED FOLDER</div>
                    <h3 className="stage-title">📁 {selectedFolder.title}</h3>
                  </div>

                  {isEnrolled && (
                    <div className="pill-filter">
                      <button
                        type="button"
                        className={`filter-btn ${contentCategory === "videos" ? "filter-active" : ""}`}
                        onClick={() => setContentCategory("videos")}
                      >
                        Videos ({folderVideos.length})
                      </button>
                      <button
                        type="button"
                        className={`filter-btn ${contentCategory === "pdfs" ? "filter-active" : ""}`}
                        onClick={() => setContentCategory("pdfs")}
                      >
                        PDFs ({folderPdfs.length})
                      </button>
                      <button
                        type="button"
                        className={`filter-btn ${contentCategory === "quizzes" ? "filter-active" : ""}`}
                        onClick={() => setContentCategory("quizzes")}
                      >
                        Quizzes ({folderQuizzes.length})
                      </button>
                    </div>
                  )}
                </div>

                {!isEnrolled ? (
                  <div className="lock-banner">
                    <strong>Enrollment Required:</strong> Enroll in{" "}
                    <strong>{selectedCourse.title}</strong> to watch lecture videos and read PDF notes.
                  </div>
                ) : (
                  <div className="stage-body">
                    {contentCategory === "videos" && (
                      <>
                        {activeVideo && (
                          <div className="viewer-box">
                            <div className="viewer-head">
                              <div>
                                <span className="leaf-tag leaf-video">NOW PLAYING</span>{" "}
                                <strong>{activeVideo.title}</strong>
                              </div>
                              <button
                                type="button"
                                className="btn-link"
                                onClick={() => {
                                  setActiveVideo(null);
                                  setVideoPlaybackError("");
                                }}
                              >
                                Close Player
                              </button>
                            </div>

                            {videoPlaybackError && (
                              <div className="alert alert-error">{videoPlaybackError}</div>
                            )}

                            <video
                              key={activeVideo.id}
                              controls
                              autoPlay
                              playsInline
                              preload="metadata"
                              className="video-player"
                              src={`${apiBase}/api/courses/videos/${activeVideo.id}/stream?access_token=${encodeURIComponent(accessToken)}`}
                              onError={() =>
                                setVideoPlaybackError(
                                  "Browser could not decode this video format. Ask faculty for an H.264/AAC .mp4 or .webm upload."
                                )
                              }
                            />
                          </div>
                        )}

                        <div className="resource-list">
                          {folderVideos.map((v, i) => (
                            <div
                              key={v.id}
                              className={`resource-row ${activeVideo?.id === v.id ? "resource-row-active" : ""}`}
                            >
                              <div className="resource-info">
                                <span className="resource-index">{i + 1}</span>
                                <div>
                                  <div className="resource-title">{v.title}</div>
                                  <div className="resource-sub">
                                    {v.contentType || "video/mp4"}
                                    {v.sizeBytes ? ` · ${formatBytes(v.sizeBytes)}` : ""}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                className="btn-primary btn-sm"
                                onClick={() => {
                                  setVideoPlaybackError("");
                                  setActiveVideo(v);
                                  setActivePdf(null);
                                }}
                              >
                                {activeVideo?.id === v.id ? "Playing" : "▶ Watch"}
                              </button>
                            </div>
                          ))}
                          {folderVideos.length === 0 && (
                            <span className="muted-sm">No video lectures in this folder yet.</span>
                          )}
                        </div>
                      </>
                    )}

                    {contentCategory === "pdfs" && (
                      <>
                        {activePdf && (
                          <div className="viewer-box">
                            <div className="viewer-head">
                              <div>
                                <span className="leaf-tag leaf-pdf">PDF READER</span>{" "}
                                <strong>{activePdf.title}</strong>
                              </div>
                              <div className="actions">
                                <a
                                  className="btn-link"
                                  target="_blank"
                                  rel="noreferrer"
                                  href={`${apiBase}/api/courses/pdfs/${activePdf.id}/view?access_token=${encodeURIComponent(accessToken)}`}
                                >
                                  Open in New Tab
                                </a>
                                <button
                                  type="button"
                                  className="btn-link"
                                  onClick={() => setActivePdf(null)}
                                >
                                  Close PDF
                                </button>
                              </div>
                            </div>
                            <iframe
                              key={activePdf.id}
                              title={activePdf.title}
                              className="pdf-viewer"
                              src={`${apiBase}/api/courses/pdfs/${activePdf.id}/view?access_token=${encodeURIComponent(accessToken)}`}
                            />
                          </div>
                        )}

                        <div className="resource-list">
                          {folderPdfs.map((p, i) => (
                            <div
                              key={p.id}
                              className={`resource-row ${activePdf?.id === p.id ? "resource-row-active" : ""}`}
                            >
                              <div className="resource-info">
                                <span className="resource-index">{i + 1}</span>
                                <div>
                                  <div className="resource-title">{p.title}</div>
                                  <div className="resource-sub">
                                    PDF Study Notes
                                    {p.sizeBytes ? ` · ${formatBytes(p.sizeBytes)}` : ""}
                                  </div>
                                </div>
                              </div>
                              <div className="actions">
                                <button
                                  type="button"
                                  className="btn-primary btn-sm"
                                  onClick={() => {
                                    setActivePdf(p);
                                    setActiveVideo(null);
                                    setVideoPlaybackError("");
                                  }}
                                >
                                  {activePdf?.id === p.id ? "Reading" : "Read PDF"}
                                </button>
                                <a
                                  className="btn-link"
                                  target="_blank"
                                  rel="noreferrer"
                                  href={`${apiBase}/api/courses/pdfs/${p.id}/view?access_token=${encodeURIComponent(accessToken)}`}
                                >
                                  Tab ↗
                                </a>
                              </div>
                            </div>
                          ))}
                          {folderPdfs.length === 0 && (
                            <span className="muted-sm">No PDF notes in this folder yet.</span>
                          )}
                        </div>
                      </>
                    )}

                    {contentCategory === "quizzes" && (
                      <div className="resource-list">
                        {folderQuizzes.map((q) => (
                          <div key={q.id} className="quiz-card">
                            <div className="quiz-head">
                              <strong>{q.title}</strong>
                              <span className="price-tag">Pass: {q.passingScorePercent}%</span>
                            </div>
                            {(q.questions || []).map((ques, qIdx) => {
                              const key = `${q.id}-${qIdx}`;
                              const chosen = quizAnswers[key];
                              return (
                                <div key={key} className="quiz-q">
                                  <div className="quiz-prompt">
                                    {qIdx + 1}. {ques.prompt}
                                  </div>
                                  <div className="quiz-opts">
                                    {(ques.options || []).map((opt, oIdx) => (
                                      <button
                                        key={oIdx}
                                        type="button"
                                        className={`quiz-opt-btn ${chosen === oIdx ? "quiz-opt-selected" : ""}`}
                                        onClick={() =>
                                          setQuizAnswers((prev) => ({ ...prev, [key]: oIdx }))
                                        }
                                      >
                                        {opt}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ))}
                        {folderQuizzes.length === 0 && (
                          <span className="muted-sm">No practice quizzes in this folder yet.</span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
