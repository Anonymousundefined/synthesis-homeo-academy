import { useEffect, useState } from "react";

function loadCompletedSet() {
  try {
    return new Set(JSON.parse(localStorage.getItem("sha_completed_items") || "[]"));
  } catch {
    return new Set();
  }
}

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
  const [resourceSearch, setResourceSearch] = useState("");
  const [activeVideo, setActiveVideo] = useState(null);
  const [theatreMode, setTheatreMode] = useState(false);
  const [videoPlaybackError, setVideoPlaybackError] = useState("");
  const [activePdf, setActivePdf] = useState(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState({});
  const [activeQuizId, setActiveQuizId] = useState(null);
  const [completedSet, setCompletedSet] = useState(loadCompletedSet);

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
    setActiveQuizId(null);
    setResourceSearch("");
  }, [selectedCourse?.id]);

  useEffect(() => {
    if (!activePdf) {
      setPdfBlobUrl("");
      setPdfError("");
      setPdfLoading(false);
      return;
    }

    let cancelled = false;
    let createdUrl = "";
    setPdfLoading(true);
    setPdfError("");
    setPdfBlobUrl("");

    const url = `${apiBase}/api/courses/pdfs/${activePdf.id}/view${
      accessToken ? `?access_token=${encodeURIComponent(accessToken)}` : ""
    }`;

    fetch(url, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    })
      .then(async (res) => {
        if (!res.ok) {
          const msg = await res.text().catch(() => "");
          throw new Error(msg || `Could not load PDF (HTTP ${res.status})`);
        }
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        const pdfBlob = new Blob([blob], { type: "application/pdf" });
        createdUrl = URL.createObjectURL(pdfBlob);
        setPdfBlobUrl(createdUrl);
      })
      .catch((err) => {
        if (!cancelled) setPdfError(err.message || "Failed to load PDF document.");
      })
      .finally(() => {
        if (!cancelled) setPdfLoading(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [activePdf?.id, apiBase, accessToken]);

  function toggleCompleted(itemKey) {
    setCompletedSet((prev) => {
      const next = new Set(prev);
      if (next.has(itemKey)) next.delete(itemKey);
      else next.add(itemKey);
      localStorage.setItem("sha_completed_items", JSON.stringify([...next]));
      return next;
    });
  }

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
  const query = resourceSearch.trim().toLowerCase();
  const folderVideos = (selectedFolder?.videos || []).filter(
    (v) => !query || v.title.toLowerCase().includes(query)
  );
  const folderPdfs = (selectedFolder?.pdfs || []).filter(
    (p) => !query || p.title.toLowerCase().includes(query)
  );
  const folderQuizzes = (selectedFolder?.quizzes || []).filter(
    (q) => !query || q.title.toLowerCase().includes(query)
  );

  const folderTotal = selectedFolder?.videos?.length || 0;
  const folderDone = (selectedFolder?.videos || []).filter((v) =>
    completedSet.has(`v-${v.id}`)
  ).length;
  const folderPct = folderTotal > 0 ? Math.round((folderDone / folderTotal) * 100) : 0;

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

        <div className={`folder-layout ${theatreMode ? "folder-layout-theatre" : ""}`}>
          {!theatreMode && (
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
                            {f.videos?.length || 0}
                          </span>
                        </button>

                        {isOpen && (
                          <div className="tree-children">
                            {(f.videos || []).map((v) => {
                              const done = completedSet.has(`v-${v.id}`);
                              return (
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
                                  <span className="leaf-tag leaf-video">
                                    {done ? "✓" : "VIDEO"}
                                  </span>
                                  <span className="leaf-title">{v.title}</span>
                                </button>
                              );
                            })}
                            {!(f.videos?.length || 0) && (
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
          )}

          <div className="folder-stage">
            {!selectedFolder ? (
              <div className="empty-stage">
                Select a topic folder on the left to view videos and PDF notes.
              </div>
            ) : (
              <>
                <div className="stage-header">
                  <div>
                    <div className="stage-kicker">
                      TOPIC FOLDER · {folderDone}/{folderTotal} COMPLETED ({folderPct}%)
                    </div>
                    <h3 className="stage-title">📁 {selectedFolder.title}</h3>
                  </div>

                  {isEnrolled && (
                    <div className="actions">
                      <input
                        type="search"
                        className="student-search-input"
                        value={resourceSearch}
                        onChange={(e) => setResourceSearch(e.target.value)}
                        placeholder="Filter lectures or PDFs..."
                      />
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
                          <div className={theatreMode ? "theatre-wrap" : "viewer-box"}>
                            <div className={theatreMode ? "theatre-bar" : "viewer-head"}>
                              <div>
                                <span className="leaf-tag leaf-video">NOW PLAYING</span>{" "}
                                <strong>{activeVideo.title}</strong>
                              </div>
                              <div className="actions">
                                <button
                                  type="button"
                                  className={`complete-toggle-btn ${completedSet.has(`v-${activeVideo.id}`) ? "done" : ""}`}
                                  onClick={() => toggleCompleted(`v-${activeVideo.id}`)}
                                >
                                  {completedSet.has(`v-${activeVideo.id}`)
                                    ? "✓ Completed"
                                    : "Mark Complete"}
                                </button>
                                <button
                                  type="button"
                                  className="complete-toggle-btn"
                                  onClick={() => setTheatreMode((t) => !t)}
                                >
                                  {theatreMode ? "Exit Theatre" : "Theatre View"}
                                </button>
                                <button
                                  type="button"
                                  className="btn-link"
                                  onClick={() => {
                                    setActiveVideo(null);
                                    setTheatreMode(false);
                                    setVideoPlaybackError("");
                                  }}
                                >
                                  Close
                                </button>
                              </div>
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
                          {folderVideos.map((v, i) => {
                            const isDone = completedSet.has(`v-${v.id}`);
                            return (
                              <div
                                key={v.id}
                                className={`resource-row ${activeVideo?.id === v.id ? "resource-row-active" : ""} ${isDone ? "resource-row-completed" : ""}`}
                              >
                                <div className="resource-info">
                                  <span className="resource-index">{isDone ? "✓" : i + 1}</span>
                                  <div>
                                    <div className="resource-title">{v.title}</div>
                                    <div className="resource-sub">
                                      {v.contentType || "video/mp4"}
                                      {v.sizeBytes ? ` · ${formatBytes(v.sizeBytes)}` : ""}
                                    </div>
                                  </div>
                                </div>
                                <div className="actions">
                                  {v.attachedPdf && (
                                    <button
                                      type="button"
                                      className="btn-secondary btn-sm"
                                      onClick={() => {
                                        setContentCategory("pdfs");
                                        setActivePdf(v.attachedPdf);
                                        setActiveVideo(null);
                                        setVideoPlaybackError("");
                                      }}
                                    >
                                      Notes PDF
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className={`complete-toggle-btn ${isDone ? "done" : ""}`}
                                    onClick={() => toggleCompleted(`v-${v.id}`)}
                                  >
                                    {isDone ? "✓ Done" : "Mark Done"}
                                  </button>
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
                              </div>
                            );
                          })}
                          {folderVideos.length === 0 && (
                            <span className="muted-sm">No matching video lectures in this folder.</span>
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
                                <button
                                  type="button"
                                  className={`complete-toggle-btn ${completedSet.has(`p-${activePdf.id}`) ? "done" : ""}`}
                                  onClick={() => toggleCompleted(`p-${activePdf.id}`)}
                                >
                                  {completedSet.has(`p-${activePdf.id}`) ? "✓ Read" : "Mark Read"}
                                </button>
                                <button
                                  type="button"
                                  className="btn-link"
                                  onClick={() => setActivePdf(null)}
                                >
                                  Close PDF
                                </button>
                              </div>
                            </div>
                            {pdfLoading && <div className="empty-stage">Loading PDF document...</div>}
                            {pdfError && <div className="alert alert-error">{pdfError}</div>}
                            {!pdfLoading && !pdfError && pdfBlobUrl && (
                              <iframe
                                key={pdfBlobUrl}
                                title={activePdf.title}
                                className="pdf-viewer"
                                src={pdfBlobUrl}
                              />
                            )}
                          </div>
                        )}

                        <div className="resource-list">
                          {folderPdfs.map((p, i) => {
                            const isDone = completedSet.has(`p-${p.id}`);
                            return (
                              <div
                                key={p.id}
                                className={`resource-row ${activePdf?.id === p.id ? "resource-row-active" : ""} ${isDone ? "resource-row-completed" : ""}`}
                              >
                                <div className="resource-info">
                                  <span className="resource-index">{isDone ? "✓" : i + 1}</span>
                                  <div>
                                    <div className="resource-title">{p.title}</div>
                                    <div className="resource-sub">
                                      PDF Study Notes{p.sizeBytes ? ` · ${formatBytes(p.sizeBytes)}` : ""}
                                    </div>
                                  </div>
                                </div>
                                <div className="actions">
                                  <button
                                    type="button"
                                    className={`complete-toggle-btn ${isDone ? "done" : ""}`}
                                    onClick={() => toggleCompleted(`p-${p.id}`)}
                                  >
                                    {isDone ? "✓ Read" : "Mark Read"}
                                  </button>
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
                                </div>
                              </div>
                            );
                          })}
                          {folderPdfs.length === 0 && (
                            <span className="muted-sm">No PDF notes in this folder yet.</span>
                          )}
                        </div>
                      </>
                    )}

                    {contentCategory === "quizzes" && (
                      <div className="stack">
                        {folderQuizzes.length === 0 ? (
                          <span className="muted-sm">No quizzes in this folder yet.</span>
                        ) : (
                          <div className="resource-list">
                            {folderQuizzes.map((q, idx) => {
                              const questions = q.questions || [];
                              const isSubmitted = !!quizSubmitted[q.id];
                              const isActive = activeQuizId === q.id;
                              let correctCount = 0;
                              questions.forEach((ques, qIdx) => {
                                if (quizAnswers[`${q.id}-${qIdx}`] === ques.correctOptionIndex) {
                                  correctCount += 1;
                                }
                              });
                              const scorePct = questions.length
                                ? Math.round((correctCount / questions.length) * 100)
                                : 0;

                              return (
                                <div
                                  key={q.id}
                                  className={`resource-row ${isActive ? "resource-row-active" : ""} ${isSubmitted ? "resource-row-completed" : ""}`}
                                >
                                  <div className="resource-info">
                                    <span className="resource-index">{isSubmitted ? "✓" : idx + 1}</span>
                                    <div>
                                      <div className="resource-title">{q.title}</div>
                                      <div className="resource-sub">
                                        {questions.length} Question{questions.length === 1 ? "" : "s"} · Pass: {q.passingScorePercent}%
                                        {isSubmitted ? ` · True: ${correctCount}/${questions.length} (${scorePct}%)` : ""}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="actions">
                                    <button
                                      type="button"
                                      className="btn-primary btn-sm"
                                      onClick={() => setActiveQuizId(isActive ? null : q.id)}
                                    >
                                      {isActive ? "Hide Quiz" : isSubmitted ? "View Result" : "Start Quiz"}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {(() => {
                          const activeQuiz = folderQuizzes.find((q) => q.id === activeQuizId);
                          if (!activeQuiz) return null;
                          const questions = activeQuiz.questions || [];
                          const isSubmitted = !!quizSubmitted[activeQuiz.id];
                          let correctCount = 0;
                          questions.forEach((ques, qIdx) => {
                            if (quizAnswers[`${activeQuiz.id}-${qIdx}`] === ques.correctOptionIndex) {
                              correctCount += 1;
                            }
                          });
                          const scorePct = questions.length
                            ? Math.round((correctCount / questions.length) * 100)
                            : 0;

                          return (
                            <div className="quiz-card">
                              <div className="quiz-head">
                                <strong>{activeQuiz.title}</strong>
                                <div className="actions">
                                  <span className="price-tag">
                                    {isSubmitted
                                      ? `True: ${correctCount}/${questions.length} (${scorePct}%)`
                                      : `Pass: ${activeQuiz.passingScorePercent}%`}
                                  </span>
                                  <button
                                    type="button"
                                    className="btn-link"
                                    onClick={() => setActiveQuizId(null)}
                                  >
                                    Close
                                  </button>
                                </div>
                              </div>

                              {isSubmitted && (
                                <div className="alert alert-success" style={{ marginTop: 8 }}>
                                  You got <strong>{correctCount}</strong> out of{" "}
                                  <strong>{questions.length}</strong> true ({scorePct}%).
                                </div>
                              )}

                              {questions.map((ques, qIdx) => {
                                const key = `${activeQuiz.id}-${qIdx}`;
                                const chosen = quizAnswers[key];
                                const reasonMap = ques.wrongOptionReasons || {};
                                const reasonEntries = Object.entries(reasonMap).filter(
                                  ([, reason]) => reason && reason.trim().length > 0
                                );

                                return (
                                  <div key={key} className="quiz-q">
                                    <div className="quiz-prompt">
                                      {qIdx + 1}. {ques.prompt}
                                    </div>
                                    <div className="quiz-opts">
                                      {(ques.options || []).map((opt, oIdx) => {
                                        const isCorrect =
                                          isSubmitted && oIdx === ques.correctOptionIndex;
                                        const isWrong =
                                          isSubmitted &&
                                          chosen === oIdx &&
                                          oIdx !== ques.correctOptionIndex;
                                        return (
                                          <button
                                            key={oIdx}
                                            type="button"
                                            className={`quiz-opt-btn ${chosen === oIdx ? "quiz-opt-selected" : ""} ${isCorrect ? "quiz-opt-correct" : ""} ${isWrong ? "quiz-opt-wrong" : ""}`}
                                            onClick={() =>
                                              !isSubmitted &&
                                              setQuizAnswers((prev) => ({
                                                ...prev,
                                                [key]: oIdx,
                                              }))
                                            }
                                          >
                                            {opt}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    {isSubmitted && (
                                      <div className="mini-card" style={{ marginTop: 8, padding: 10 }}>
                                        <div className="muted-sm" style={{ fontWeight: 600 }}>
                                          Correct Answer: Option {(ques.correctOptionIndex ?? 0) + 1} —{" "}
                                          {(ques.options || [])[ques.correctOptionIndex] || ""}
                                        </div>
                                        <div className="stack" style={{ gap: 4, marginTop: 6 }}>
                                          <span className="muted-sm" style={{ fontWeight: 600 }}>
                                            Reason (Why Correct &amp; Explanation):
                                          </span>
                                          {reasonEntries.length > 0 ? (
                                            reasonEntries.map(([idxKey, reasonText]) => {
                                              if (idxKey === "summary") {
                                                return (
                                                  <div
                                                    key={idxKey}
                                                    className="muted-sm"
                                                    style={{ whiteSpace: "pre-line" }}
                                                  >
                                                    {reasonText}
                                                  </div>
                                                );
                                              }
                                              const idxNum = Number(idxKey);
                                              const optLabel = (ques.options || [])[idxNum]
                                                ? `Option ${idxNum + 1} (${ques.options[idxNum]})`
                                                : `Option ${idxNum + 1}`;
                                              return (
                                                <div key={idxKey} className="muted-sm">
                                                  • <strong>{optLabel}:</strong> {reasonText}
                                                </div>
                                              );
                                            })
                                          ) : (
                                            <div className="muted-sm">
                                              No explanation added by teacher for this question.
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}

                              <div className="actions">
                                {!isSubmitted ? (
                                  <button
                                    type="button"
                                    className="btn-primary btn-sm"
                                    onClick={() =>
                                      setQuizSubmitted((prev) => ({
                                        ...prev,
                                        [activeQuiz.id]: true,
                                      }))
                                    }
                                  >
                                    Submit Quiz
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn-secondary btn-sm"
                                    onClick={() => {
                                      setQuizSubmitted((prev) => ({
                                        ...prev,
                                        [activeQuiz.id]: false,
                                      }));
                                      const next = { ...quizAnswers };
                                      questions.forEach((_, i) => delete next[`${activeQuiz.id}-${i}`]);
                                      setQuizAnswers(next);
                                    }}
                                  >
                                    Retake Quiz
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })()}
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
