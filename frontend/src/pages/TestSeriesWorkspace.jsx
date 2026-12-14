import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

function formatExamTimer(secs) {
  const hrs = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function isAnswerProvided(val) {
  if (val == null) return false;
  const str = typeof val === "string" ? val.trim() : JSON.stringify(val);
  if (!str || str === "[]" || str === "\"\"") return false;
  return true;
}

function formatOptionValue(rawVal, optionsJson) {
  if (rawVal == null || String(rawVal).trim() === "") return "Not Answered";
  let opts = [];
  if (optionsJson) {
    try {
      opts = JSON.parse(optionsJson) || [];
    } catch {
      opts = [];
    }
  }
  const str = String(rawVal).trim();
  if (str.startsWith("[")) {
    try {
      const arr = JSON.parse(str);
      if (Array.isArray(arr)) {
        if (arr.length === 0) return "Not Answered";
        return arr
          .map((idx) => {
            const num = Number(idx);
            return Number.isInteger(num) && opts[num] != null
              ? `Option ${num + 1}: ${opts[num]}`
              : String(idx);
          })
          .join(", ");
      }
    } catch {
      // fallback
    }
  }
  const num = Number(str);
  if (/^\d+$/.test(str) && Number.isInteger(num) && opts[num] != null) {
    return `Option ${num + 1}: ${opts[num]}`;
  }
  return str;
}

function getQuestionOutcome(item) {
  if (!isAnswerProvided(item?.submittedAnswer)) return "unanswered";
  if (item?.isCorrect === true || Number(item?.marksAwarded) > 0) return "correct";
  return "incorrect";
}

function ResultAndSolutionsPanel({ result, attemptHistory = [], onClose }) {
  const [filterMode, setFilterMode] = useState("all");

  if (!result) return null;

  const reviewItems = Array.isArray(result.review) ? result.review : [];
  const totalQ = reviewItems.length;
  const correctCount =
    result.correctCount ?? reviewItems.filter((r) => getQuestionOutcome(r) === "correct").length;
  const incorrectCount =
    result.incorrectCount ?? reviewItems.filter((r) => getQuestionOutcome(r) === "incorrect").length;
  const unansweredCount =
    result.unansweredCount ?? reviewItems.filter((r) => getQuestionOutcome(r) === "unanswered").length;

  const numericScore = Number(result.score) || 0;
  const numericMax = Number(result.maxScore) || 0;
  const accuracyPct =
    correctCount + incorrectCount > 0
      ? Math.round((correctCount / (correctCount + incorrectCount)) * 100)
      : 0;
  const scorePct = numericMax > 0 ? Math.round((numericScore / numericMax) * 100) : 0;

  const visibleItems = reviewItems.filter((item) => {
    const outcome = getQuestionOutcome(item);
    if (filterMode === "wrong") return outcome === "incorrect" || outcome === "unanswered";
    if (filterMode === "correct") return outcome === "correct";
    return true;
  });

  return (
    <div
      style={{
        marginTop: 16,
        marginBottom: 16,
        backgroundColor: "#f0fdf4",
        border: "2px solid #16a34a",
        borderRadius: 12,
        padding: 20,
        color: "#0f172a",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
          flexWrap: "wrap",
          paddingBottom: 14,
          borderBottom: "1px solid #86efac",
        }}
      >
        <div>
          <div
            style={{
              display: "inline-block",
              backgroundColor: "#16a34a",
              color: "#ffffff",
              fontSize: 11,
              fontWeight: 700,
              padding: "3px 10px",
              borderRadius: 999,
              marginBottom: 6,
            }}
          >
            ✓ TEST RESULT &amp; SOLUTIONS · ATTEMPT #{result.attemptNumber || 1}
            {result.autoSubmitted ? " · AUTO-SUBMITTED" : ""}
          </div>
          <h3 style={{ margin: 0, fontSize: 18, color: "#14532d" }}>{result.testTitle}</h3>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              backgroundColor: "#16a34a",
              color: "#ffffff",
              padding: "8px 14px",
              borderRadius: 8,
              textAlign: "right",
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 800 }}>
              {result.score} / {result.maxScore}
            </div>
            <div style={{ fontSize: 11, opacity: 0.95 }}>
              {scorePct}% Score · {accuracyPct}% Accuracy
            </div>
          </div>
          {onClose && (
            <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
              Hide
            </button>
          )}
        </div>
      </div>

      {/* Result Breakdown Summary */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
          gap: 10,
          marginTop: 14,
        }}
      >
        <div style={{ backgroundColor: "#ffffff", border: "1px solid #bbf7d0", borderRadius: 8, padding: 10 }}>
          <div style={{ fontSize: 11, color: "#475569" }}>Total Questions</div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{totalQ}</div>
        </div>
        <div style={{ backgroundColor: "#ffffff", border: "1px solid #bbf7d0", borderRadius: 8, padding: 10 }}>
          <div style={{ fontSize: 11, color: "#15803d" }}>Correct</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#15803d" }}>{correctCount}</div>
        </div>
        <div style={{ backgroundColor: "#ffffff", border: "1px solid #bbf7d0", borderRadius: 8, padding: 10 }}>
          <div style={{ fontSize: 11, color: "#b91c1c" }}>Incorrect</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#b91c1c" }}>{incorrectCount}</div>
        </div>
        <div style={{ backgroundColor: "#ffffff", border: "1px solid #bbf7d0", borderRadius: 8, padding: 10 }}>
          <div style={{ fontSize: 11, color: "#475569" }}>Unanswered</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#334155" }}>{unansweredCount}</div>
        </div>
      </div>

      {/* Filter Pills for Solutions */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginTop: 16,
        }}
      >
        <strong style={{ fontSize: 14, color: "#14532d" }}>
          Question-by-Question Solutions ({visibleItems.length})
        </strong>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className={filterMode === "all" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
            onClick={() => setFilterMode("all")}
          >
            All ({reviewItems.length})
          </button>
          <button
            type="button"
            className={filterMode === "wrong" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
            onClick={() => setFilterMode("wrong")}
          >
            Needs Review ({incorrectCount + unansweredCount})
          </button>
          <button
            type="button"
            className={filterMode === "correct" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
            onClick={() => setFilterMode("correct")}
          >
            Correct ({correctCount})
          </button>
        </div>
      </div>

      {/* Question Solution Cards */}
      <div className="stack" style={{ marginTop: 12 }}>
        {visibleItems.map((r, idx) => {
          const outcome = getQuestionOutcome(r);
          const badgeStyle =
            outcome === "correct"
              ? { backgroundColor: "#dcfce7", color: "#166534", border: "1px solid #86efac" }
              : outcome === "incorrect"
              ? { backgroundColor: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5" }
              : { backgroundColor: "#f1f5f9", color: "#334155", border: "1px solid #cbd5e1" };
          const outcomeLabel =
            outcome === "correct" ? "Correct" : outcome === "incorrect" ? "Incorrect" : "Unanswered";

          const yourFormatted = formatOptionValue(r.submittedAnswer, r.optionsJson);
          const correctFormatted = formatOptionValue(r.correctAnswer, r.optionsJson);

          return (
            <div
              key={r.questionId || idx}
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #cbd5e1",
                borderRadius: 10,
                padding: 14,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 15 }}>
                  Q{idx + 1}. {r.prompt}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      ...badgeStyle,
                      fontSize: 12,
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: 999,
                    }}
                  >
                    {outcomeLabel}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#0f172a" }}>
                    Marks: {Number(r.marksAwarded) > 0 ? `+${r.marksAwarded}` : r.marksAwarded ?? 0}
                  </span>
                </div>
              </div>

              <div
                style={{
                  marginTop: 10,
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 8,
                  fontSize: 13,
                }}
              >
                <div
                  style={{
                    padding: "8px 10px",
                    borderRadius: 6,
                    backgroundColor: outcome === "incorrect" ? "#fef2f2" : "#f8fafc",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <span style={{ color: "#64748b" }}>Your Answer: </span>
                  <strong>{yourFormatted}</strong>
                </div>
                <div
                  style={{
                    padding: "8px 10px",
                    borderRadius: 6,
                    backgroundColor: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                  }}
                >
                  <span style={{ color: "#15803d" }}>Correct Answer: </span>
                  <strong style={{ color: "#14532d" }}>{correctFormatted}</strong>
                </div>
              </div>

              <div
                style={{
                  marginTop: 10,
                  padding: "10px 12px",
                  borderRadius: 8,
                  backgroundColor: "#f8fafc",
                  borderLeft: "4px solid #0f766e",
                  fontSize: 13,
                  lineHeight: 1.5,
                }}
              >
                <strong style={{ color: "#0f766e" }}>Solution &amp; Explanation: </strong>
                <span>
                  {r.explanation && r.explanation.trim()
                    ? r.explanation
                    : "Detailed explanation was not provided for this question."}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {attemptHistory.length > 0 && (
        <div
          style={{
            marginTop: 14,
            paddingTop: 12,
            borderTop: "1px solid #bbf7d0",
            fontSize: 13,
            color: "#14532d",
          }}
        >
          <strong>Attempt History:</strong>{" "}
          {attemptHistory
            .map((a) => `Attempt #${a.attemptNumber}: ${a.score}/${a.maxScore}`)
            .join(" · ")}
        </div>
      )}
    </div>
  );
}

function ExamConsoleView({
  attempt,
  answersMap,
  setAnswersMap,
  markedReviewMap,
  setMarkedReviewMap,
  currentQIndex,
  setCurrentQIndex,
  secondsLeft,
  submitting,
  onSubmit,
}) {
  const questions = attempt?.review || [];
  const activeQ = questions[currentQIndex] || null;
  const answeredCount = questions.filter((q) => isAnswerProvided(answersMap[q.questionId])).length;

  async function toggleFullScreen() {
    try {
      if (!document.fullscreenElement && document.documentElement?.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen restrictions
    }
  }

  let parsedOpts = [];
  if (activeQ?.optionsJson) {
    try {
      parsedOpts = JSON.parse(activeQ.optionsJson) || [];
    } catch {
      parsedOpts = [];
    }
  }
  const currentVal = activeQ ? answersMap[activeQ.questionId] ?? "" : "";

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#f1f5f9",
        color: "#0f172a",
        display: "flex",
        flexDirection: "column",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          backgroundColor: "#0f172a",
          color: "#ffffff",
          padding: "12px 20px",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", color: "#5eead4" }}>
            CBT EXAMINATION HALL · ATTEMPT #{attempt.attemptNumber}
          </div>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{attempt.testTitle}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, color: "#cbd5e1" }}>
            Answered: <strong style={{ color: "#4ade80" }}>{answeredCount}</strong> / {questions.length}
          </span>
          <span
            style={{
              padding: "6px 12px",
              borderRadius: 6,
              fontWeight: 700,
              fontSize: 15,
              backgroundColor: secondsLeft <= 60 ? "#fee2e2" : "#064e3b",
              color: secondsLeft <= 60 ? "#b91c1c" : "#a7f3d0",
              border: `1px solid ${secondsLeft <= 60 ? "#fca5a5" : "#10b981"}`,
            }}
          >
            ⏱ {formatExamTimer(secondsLeft)}
          </span>
          <button
            type="button"
            onClick={toggleFullScreen}
            style={{
              padding: "7px 12px",
              borderRadius: 6,
              border: "1px solid #475569",
              backgroundColor: "#1e293b",
              color: "#ffffff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Full Screen
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onSubmit(false)}
            style={{
              padding: "8px 16px",
              borderRadius: 6,
              border: "none",
              backgroundColor: "#16a34a",
              color: "#ffffff",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {submitting ? "Submitting..." : "Submit Exam"}
          </button>
        </div>
      </header>

      <div
        style={{
          flex: 1,
          maxWidth: 1240,
          width: "100%",
          margin: "0 auto",
          padding: 20,
          display: "grid",
          gridTemplateColumns: "240px minmax(0, 1fr)",
          gap: 20,
          alignItems: "start",
        }}
      >
        <aside
          style={{
            backgroundColor: "#ffffff",
            border: "1px solid #cbd5e1",
            borderRadius: 10,
            padding: 14,
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>
            Questions ({questions.length})
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
            {questions.map((q, idx) => {
              const isCurrent = idx === currentQIndex;
              const isAnswered = isAnswerProvided(answersMap[q.questionId]);
              const isMarked = Boolean(markedReviewMap[q.questionId]);

              const bg = isAnswered ? "#16a34a" : isMarked ? "#f59e0b" : "#e2e8f0";
              const color = isAnswered || isMarked ? "#ffffff" : "#0f172a";
              const ring = isCurrent ? "0 0 0 2px #0f172a" : "none";

              return (
                <button
                  key={q.questionId}
                  type="button"
                  onClick={() => setCurrentQIndex(idx)}
                  style={{
                    height: 36,
                    borderRadius: 6,
                    border: "1px solid rgba(15,23,42,0.15)",
                    backgroundColor: bg,
                    color,
                    boxShadow: ring,
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: 14, fontSize: 12, color: "#475569", display: "grid", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: "#16a34a", display: "inline-block" }} />
              <span>Answered</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: "#f59e0b", display: "inline-block" }} />
              <span>Marked for Review</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: "#e2e8f0", display: "inline-block" }} />
              <span>Unanswered</span>
            </div>
          </div>
        </aside>

        {activeQ ? (
          <section
            style={{
              backgroundColor: "#ffffff",
              border: "1px solid #cbd5e1",
              borderRadius: 10,
              padding: 24,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              minHeight: 420,
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingBottom: 12,
                  marginBottom: 16,
                  borderBottom: "1px solid #e2e8f0",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <span style={{ fontWeight: 700, fontSize: 15 }}>
                  Question {currentQIndex + 1} of {questions.length}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    padding: "4px 10px",
                    borderRadius: 999,
                    backgroundColor: "#f1f5f9",
                    color: "#334155",
                  }}
                >
                  {activeQ.questionType} · +{activeQ.positiveMarks} / -{activeQ.negativeMarks}
                </span>
              </div>

              <div style={{ fontSize: 17, lineHeight: 1.6, marginBottom: 20, fontWeight: 500 }}>
                {activeQ.prompt}
              </div>

              {activeQ.questionType === "SingleChoice" && (
                <div style={{ display: "grid", gap: 10 }}>
                  {parsedOpts.map((opt, oIdx) => {
                    const checked = String(currentVal) === String(oIdx);
                    return (
                      <label
                        key={oIdx}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          padding: "12px 14px",
                          borderRadius: 8,
                          border: `1.5px solid ${checked ? "#16a34a" : "#cbd5e1"}`,
                          backgroundColor: checked ? "#f0fdf4" : "#ffffff",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="radio"
                          name={`q-single-${activeQ.questionId}`}
                          checked={checked}
                          onChange={() =>
                            setAnswersMap((prev) => ({ ...prev, [activeQ.questionId]: String(oIdx) }))
                          }
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {activeQ.questionType === "MultipleChoice" && (() => {
                let sel = [];
                try {
                  sel = currentVal ? JSON.parse(currentVal) : [];
                } catch {
                  sel = [];
                }
                return (
                  <div style={{ display: "grid", gap: 10 }}>
                    {parsedOpts.map((opt, oIdx) => {
                      const sIdx = String(oIdx);
                      const checked = Array.isArray(sel) && sel.includes(sIdx);
                      return (
                        <label
                          key={oIdx}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                            padding: "12px 14px",
                            borderRadius: 8,
                            border: `1.5px solid ${checked ? "#16a34a" : "#cbd5e1"}`,
                            backgroundColor: checked ? "#f0fdf4" : "#ffffff",
                            cursor: "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...(Array.isArray(sel) ? sel : []), sIdx]
                                : (Array.isArray(sel) ? sel : []).filter((x) => x !== sIdx);
                              setAnswersMap((prev) => ({
                                ...prev,
                                [activeQ.questionId]: JSON.stringify(next),
                              }));
                            }}
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                );
              })()}

              {(activeQ.questionType === "Numerical" || activeQ.questionType === "Subjective") && (
                <input
                  type={activeQ.questionType === "Numerical" ? "number" : "text"}
                  step="any"
                  value={currentVal}
                  onChange={(e) =>
                    setAnswersMap((prev) => ({ ...prev, [activeQ.questionId]: e.target.value }))
                  }
                  placeholder={
                    activeQ.questionType === "Numerical"
                      ? "Enter numerical answer"
                      : "Type your answer"
                  }
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: 8,
                    border: "1.5px solid #cbd5e1",
                    fontSize: 15,
                  }}
                />
              )}
            </div>

            <div
              style={{
                marginTop: 24,
                paddingTop: 14,
                borderTop: "1px solid #e2e8f0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  disabled={currentQIndex === 0}
                  onClick={() => setCurrentQIndex((i) => Math.max(0, i - 1))}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    cursor: currentQIndex === 0 ? "not-allowed" : "pointer",
                  }}
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  disabled={currentQIndex >= questions.length - 1}
                  onClick={() => setCurrentQIndex((i) => Math.min(questions.length - 1, i + 1))}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 6,
                    border: "1px solid #0f766e",
                    backgroundColor: "#0f766e",
                    color: "#ffffff",
                    fontWeight: 600,
                    cursor: currentQIndex >= questions.length - 1 ? "not-allowed" : "pointer",
                  }}
                >
                  Next →
                </button>
              </div>

              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  onClick={() =>
                    setMarkedReviewMap((prev) => ({
                      ...prev,
                      [activeQ.questionId]: !prev[activeQ.questionId],
                    }))
                  }
                  style={{
                    padding: "8px 12px",
                    borderRadius: 6,
                    border: "1px solid #d97706",
                    backgroundColor: "#fffbeb",
                    color: "#92400e",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {markedReviewMap[activeQ.questionId] ? "Unmark Review" : "Mark for Review"}
                </button>
                <button
                  type="button"
                  onClick={() => setAnswersMap((prev) => ({ ...prev, [activeQ.questionId]: "" }))}
                  style={{
                    padding: "8px 12px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#f8fafc",
                    color: "#334155",
                    cursor: "pointer",
                  }}
                >
                  Clear Response
                </button>
              </div>
            </div>
          </section>
        ) : (
          <div style={{ backgroundColor: "#ffffff", borderRadius: 10, padding: 24, border: "1px solid #cbd5e1" }}>
            No questions in this test yet. Click <strong>Submit Exam</strong> to finish.
          </div>
        )}
      </div>
    </div>
  );
}

export default function TestSeriesWorkspace({
  apiBase,
  token,
  role,
  teachers = [],
  onNotify,
  onError,
}) {
  const [seriesList, setSeriesList] = useState([]);
  const [selectedSeriesId, setSelectedSeriesId] = useState("");
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);

  const [testSearch, setTestSearch] = useState("");
  const [expandedFolders, setExpandedFolders] = useState({});
  const [expandedSubfolders, setExpandedSubfolders] = useState({});

  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPrice, setNewPrice] = useState("0");
  const [selectedTeacherIds, setSelectedTeacherIds] = useState([]);

  const [folderTitle, setFolderTitle] = useState("");
  const [selectedFolderId, setSelectedFolderId] = useState("");
  const [subfolderTitle, setSubfolderTitle] = useState("");
  const [selectedSubfolderId, setSelectedSubfolderId] = useState("");

  const [testTitle, setTestTitle] = useState("");
  const [testDesc, setTestDesc] = useState("");
  const [testDuration, setTestDuration] = useState("60");
  const [testPosMarks, setTestPosMarks] = useState("4");
  const [testNegMarks, setTestNegMarks] = useState("1");
  const [selectedTestId, setSelectedTestId] = useState("");

  const [qType, setQType] = useState("SingleChoice");
  const [qPrompt, setQPrompt] = useState("");
  const [qOptions, setQOptions] = useState(["", "", "", ""]);
  const [qCorrectSingle, setQCorrectSingle] = useState("0");
  const [qCorrectMulti, setQCorrectMulti] = useState([]);
  const [qCorrectText, setQCorrectText] = useState("");
  const [qCustomPos, setQCustomPos] = useState("");
  const [qCustomNeg, setQCustomNeg] = useState("");
  const [qExplanation, setQExplanation] = useState("");

  const [pendingTestMeta, setPendingTestMeta] = useState(null);
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [answersMap, setAnswersMap] = useState({});
  const [markedReviewMap, setMarkedReviewMap] = useState({});
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [latestResult, setLatestResult] = useState(null);
  const [attemptHistory, setAttemptHistory] = useState([]);
  const [studentSeriesAttempts, setStudentSeriesAttempts] = useState([]);
  const [loadingStudentAttempts, setLoadingStudentAttempts] = useState(false);
  const [marksSearch, setMarksSearch] = useState("");
  const [marksFilter, setMarksFilter] = useState("best");
  const [marksSort, setMarksSort] = useState("recent");
  const [studentTab, setStudentTab] = useState("hierarchy");

  const examWindowRef = useRef(null);
  const submitHandlerRef = useRef(null);

  const isStaff = role === "Teacher" || role === "Admin";
  const isStudent = role === "Student";

  function headers(extra = {}) {
    return {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...extra,
    };
  }

  async function parseBody(res) {
    const txt = await res.text();
    if (!txt) return null;
    try {
      return JSON.parse(txt);
    } catch {
      return { message: txt };
    }
  }

  async function requestFullScreenOnWindow(targetWin) {
    try {
      const docEl = targetWin?.document?.documentElement;
      if (docEl && !targetWin.document.fullscreenElement && docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      }
    } catch {
      // ignore if browser blocks automatic fullscreen
    }
  }

  function closeExamWindow() {
    try {
      if (examWindowRef.current && !examWindowRef.current.closed) {
        examWindowRef.current.close();
      }
    } catch {
      // ignore
    }
    examWindowRef.current = null;
  }

  async function loadSeries() {
    try {
      const res = await fetch(`${apiBase}/api/test-series`, { headers: headers() });
      if (!res.ok) return;
      const list = (await parseBody(res)) || [];
      setSeriesList(Array.isArray(list) ? list : []);
      if (Array.isArray(list) && list.length > 0) {
        const nextId = list.some((s) => s.id === selectedSeriesId) ? selectedSeriesId : list[0].id;
        setSelectedSeriesId(nextId);
      } else {
        setSelectedSeriesId("");
        setDetail(null);
      }
    } catch {
      // ignore
    }
  }

  async function loadDetail(id) {
    if (!id) {
      setDetail(null);
      return;
    }
    try {
      const res = await fetch(`${apiBase}/api/test-series/${id}`, { headers: headers() });
      if (!res.ok) return;
      const data = await parseBody(res);
      setDetail(data);

      const folderMap = {};
      const subMap = {};
      for (const f of data?.folders || []) {
        folderMap[f.id] = true;
        for (const sf of f.subfolders || []) {
          subMap[sf.id] = true;
        }
      }
      setExpandedFolders((prev) => ({ ...folderMap, ...prev }));
      setExpandedSubfolders((prev) => ({ ...subMap, ...prev }));

      if (role === "Student" && data?.folders) {
        const testsInSeries = [];
        for (const f of data.folders) {
          for (const sf of f.subfolders || []) {
            for (const t of sf.tests || []) {
              testsInSeries.push({
                ...t,
                folderTitle: f.title,
                subfolderTitle: sf.title,
                path: `${f.title} › ${sf.title}`,
              });
            }
          }
        }
        if (testsInSeries.length > 0) {
          setLoadingStudentAttempts(true);
          Promise.all(
            testsInSeries.map(async (t) => {
              try {
                const r = await fetch(`${apiBase}/api/test-series/tests/${t.id}/attempts`, {
                  headers: headers(),
                });
                if (!r.ok) return [];
                const list = (await parseBody(r)) || [];
                return (Array.isArray(list) ? list : []).map((a) => ({
                  ...a,
                  testItemId: a.testItemId || t.id,
                  testTitle: a.testTitle || t.title,
                  path: t.path,
                  durationMinutes: t.durationMinutes,
                  positiveMarks: t.positiveMarks,
                  negativeMarks: t.negativeMarks,
                }));
              } catch {
                return [];
              }
            })
          )
            .then((nested) => {
              const flat = nested
                .flat()
                .filter((a) => a && (a.submittedAtUtc || a.score != null))
                .sort(
                  (a, b) =>
                    new Date(b.submittedAtUtc || b.startedAtUtc || 0).getTime() -
                    new Date(a.submittedAtUtc || a.startedAtUtc || 0).getTime()
                );
              setStudentSeriesAttempts(flat);
            })
            .finally(() => setLoadingStudentAttempts(false));
        } else {
          setStudentSeriesAttempts([]);
        }
      } else {
        setStudentSeriesAttempts([]);
      }

      const firstFolder = data?.folders?.[0];
      if (firstFolder) {
        const validFolder = data.folders.find((f) => f.id === selectedFolderId) || firstFolder;
        setSelectedFolderId(validFolder.id);
        const firstSub = validFolder?.subfolders?.[0];
        if (firstSub) {
          const validSub = validFolder.subfolders.find((sf) => sf.id === selectedSubfolderId) || firstSub;
          setSelectedSubfolderId(validSub.id);
          const firstTest = validSub?.tests?.[0];
          if (firstTest) {
            setSelectedTestId((prev) =>
              validSub.tests.some((t) => t.id === prev) ? prev : firstTest.id
            );
          }
        }
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadSeries();
  }, [token, role]);

  useEffect(() => {
    loadDetail(selectedSeriesId);
  }, [selectedSeriesId, token, role]);

  useEffect(() => {
    if (!activeAttempt || activeAttempt.submittedAtUtc) return;
    const targetMs = new Date(activeAttempt.expiresAtUtc).getTime();
    const tick = () => {
      const rem = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0) {
        submitHandlerRef.current?.(true);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeAttempt?.attemptId, activeAttempt?.expiresAtUtc, activeAttempt?.submittedAtUtc]);

  const allTestsWithPath = useMemo(() => {
    if (!detail?.folders) return [];
    const rows = [];
    for (const f of detail.folders) {
      for (const sf of f.subfolders || []) {
        for (const t of sf.tests || []) {
          const maxMarks = (t.questions || []).reduce(
            (sum, q) => sum + Number(q.positiveMarks ?? t.positiveMarks ?? 0),
            0
          );
          rows.push({
            ...t,
            folderId: f.id,
            folderTitle: f.title,
            subfolderId: sf.id,
            subfolderTitle: sf.title,
            path: `${f.title} › ${sf.title} › ${t.title}`,
            computedMaxMarks: maxMarks,
          });
        }
      }
    }
    return rows;
  }, [detail]);

  const filteredTests = useMemo(() => {
    const q = testSearch.trim().toLowerCase();
    if (!q) return allTestsWithPath;
    return allTestsWithPath.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.subfolderTitle.toLowerCase().includes(q) ||
        t.folderTitle.toLowerCase().includes(q) ||
        (t.description || "").toLowerCase().includes(q)
    );
  }, [allTestsWithPath, testSearch]);

  const activePlannerTest = useMemo(() => {
    if (!allTestsWithPath.length) return null;
    return allTestsWithPath.find((t) => t.id === selectedTestId) || allTestsWithPath[0];
  }, [allTestsWithPath, selectedTestId]);

  function setAllNodesExpanded(expand) {
    const fMap = {};
    const sMap = {};
    for (const f of detail?.folders || []) {
      fMap[f.id] = expand;
      for (const sf of f.subfolders || []) {
        sMap[sf.id] = expand;
      }
    }
    setExpandedFolders(fMap);
    setExpandedSubfolders(sMap);
  }

  function jumpToTest(row) {
    setSelectedFolderId(row.folderId);
    setSelectedSubfolderId(row.subfolderId);
    setSelectedTestId(row.id);
    setExpandedFolders((prev) => ({ ...prev, [row.folderId]: true }));
    setExpandedSubfolders((prev) => ({ ...prev, [row.subfolderId]: true }));
  }

  function applyMarkingPreset(pos, neg) {
    setTestPosMarks(String(pos));
    setTestNegMarks(String(neg));
  }

  async function handleViewTestResult(testItem) {
    if (!testItem?.id) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series/tests/${testItem.id}/attempts`, {
        headers: headers(),
      });
      const data = await parseBody(res);
      if (!res.ok) throw new Error(data?.message || "Unable to load test result.");
      const list = Array.isArray(data) ? data : [];
      if (list.length === 0) {
        onError?.("No submitted attempt found for this test yet.");
        return;
      }
      setAttemptHistory(list);
      const latest = list[0];
      setLatestResult({
        ...latest,
        testTitle: latest.testTitle || testItem.title,
        testItemId: latest.testItemId || testItem.id,
      });
      setStudentTab("results");
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateSeries(e) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series`, {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc.trim(),
          price: Math.max(0, Number(newPrice) || 0),
          isPublished: true,
          teacherIds: selectedTeacherIds,
        }),
      });
      const data = await parseBody(res);
      if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
      setNewTitle("");
      setNewDesc("");
      setNewPrice("0");
      setSelectedTeacherIds([]);
      await loadSeries();
      if (data?.id) setSelectedSeriesId(data.id);
      onNotify?.(`Created test series "${data.title}".`);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteSeries(series) {
    if (!series?.id) return;
    const confirmed = window.confirm(
      `Delete test series "${series.title}"? This will permanently remove all its folders, subfolders, tests, questions, and student attempts.`
    );
    if (!confirmed) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series/${series.id}`, {
        method: "DELETE",
        headers: headers(),
      });
      const data = await parseBody(res);
      if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
      if (selectedSeriesId === series.id) {
        setSelectedSeriesId("");
        setDetail(null);
      }
      await loadSeries();
      onNotify?.(`Deleted test series "${series.title}".`);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveTeachers(seriesId, teacherIds) {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series/${seriesId}/teachers`, {
        method: "PUT",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ teacherIds }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await loadSeries();
      await loadDetail(seriesId);
      onNotify?.("Updated assigned teachers for test series.");
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleUnlockSeries(series) {
    setLoading(true);
    try {
      if (Number(series.price || 0) <= 0) {
        const res = await fetch(`${apiBase}/api/test-series/${series.id}/unlock-free`, {
          method: "POST",
          headers: headers(),
        });
        const data = await parseBody(res);
        if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
        await loadSeries();
        await loadDetail(series.id);
        onNotify?.(`Unlocked "${series.title}".`);
        return;
      }

      if (typeof window.Razorpay !== "function") {
        throw new Error("Razorpay checkout SDK did not load.");
      }

      const orderRes = await fetch(`${apiBase}/api/test-series/${series.id}/payment-order`, {
        method: "POST",
        headers: headers(),
      });
      const orderData = await parseBody(orderRes);
      if (!orderRes.ok) throw new Error(orderData?.message || "Unable to create Razorpay order.");

      await new Promise((resolve, reject) => {
        let settled = false;
        const rzp = new window.Razorpay({
          key: orderData.keyId,
          amount: orderData.amountPaise,
          currency: orderData.currency || "INR",
          name: "Synthesis Homeo Academy",
          description: orderData.testSeriesTitle || series.title,
          order_id: orderData.orderId,
          prefill: {
            name: orderData.studentName || "",
            email: orderData.studentEmail || "",
            contact: orderData.studentPhone || "",
          },
          theme: { color: "#0f766e" },
          handler: async (resp) => {
            try {
              const verifyRes = await fetch(`${apiBase}/api/test-series/${series.id}/verify-payment`, {
                method: "POST",
                headers: headers({ "Content-Type": "application/json" }),
                body: JSON.stringify({
                  razorpayOrderId: resp.razorpay_order_id,
                  razorpayPaymentId: resp.razorpay_payment_id,
                  razorpaySignature: resp.razorpay_signature,
                }),
              });
              const vData = await parseBody(verifyRes);
              if (!verifyRes.ok) throw new Error(vData?.message || "Payment verification failed.");
              await loadSeries();
              await loadDetail(series.id);
              onNotify?.(`Payment verified! "${series.title}" is now unlocked.`);
              settled = true;
              resolve();
            } catch (e) {
              settled = true;
              reject(e);
            }
          },
          modal: {
            ondismiss: () => {
              if (!settled) {
                settled = true;
                reject(new Error("Payment cancelled."));
              }
            },
          },
        });
        rzp.on("payment.failed", (ev) => {
          if (!settled) {
            settled = true;
            reject(new Error(ev?.error?.description || "Payment failed."));
          }
        });
        rzp.open();
      });
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateFolder(e) {
    e.preventDefault();
    if (!detail?.id || !folderTitle.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series/${detail.id}/folders`, {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ title: folderTitle.trim(), sortOrder: (detail.folders?.length || 0) + 1 }),
      });
      const data = await parseBody(res);
      if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
      setFolderTitle("");
      if (data?.id) {
        setSelectedFolderId(data.id);
        setExpandedFolders((prev) => ({ ...prev, [data.id]: true }));
      }
      await loadDetail(detail.id);
      onNotify?.(`Created folder "${data.title}".`);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateSubfolder(e) {
    e.preventDefault();
    const targetFolder = selectedFolderId || detail?.folders?.[0]?.id;
    if (!targetFolder || !subfolderTitle.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series/folders/${targetFolder}/subfolders`, {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ title: subfolderTitle.trim(), sortOrder: 1 }),
      });
      const data = await parseBody(res);
      if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
      setSubfolderTitle("");
      setExpandedFolders((prev) => ({ ...prev, [targetFolder]: true }));
      if (data?.id) {
        setSelectedSubfolderId(data.id);
        setExpandedSubfolders((prev) => ({ ...prev, [data.id]: true }));
      }
      await loadDetail(detail.id);
      onNotify?.(`Created subfolder "${data.title}".`);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateTest(e) {
    e.preventDefault();
    const targetSub = selectedSubfolderId || detail?.folders?.[0]?.subfolders?.[0]?.id;
    if (!targetSub || !testTitle.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series/subfolders/${targetSub}/tests`, {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          title: testTitle.trim(),
          description: testDesc.trim(),
          durationMinutes: Math.max(1, Number(testDuration) || 60),
          positiveMarks: Math.max(0, Number(testPosMarks) || 4),
          negativeMarks: Math.max(0, Number(testNegMarks) || 0),
          sortOrder: 1,
          isPublished: true,
        }),
      });
      const data = await parseBody(res);
      if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
      setTestTitle("");
      setTestDesc("");
      setExpandedSubfolders((prev) => ({ ...prev, [targetSub]: true }));
      if (data?.id) setSelectedTestId(data.id);
      await loadDetail(detail.id);
      onNotify?.(`Scheduled test "${data.title}".`);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddQuestion(e) {
    e.preventDefault();
    const targetTest = activePlannerTest?.id || selectedTestId;
    if (!targetTest || !qPrompt.trim()) return;
    const isChoice = qType === "SingleChoice" || qType === "MultipleChoice";
    const optsJson = isChoice ? JSON.stringify(qOptions.map((o, idx) => o.trim() || `Option ${idx + 1}`)) : null;
    const correctVal =
      qType === "SingleChoice"
        ? qCorrectSingle
        : qType === "MultipleChoice"
        ? JSON.stringify(qCorrectMulti)
        : qCorrectText.trim();

    const parsedPos = qCustomPos === "" ? null : Math.max(0, Number(qCustomPos));
    const parsedNeg = qCustomNeg === "" ? null : Math.max(0, Number(qCustomNeg));

    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series/tests/${targetTest}/questions`, {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          questionType: qType,
          prompt: qPrompt.trim(),
          optionsJson: optsJson,
          correctAnswer: correctVal,
          explanation: qExplanation.trim() || null,
          customMarks: Number.isFinite(parsedPos) ? parsedPos : null,
          customNegativeMarks: Number.isFinite(parsedNeg) ? parsedNeg : null,
          sortOrder: (activePlannerTest?.questions?.length || 0) + 1,
        }),
      });
      const data = await parseBody(res);
      if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
      setQPrompt("");
      setQOptions(["", "", "", ""]);
      setQCorrectSingle("0");
      setQCorrectMulti([]);
      setQCorrectText("");
      setQCustomPos("");
      setQCustomNeg("");
      setQExplanation("");
      await loadDetail(detail.id);
      onNotify?.("Question added to test bank.");
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteQuestion(questionId) {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series/questions/${questionId}`, {
        method: "DELETE",
        headers: headers(),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await loadDetail(detail.id);
      onNotify?.("Removed question.");
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  function openPreExamBriefing(testItem, pathLabel = "") {
    setPendingTestMeta({
      ...testItem,
      pathLabel: pathLabel || testItem.title,
      seriesTitle: detail?.title || "Test Series",
    });
  }

  async function handleConfirmAndStartExam() {
    if (!pendingTestMeta?.id) return;
    const testId = pendingTestMeta.id;
    setLoading(true);

    let popupWin = null;
    try {
      popupWin = window.open(
        "",
        "SynthesisExamWindow",
        `width=${window.screen?.availWidth || 1280},height=${window.screen?.availHeight || 800},menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes`
      );
      if (popupWin && !popupWin.closed) {
        popupWin.document.open();
        popupWin.document.write(`
          <!doctype html>
          <html>
            <head><title>Loading Exam Console...</title></head>
            <body style="font-family:system-ui,sans-serif;padding:32px;background:#f8fafc;color:#0f172a;">
              <h3>Preparing Full-Screen Exam Console...</h3>
            </body>
          </html>
        `);
        popupWin.document.close();
        popupWin.focus();
      }
    } catch {
      popupWin = null;
    }

    try {
      const res = await fetch(`${apiBase}/api/test-series/tests/${testId}/attempts/start`, {
        method: "POST",
        headers: headers(),
      });
      const data = await parseBody(res);
      if (!res.ok) {
        if (popupWin && !popupWin.closed) popupWin.close();
        throw new Error(data?.message || "Unable to start test.");
      }

      setPendingTestMeta(null);
      setLatestResult(null);
      setActiveAttempt(data);
      setCurrentQIndex(0);
      setMarkedReviewMap({});
      const initAnswers = {};
      for (const r of data.review || []) {
        initAnswers[r.questionId] = r.submittedAnswer || "";
      }
      setAnswersMap(initAnswers);

      if (popupWin && !popupWin.closed) {
        examWindowRef.current = popupWin;
        popupWin.document.open();
        popupWin.document.write(`
          <!doctype html>
          <html>
            <head>
              <meta charset="utf-8" />
              <title>${(data.testTitle || "Exam").replace(/</g, "&lt;")} — Exam Console</title>
            </head>
            <body style="margin:0;padding:0;background:#f1f5f9;">
              <div id="exam-root"></div>
            </body>
          </html>
        `);
        popupWin.document.close();
        await requestFullScreenOnWindow(popupWin);
      } else {
        await requestFullScreenOnWindow(window);
      }

      await loadAttemptsHistory(testId);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitAttempt(isAuto = false) {
    if (!activeAttempt) return;
    setLoading(true);
    try {
      const payload = {
        answers: Object.entries(answersMap).map(([questionId, submittedAnswer]) => ({
          questionId,
          submittedAnswer: typeof submittedAnswer === "string" ? submittedAnswer : JSON.stringify(submittedAnswer),
        })),
      };
      const res = await fetch(`${apiBase}/api/test-series/attempts/${activeAttempt.attemptId}/submit`, {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      });
      const data = await parseBody(res);
      if (!res.ok) throw new Error(data?.message || "Unable to submit attempt.");
      setActiveAttempt(null);
      setCurrentQIndex(0);
      setMarkedReviewMap({});
      closeExamWindow();
      setLatestResult(data);
      await loadAttemptsHistory(data.testItemId);
      await loadDetail(selectedSeriesId);
      onNotify?.(
        isAuto
          ? `Time expired — exam auto-submitted! Score: ${data.score}/${data.maxScore}`
          : `Exam submitted! Score: ${data.score}/${data.maxScore}`
      );
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  submitHandlerRef.current = handleSubmitAttempt;

  async function loadAttemptsHistory(testId) {
    if (!testId || role !== "Student") return;
    try {
      const res = await fetch(`${apiBase}/api/test-series/tests/${testId}/attempts`, { headers: headers() });
      if (res.ok) {
        const list = await parseBody(res);
        setAttemptHistory(Array.isArray(list) ? list : []);
      }
    } catch {
      // ignore
    }
  }

  const [popupContainer, setPopupContainer] = useState(null);
  useEffect(() => {
    if (!activeAttempt || activeAttempt.submittedAtUtc) {
      setPopupContainer(null);
      return;
    }
    const win = examWindowRef.current;
    if (win && !win.closed) {
      const mountNode = win.document.getElementById("exam-root");
      if (mountNode) {
        setPopupContainer(mountNode);
        return;
      }
    }
    setPopupContainer(null);
  }, [activeAttempt, currentQIndex, answersMap, markedReviewMap, secondsLeft, loading]);

  return (
    <div className="stack">
      <div className="section-head">
        <div>
          <h2 className="section-title" style={{ margin: 0 }}>
            {isStudent ? "Test Series & Exam Hall" : "Test Series & Exam Planner"}
          </h2>
          <p className="muted-sm">
            {role === "Admin"
              ? "Configure test series packages, pricing, teacher assignments, and exam structure."
              : role === "Teacher"
              ? "Plan folders, subfolders, timed tests, marking schemes, and question banks."
              : "Browse Series → Folder → Subfolder → Test, take exams in full screen, and review results & solutions."}
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={loadSeries} disabled={loading}>
          Refresh
        </button>
      </div>

      {role === "Admin" && (
        <details className="collapsible-panel" open>
          <summary className="collapsible-summary">
            <span>Create New Test Series Package</span>
            <span className="batch-pill">ADMIN</span>
          </summary>
          <div className="collapsible-content">
            <form onSubmit={handleCreateSeries} className="form mini-card">
              <div className="two-col">
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Test series title (e.g. AIAPGET Full Mock Series)"
                />
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="Price in INR (0 = Free)"
                />
              </div>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Syllabus & test pattern overview"
              />
              {teachers.length > 0 && (
                <div>
                  <div className="muted-sm" style={{ marginBottom: 6 }}>Assign Faculty:</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                    {teachers.map((t) => {
                      const checked = selectedTeacherIds.includes(t.id);
                      return (
                        <label key={t.id} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedTeacherIds((prev) =>
                                e.target.checked ? [...prev, t.id] : prev.filter((x) => x !== t.id)
                              );
                            }}
                          />
                          <span>{t.fullName}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
              <button type="submit" disabled={loading} className="btn-primary btn-full">
                {loading ? "Creating..." : "Create Test Series"}
              </button>
            </form>
          </div>
        </details>
      )}

      <div className="course-grid">
        {seriesList.map((s) => (
          <div
            key={s.id}
            className={`course-card ${selectedSeriesId === s.id ? "course-card-active" : ""}`}
            onClick={() => setSelectedSeriesId(s.id)}
          >
            <div className="course-card-top">
              <strong>{s.title}</strong>
              <span className="price-tag">{Number(s.price) > 0 ? `₹${s.price}` : "FREE"}</span>
            </div>
            {s.description && <p className="muted-sm">{s.description}</p>}
            <div className="course-stats">
              <span>{s.folderCount} Folders</span>
              <span>·</span>
              <span>{s.testCount} Tests</span>
              {isStudent && (
                <>
                  <span>·</span>
                  <span>{s.isUnlocked ? "Unlocked" : "Locked"}</span>
                </>
              )}
            </div>
            {role === "Admin" && (
              <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  disabled={loading}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteSeries(s);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "5px 10px",
                    borderRadius: 6,
                    border: "1px solid #fecaca",
                    backgroundColor: "#fff1f2",
                    color: "#be123c",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  <span aria-hidden="true">🗑</span>
                  <span>Delete Series</span>
                </button>
              </div>
            )}
            {isStudent && !s.isUnlocked && (
              <button
                type="button"
                disabled={loading}
                className="btn-primary btn-sm"
                style={{ marginTop: 8 }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleUnlockSeries(s);
                }}
              >
                {Number(s.price) > 0 ? `Pay ₹${s.price} to Unlock` : "Unlock Free"}
              </button>
            )}
          </div>
        ))}
      </div>

      {detail && (
        <div className="workspace-shell">
          <div className="course-banner">
            <div>
              <div className="banner-kicker">
                TEST SERIES · {Number(detail.price) > 0 ? `₹${detail.price}` : "FREE"} · {allTestsWithPath.length} TESTS
              </div>
              <h3 className="banner-title">{detail.title}</h3>
              {detail.description && <p className="muted-sm" style={{ margin: "4px 0 0" }}>{detail.description}</p>}
              <div className="teachers-line">
                Faculty: {detail.assignedTeachers?.length ? detail.assignedTeachers.map((t) => t.fullName).join(", ") : "None assigned"}
              </div>
            </div>
            {role === "Admin" && (
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDeleteSeries(detail)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 14px",
                  borderRadius: 8,
                  border: "1px solid #fda4af",
                  backgroundColor: "#fff1f2",
                  color: "#be123c",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: loading ? "not-allowed" : "pointer",
                  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
                }}
              >
                <span aria-hidden="true">🗑</span>
                <span>Delete Test Series</span>
              </button>
            )}
            {isStudent && !detail.isUnlocked && (
              <button type="button" disabled={loading} className="btn-primary" onClick={() => handleUnlockSeries(detail)}>
                {Number(detail.price) > 0 ? `Unlock (₹${detail.price})` : "Unlock Free"}
              </button>
            )}
          </div>

          {role === "Admin" && teachers.length > 0 && (
            <details className="collapsible-panel" style={{ marginBottom: 12 }}>
              <summary className="collapsible-summary">
                <span>Manage Assigned Faculty</span>
                <span className="batch-pill">{(detail.assignedTeachers || []).length} Assigned</span>
              </summary>
              <div className="collapsible-content">
                <div className="mini-card">
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                    {teachers.map((t) => {
                      const currentIds = (detail.assignedTeachers || []).map((x) => x.teacherId);
                      const checked = currentIds.includes(t.id);
                      return (
                        <label key={t.id} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...currentIds, t.id]
                                : currentIds.filter((x) => x !== t.id);
                              handleSaveTeachers(detail.id, next);
                            }}
                          />
                          <span>{t.fullName}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </details>
          )}

          {isStaff && (
            <div className="stack" style={{ marginBottom: 16 }}>
              <div className="mini-card">
                <div className="section-head" style={{ marginBottom: 8 }}>
                  <strong>Quick Test Finder ({filteredTests.length}/{allTestsWithPath.length})</strong>
                  <div className="actions">
                    <button type="button" className="btn-secondary btn-sm" onClick={() => setAllNodesExpanded(true)}>
                      Expand All
                    </button>
                    <button type="button" className="btn-secondary btn-sm" onClick={() => setAllNodesExpanded(false)}>
                      Collapse All
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={testSearch}
                  onChange={(e) => setTestSearch(e.target.value)}
                  placeholder="Search test by name, folder, subfolder, or syllabus..."
                />
                {testSearch.trim() && (
                  <div className="stack" style={{ marginTop: 10 }}>
                    {filteredTests.length === 0 ? (
                      <div className="muted-sm">No matching tests found.</div>
                    ) : (
                      filteredTests.map((row) => (
                        <div key={row.id} className="resource-row">
                          <div>
                            <div className="resource-title">{row.title}</div>
                            <div className="resource-sub">
                              {row.path} · {row.durationMinutes}m · +{row.positiveMarks}/-{row.negativeMarks} · {row.questions?.length || 0} Qs
                            </div>
                          </div>
                          <button type="button" className="btn-secondary btn-sm" onClick={() => jumpToTest(row)}>
                            Select Test
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              <details className="collapsible-panel" open>
                <summary className="collapsible-summary">
                  <span>1. Plan Folders &amp; Subfolders (2-Level Hierarchy)</span>
                  <span className="batch-pill">{(detail.folders || []).length} Folders</span>
                </summary>
                <div className="collapsible-content">
                  <div className="stack">
                    <form onSubmit={handleCreateFolder} className="inline-row">
                      <input
                        type="text"
                        required
                        value={folderTitle}
                        onChange={(e) => setFolderTitle(e.target.value)}
                        placeholder="Folder title (e.g. Organon & Philosophy)"
                      />
                      <button type="submit" disabled={loading} className="btn-primary">+ Folder</button>
                    </form>

                    {(detail.folders || []).length > 0 && (
                      <form onSubmit={handleCreateSubfolder} className="inline-row">
                        <select
                          className="batch-select"
                          value={selectedFolderId || detail.folders[0].id}
                          onChange={(e) => setSelectedFolderId(e.target.value)}
                        >
                          {detail.folders.map((f) => (
                            <option key={f.id} value={f.id}>Folder: {f.title}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          value={subfolderTitle}
                          onChange={(e) => setSubfolderTitle(e.target.value)}
                          placeholder="Subfolder title (e.g. Minor / Major / Topic Tests)"
                        />
                        <button type="submit" disabled={loading} className="btn-primary">+ Subfolder</button>
                      </form>
                    )}
                  </div>
                </div>
              </details>

              {(() => {
                const activeFolder =
                  (detail.folders || []).find((f) => f.id === selectedFolderId) || detail.folders?.[0];
                const subfolders = activeFolder?.subfolders || [];
                if (subfolders.length === 0) return null;
                const activeSubId = subfolders.some((sf) => sf.id === selectedSubfolderId)
                  ? selectedSubfolderId
                  : subfolders[0].id;
                return (
                  <details className="collapsible-panel" open>
                    <summary className="collapsible-summary">
                      <span>2. Schedule Test, Duration &amp; Marking Scheme</span>
                      <span className="batch-pill">
                        {testDuration || 60}m · +{testPosMarks || 0}/-{testNegMarks || 0}
                      </span>
                    </summary>
                    <div className="collapsible-content">
                      <form onSubmit={handleCreateTest} className="form mini-card">
                        <div className="two-col">
                          <select
                            className="batch-select"
                            value={activeSubId}
                            onChange={(e) => setSelectedSubfolderId(e.target.value)}
                          >
                            {subfolders.map((sf) => (
                              <option key={sf.id} value={sf.id}>
                                {activeFolder.title} › {sf.title}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            required
                            value={testTitle}
                            onChange={(e) => setTestTitle(e.target.value)}
                            placeholder="Test name (e.g. Grand Test #01)"
                          />
                        </div>

                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                          <span className="muted-sm">Marking Presets:</span>
                          <button type="button" className="btn-secondary btn-sm" onClick={() => applyMarkingPreset(4, 1)}>
                            +4 / -1
                          </button>
                          <button type="button" className="btn-secondary btn-sm" onClick={() => applyMarkingPreset(4, 0)}>
                            +4 / 0
                          </button>
                          <button type="button" className="btn-secondary btn-sm" onClick={() => applyMarkingPreset(2, 0.5)}>
                            +2 / -0.5
                          </button>
                        </div>

                        <div className="two-col">
                          <label className="form">
                            <span className="muted-sm">Duration (Minutes)</span>
                            <input
                              type="number"
                              min="1"
                              value={testDuration}
                              onChange={(e) => setTestDuration(e.target.value)}
                            />
                          </label>
                          <label className="form">
                            <span className="muted-sm">Correct Marks (+)</span>
                            <input
                              type="number"
                              step="0.25"
                              min="0"
                              value={testPosMarks}
                              onChange={(e) => setTestPosMarks(e.target.value)}
                            />
                          </label>
                          <label className="form">
                            <span className="muted-sm">Negative Marks (-)</span>
                            <input
                              type="number"
                              step="0.25"
                              min="0"
                              value={testNegMarks}
                              onChange={(e) => setTestNegMarks(e.target.value)}
                            />
                          </label>
                        </div>

                        <input
                          type="text"
                          value={testDesc}
                          onChange={(e) => setTestDesc(e.target.value)}
                          placeholder="Instructions or covered chapters"
                        />
                        <button type="submit" disabled={loading} className="btn-primary btn-full">
                          Create Test in Subfolder
                        </button>
                      </form>
                    </div>
                  </details>
                );
              })()}

              {allTestsWithPath.length > 0 && activePlannerTest && (
                <details className="collapsible-panel" open>
                  <summary className="collapsible-summary">
                    <span>3. Question Bank &amp; Composer</span>
                    <span className="batch-pill">
                      {(activePlannerTest.questions || []).length} Qs · Max {activePlannerTest.computedMaxMarks} Marks
                    </span>
                  </summary>
                  <div className="collapsible-content">
                    <form onSubmit={handleAddQuestion} className="form mini-card">
                      <div className="two-col">
                        <label className="form">
                          <span className="muted-sm">Target Test</span>
                          <select
                            className="batch-select"
                            value={activePlannerTest.id}
                            onChange={(e) => setSelectedTestId(e.target.value)}
                          >
                            {allTestsWithPath.map((t) => (
                              <option key={t.id} value={t.id}>{t.path}</option>
                            ))}
                          </select>
                        </label>
                        <label className="form">
                          <span className="muted-sm">Question Format</span>
                          <select
                            className="batch-select"
                            value={qType}
                            onChange={(e) => setQType(e.target.value)}
                          >
                            <option value="SingleChoice">Single Choice (MCQ)</option>
                            <option value="MultipleChoice">Multiple Choice (MSQ)</option>
                            <option value="Numerical">Numerical Value</option>
                            <option value="Subjective">Subjective / Descriptive</option>
                          </select>
                        </label>
                      </div>

                      <input
                        type="text"
                        required
                        value={qPrompt}
                        onChange={(e) => setQPrompt(e.target.value)}
                        placeholder="Enter question statement"
                      />

                      {(qType === "SingleChoice" || qType === "MultipleChoice") && (
                        <div className="two-col">
                          {[0, 1, 2, 3].map((idx) => (
                            <input
                              key={idx}
                              type="text"
                              required
                              value={qOptions[idx]}
                              onChange={(e) => {
                                const copy = [...qOptions];
                                copy[idx] = e.target.value;
                                setQOptions(copy);
                              }}
                              placeholder={`Option ${idx + 1}`}
                            />
                          ))}
                        </div>
                      )}

                      {qType === "SingleChoice" && (
                        <select
                          className="batch-select"
                          value={qCorrectSingle}
                          onChange={(e) => setQCorrectSingle(e.target.value)}
                        >
                          <option value="0">Key: Option 1</option>
                          <option value="1">Key: Option 2</option>
                          <option value="2">Key: Option 3</option>
                          <option value="3">Key: Option 4</option>
                        </select>
                      )}

                      {qType === "MultipleChoice" && (
                        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                          {[0, 1, 2, 3].map((idx) => {
                            const strIdx = String(idx);
                            const active = qCorrectMulti.includes(strIdx);
                            return (
                              <label key={idx} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <input
                                  type="checkbox"
                                  checked={active}
                                  onChange={(e) => {
                                    setQCorrectMulti((prev) =>
                                      e.target.checked ? [...prev, strIdx] : prev.filter((x) => x !== strIdx)
                                    );
                                  }}
                                />
                                <span>Key: Option {idx + 1}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {(qType === "Numerical" || qType === "Subjective") && (
                        <input
                          type="text"
                          required
                          value={qCorrectText}
                          onChange={(e) => setQCorrectText(e.target.value)}
                          placeholder={qType === "Numerical" ? "Exact numerical answer" : "Model answer key"}
                        />
                      )}

                      <div className="two-col">
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          value={qCustomPos}
                          onChange={(e) => setQCustomPos(e.target.value)}
                          placeholder={`Override +Marks (default ${activePlannerTest.positiveMarks})`}
                        />
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          value={qCustomNeg}
                          onChange={(e) => setQCustomNeg(e.target.value)}
                          placeholder={`Override -Marks (default ${activePlannerTest.negativeMarks})`}
                        />
                      </div>

                      <input
                        type="text"
                        value={qExplanation}
                        onChange={(e) => setQExplanation(e.target.value)}
                        placeholder="Detailed solution & reasoning (shown to students on scorecard)"
                      />

                      <button type="submit" disabled={loading} className="btn-primary btn-full">
                        + Save Question to {activePlannerTest.title}
                      </button>
                    </form>

                    {(activePlannerTest.questions || []).length > 0 && (
                      <div className="stack" style={{ marginTop: 12 }}>
                        <div className="muted-sm" style={{ fontWeight: 600 }}>
                          Questions in {activePlannerTest.title} ({activePlannerTest.questions.length})
                        </div>
                        {activePlannerTest.questions.map((q, idx) => (
                          <div key={q.id} className="resource-row">
                            <div>
                              <div className="resource-title">
                                Q{idx + 1}. {q.prompt}
                              </div>
                              <div className="resource-sub">
                                {q.questionType} · +{q.positiveMarks}/-{q.negativeMarks}
                                {q.explanation ? ` · Has explanation` : ""}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={loading}
                              className="btn-danger btn-sm"
                              onClick={() => handleDeleteQuestion(q.id)}
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </details>
              )}
            </div>
          )}

          {activeAttempt && !activeAttempt.submittedAtUtc && popupContainer &&
            createPortal(
              <ExamConsoleView
                attempt={activeAttempt}
                answersMap={answersMap}
                setAnswersMap={setAnswersMap}
                markedReviewMap={markedReviewMap}
                setMarkedReviewMap={setMarkedReviewMap}
                currentQIndex={currentQIndex}
                setCurrentQIndex={setCurrentQIndex}
                secondsLeft={secondsLeft}
                submitting={loading}
                onSubmit={handleSubmitAttempt}
              />,
              popupContainer
            )}

          {activeAttempt && !activeAttempt.submittedAtUtc && !popupContainer && (
            <div style={{ position: "fixed", inset: 0, zIndex: 9999, overflowY: "auto" }}>
              <ExamConsoleView
                attempt={activeAttempt}
                answersMap={answersMap}
                setAnswersMap={setAnswersMap}
                markedReviewMap={markedReviewMap}
                setMarkedReviewMap={setMarkedReviewMap}
                currentQIndex={currentQIndex}
                setCurrentQIndex={setCurrentQIndex}
                secondsLeft={secondsLeft}
                submitting={loading}
                onSubmit={handleSubmitAttempt}
              />
            </div>
          )}

          {isStudent && (
            <div style={{ display: "flex", gap: 8, marginBottom: 14, borderBottom: "1px solid #e2e8f0", paddingBottom: 10 }}>
              <button
                type="button"
                className={studentTab === "hierarchy" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
                onClick={() => setStudentTab("hierarchy")}
              >
                Test Hierarchy
              </button>
              <button
                type="button"
                className={studentTab === "results" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
                onClick={() => setStudentTab("results")}
              >
                Results ({studentSeriesAttempts.length})
              </button>
            </div>
          )}

          {isStudent && studentTab === "results" && (
            <div style={{ display: "grid", gap: 14, marginBottom: 16 }}>
              <ResultAndSolutionsPanel
                result={latestResult}
                attemptHistory={attemptHistory}
                onClose={() => setLatestResult(null)}
              />

              <div className="mini-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                  <strong>All Test Results</strong>
                  <span className="batch-pill">
                    {new Set(studentSeriesAttempts.map((a) => a.testItemId)).size} Tests · {studentSeriesAttempts.length} Attempts
                  </span>
                </div>

                {loadingStudentAttempts ? (
                  <div className="muted-sm">Loading test results...</div>
                ) : studentSeriesAttempts.length === 0 ? (
                  <div className="muted-sm">You have not submitted any test in this series yet.</div>
                ) : (() => {
                  const uniqueTestsAttempted = new Set(studentSeriesAttempts.map((a) => a.testItemId)).size;
                  const totalScored = studentSeriesAttempts.reduce((acc, a) => acc + (Number(a.score) || 0), 0);
                  const totalMax = studentSeriesAttempts.reduce((acc, a) => acc + (Number(a.maxScore) || 0), 0);
                  const avgPct = totalMax > 0 ? Math.round((totalScored / totalMax) * 100) : 0;
                  const bestPct = studentSeriesAttempts.reduce((best, a) => {
                    const m = Number(a.maxScore) || 0;
                    const s = Number(a.score) || 0;
                    const p = m > 0 ? Math.round((s / m) * 100) : 0;
                    return Math.max(best, p);
                  }, 0);

                  const attemptsByTest = new Map();
                  for (const a of studentSeriesAttempts) {
                    const key = a.testItemId || a.testTitle;
                    if (!attemptsByTest.has(key)) attemptsByTest.set(key, []);
                    attemptsByTest.get(key).push(a);
                  }

                  let rows = [];
                  if (marksFilter === "best") {
                    for (const [key, list] of attemptsByTest.entries()) {
                      const bestItem = [...list].sort((x, y) => {
                        const px = (Number(x.maxScore) || 0) > 0 ? (Number(x.score) || 0) / Number(x.maxScore) : -1;
                        const py = (Number(y.maxScore) || 0) > 0 ? (Number(y.score) || 0) / Number(y.maxScore) : -1;
                        if (py !== px) return py - px;
                        return new Date(y.submittedAtUtc || 0) - new Date(x.submittedAtUtc || 0);
                      })[0];
                      rows.push({ ...bestItem, _groupKey: key, _totalAttempts: list.length });
                    }
                  } else {
                    rows = studentSeriesAttempts.map((a) => ({
                      ...a,
                      _groupKey: a.testItemId || a.testTitle,
                      _totalAttempts: (attemptsByTest.get(a.testItemId || a.testTitle) || []).length,
                    }));
                  }

                  const q = marksSearch.trim().toLowerCase();
                  if (q) {
                    rows = rows.filter(
                      (r) =>
                        (r.testTitle || "").toLowerCase().includes(q) ||
                        (r.path || "").toLowerCase().includes(q)
                    );
                  }

                  if (marksFilter === "low") {
                    rows = rows.filter((r) => {
                      const m = Number(r.maxScore) || 0;
                      const p = m > 0 ? ((Number(r.score) || 0) / m) * 100 : 0;
                      return p < 60;
                    });
                  }

                  rows.sort((a, b) => {
                    const ma = Number(a.maxScore) || 0;
                    const mb = Number(b.maxScore) || 0;
                    const pa = ma > 0 ? (Number(a.score) || 0) / ma : 0;
                    const pb = mb > 0 ? (Number(b.score) || 0) / mb : 0;
                    if (marksSort === "high") return pb - pa;
                    if (marksSort === "low") return pa - pb;
                    return new Date(b.submittedAtUtc || b.startedAtUtc || 0) - new Date(a.submittedAtUtc || a.startedAtUtc || 0);
                  });

                  return (
                    <div style={{ display: "grid", gap: 10 }}>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
                        <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 10px" }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Tests</div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: "#0f172a" }}>{uniqueTestsAttempted}</div>
                        </div>
                        <div style={{ backgroundColor: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 8, padding: "8px 10px" }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: "#15803d", textTransform: "uppercase" }}>Total Marks</div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: "#14532d" }}>{totalScored}/{totalMax}</div>
                        </div>
                        <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 10px" }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Avg %</div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: "#0f766e" }}>{avgPct}%</div>
                        </div>
                        <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 10px" }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Best %</div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: "#0f172a" }}>{bestPct}%</div>
                        </div>
                      </div>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
                        <input
                          type="text"
                          value={marksSearch}
                          onChange={(e) => setMarksSearch(e.target.value)}
                          placeholder="Filter test by name or folder..."
                          style={{ flex: "1 1 180px", minWidth: 150, padding: "6px 10px", fontSize: 13 }}
                        />
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                          <button
                            type="button"
                            className={marksFilter === "best" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
                            onClick={() => setMarksFilter("best")}
                          >
                            Best / Test
                          </button>
                          <button
                            type="button"
                            className={marksFilter === "all" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
                            onClick={() => setMarksFilter("all")}
                          >
                            All Attempts
                          </button>
                          <button
                            type="button"
                            className={marksFilter === "low" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
                            onClick={() => setMarksFilter("low")}
                          >
                            &lt; 60%
                          </button>
                          <select
                            className="batch-select"
                            value={marksSort}
                            onChange={(e) => setMarksSort(e.target.value)}
                            style={{ padding: "5px 8px", fontSize: 12 }}
                          >
                            <option value="recent">Sort: Recent</option>
                            <option value="high">Sort: Highest %</option>
                            <option value="low">Sort: Lowest %</option>
                          </select>
                        </div>
                      </div>

                      <div style={{ display: "grid", gap: 6, maxHeight: 380, overflowY: "auto", paddingRight: 2 }}>
                        {rows.map((r, idx) => {
                          const s = Number(r.score) || 0;
                          const m = Number(r.maxScore) || 0;
                          const pct = m > 0 ? Math.max(0, Math.min(100, Math.round((s / m) * 100))) : 0;
                          const isGood = pct >= 60;
                          const barColor = pct >= 75 ? "#16a34a" : pct >= 50 ? "#0f766e" : "#dc2626";

                          return (
                            <div
                              key={`${r.attemptId || r.testItemId}-${idx}`}
                              style={{
                                backgroundColor: "#ffffff",
                                border: "1px solid #e2e8f0",
                                borderRadius: 8,
                                padding: "8px 12px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 10,
                                flexWrap: "wrap",
                              }}
                            >
                              <div style={{ minWidth: 200, flex: "1 1 220px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                  <span style={{ fontWeight: 700, fontSize: 13.5, color: "#0f172a" }}>
                                    {r.testTitle}
                                  </span>
                                  <span style={{ fontSize: 11, color: "#64748b" }}>
                                    #{r.attemptNumber || 1}
                                    {marksFilter === "best" && r._totalAttempts > 1 ? ` of ${r._totalAttempts}` : ""}
                                  </span>
                                </div>
                                <div style={{ fontSize: 11, color: "#64748b", marginTop: 1 }}>
                                  {r.path ? `${r.path} · ` : ""}
                                  <span style={{ color: "#15803d" }}>✓{r.correctCount ?? 0}</span>{" "}
                                  <span style={{ color: "#b91c1c" }}>✕{r.incorrectCount ?? 0}</span>{" "}
                                  <span>○{r.unansweredCount ?? 0}</span>
                                </div>
                              </div>

                              <div style={{ width: 96 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700 }}>
                                  <span style={{ color: isGood ? "#14532d" : "#991b1b" }}>
                                    {s}/{m}
                                  </span>
                                  <span style={{ color: barColor }}>{pct}%</span>
                                </div>
                                <div
                                  style={{
                                    height: 5,
                                    borderRadius: 999,
                                    backgroundColor: "#e2e8f0",
                                    overflow: "hidden",
                                    marginTop: 3,
                                  }}
                                >
                                  <div
                                    style={{
                                      width: `${pct}%`,
                                      height: "100%",
                                      backgroundColor: barColor,
                                    }}
                                  />
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={loading}
                                className="btn-secondary btn-sm"
                                style={{ padding: "4px 9px", fontSize: 12 }}
                                onClick={() => {
                                  setAttemptHistory(
                                    studentSeriesAttempts.filter((x) => x.testItemId === r.testItemId)
                                  );
                                  setLatestResult(r);
                                }}
                              >
                                Solutions
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {isStudent && studentTab === "hierarchy" && !detail.isUnlocked ? (
            <div className="lock-banner">
              <strong>Locked:</strong> Unlock this test series above to browse folders, subfolders, and start timed tests.
            </div>
          ) : (!isStudent || studentTab === "hierarchy") ? (
            <div className="stack">
              <div className="section-head" style={{ marginBottom: 0 }}>
                <span className="muted-sm" style={{ fontWeight: 600 }}>
                  Syllabus &amp; Test Hierarchy ({detail.title})
                </span>
                <div className="actions">
                  <button type="button" className="btn-secondary btn-sm" onClick={() => setAllNodesExpanded(true)}>
                    Expand All
                  </button>
                  <button type="button" className="btn-secondary btn-sm" onClick={() => setAllNodesExpanded(false)}>
                    Collapse All
                  </button>
                </div>
              </div>

              {(detail.folders || []).length === 0 ? (
                <div className="mini-card">
                  <div className="muted-sm">No folders have been added to this test series yet.</div>
                </div>
              ) : (
                (detail.folders || []).map((folder, fIdx) => {
                  const folderOpen = expandedFolders[folder.id] ?? true;
                  const totalFolderTests = (folder.subfolders || []).reduce(
                    (acc, sf) => acc + (sf.tests?.length || 0),
                    0
                  );
                  return (
                    <details
                      key={folder.id}
                      className="collapsible-panel"
                      open={folderOpen}
                      onToggle={(e) =>
                        setExpandedFolders((prev) => ({ ...prev, [folder.id]: Boolean(e.currentTarget?.open) }))
                      }
                    >
                      <summary className="collapsible-summary">
                        <span>📁 {fIdx + 1}. {folder.title}</span>
                        <span className="batch-pill">
                          {(folder.subfolders || []).length} Subfolders · {totalFolderTests} Tests
                        </span>
                      </summary>
                      <div className="collapsible-content">
                        {(folder.subfolders || []).length === 0 ? (
                          <div className="muted-sm">No subfolders in this folder yet.</div>
                        ) : (
                          <div className="stack">
                            {(folder.subfolders || []).map((sub, sIdx) => {
                              const subOpen = expandedSubfolders[sub.id] ?? true;
                              const tests = sub.tests || [];
                              return (
                                <details
                                  key={sub.id}
                                  className="collapsible-panel"
                                  open={subOpen}
                                  onToggle={(e) =>
                                    setExpandedSubfolders((prev) => ({
                                      ...prev,
                                      [sub.id]: Boolean(e.currentTarget?.open),
                                    }))
                                  }
                                >
                                  <summary className="collapsible-summary">
                                    <span>📂 {fIdx + 1}.{sIdx + 1} {sub.title}</span>
                                    <span className="batch-pill">{tests.length} Tests</span>
                                  </summary>
                                  <div className="collapsible-content">
                                    {tests.length === 0 ? (
                                      <div className="muted-sm">No tests scheduled in this subfolder yet.</div>
                                    ) : (
                                      <div className="stack">
                                        {tests.map((t, tIdx) => {
                                          const isPopupOpenHere = isStudent && pendingTestMeta?.id === t.id;
                                          return (
                                            <div key={t.id} style={{ position: "relative" }}>
                                              <div className="resource-row">
                                                <div>
                                                  <div className="resource-title">
                                                    📝 {tIdx + 1}. {t.title}
                                                  </div>
                                                  {t.description && (
                                                    <div className="muted-sm" style={{ marginTop: 2 }}>
                                                      {t.description}
                                                    </div>
                                                  )}
                                                  <div className="resource-sub">
                                                    {t.durationMinutes} mins · +{t.positiveMarks} / -{t.negativeMarks} · {t.questionCount} Qs
                                                  </div>
                                                </div>
                                                <div className="actions">
                                                  {isStaff && (
                                                    <button
                                                      type="button"
                                                      className="btn-secondary btn-sm"
                                                      onClick={() =>
                                                        jumpToTest({
                                                          ...t,
                                                          folderId: folder.id,
                                                          subfolderId: sub.id,
                                                        })
                                                      }
                                                    >
                                                      Manage Qs
                                                    </button>
                                                  )}
                                                  {isStudent && (t.attemptCount > 0 || t.bestScore != null) && (
                                                    <button
                                                      type="button"
                                                      disabled={loading}
                                                      className="btn-secondary btn-sm"
                                                      onClick={() => handleViewTestResult(t)}
                                                    >
                                                      View Result
                                                    </button>
                                                  )}
                                                  {isStudent && (
                                                    <button
                                                      type="button"
                                                      disabled={loading}
                                                      className="btn-primary btn-sm"
                                                      onClick={() =>
                                                        openPreExamBriefing(t, `${folder.title} › ${sub.title} › ${t.title}`)
                                                      }
                                                    >
                                                      Start Test
                                                    </button>
                                                  )}
                                                </div>
                                              </div>

                                              {isPopupOpenHere && (
                                                <div
                                                  role="dialog"
                                                  aria-label={`Start ${t.title}`}
                                                  style={{
                                                    marginTop: 8,
                                                    backgroundColor: "#ffffff",
                                                    border: "1.5px solid #0f766e",
                                                    borderRadius: 10,
                                                    padding: 14,
                                                    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)",
                                                  }}
                                                >
                                                  <div style={{ fontSize: 11, fontWeight: 700, color: "#0f766e" }}>
                                                    READY TO BEGIN · NEW WINDOW &amp; FULL SCREEN
                                                  </div>
                                                  <div style={{ fontWeight: 700, fontSize: 15, marginTop: 2 }}>
                                                    {t.title}
                                                  </div>
                                                  <div className="muted-sm" style={{ marginTop: 4 }}>
                                                    {t.durationMinutes} mins · {t.questionCount} Questions · +{t.positiveMarks} / -{t.negativeMarks}
                                                  </div>
                                                  <div className="actions" style={{ marginTop: 10 }}>
                                                    <button
                                                      type="button"
                                                      disabled={loading}
                                                      className="btn-primary btn-sm"
                                                      onClick={handleConfirmAndStartExam}
                                                    >
                                                      {loading ? "Starting..." : "Start"}
                                                    </button>
                                                    <button
                                                      type="button"
                                                      disabled={loading}
                                                      className="btn-secondary btn-sm"
                                                      onClick={() => setPendingTestMeta(null)}
                                                    >
                                                      Close
                                                    </button>
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </details>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </details>
                  );
                })
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
