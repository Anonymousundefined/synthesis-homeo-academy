import { useEffect, useState } from "react";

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

  // Admin create form
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPrice, setNewPrice] = useState("0");
  const [selectedTeacherIds, setSelectedTeacherIds] = useState([]);

  // Teacher 2-level hierarchy forms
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

  // Question builder
  const [qType, setQType] = useState("SingleChoice");
  const [qPrompt, setQPrompt] = useState("");
  const [qOptions, setQOptions] = useState(["", "", "", ""]);
  const [qCorrectSingle, setQCorrectSingle] = useState("0");
  const [qCorrectMulti, setQCorrectMulti] = useState([]);
  const [qCorrectText, setQCorrectText] = useState("");
  const [qExplanation, setQExplanation] = useState("");

  // Student attempt runner & scorecard
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [answersMap, setAnswersMap] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [latestResult, setLatestResult] = useState(null);
  const [attemptHistory, setAttemptHistory] = useState([]);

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
      const firstFolder = data?.folders?.[0];
      if (firstFolder) {
        setSelectedFolderId((prev) =>
          data.folders.some((f) => f.id === prev) ? prev : firstFolder.id
        );
        const fObj = data.folders.find((f) => f.id === selectedFolderId) || firstFolder;
        const firstSub = fObj?.subfolders?.[0];
        if (firstSub) {
          setSelectedSubfolderId((prev) =>
            fObj.subfolders.some((sf) => sf.id === prev) ? prev : firstSub.id
          );
          const sfObj = fObj.subfolders.find((sf) => sf.id === selectedSubfolderId) || firstSub;
          const firstTest = sfObj?.tests?.[0];
          if (firstTest) {
            setSelectedTestId((prev) =>
              sfObj.tests.some((t) => t.id === prev) ? prev : firstTest.id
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
        handleSubmitAttempt(true);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeAttempt?.attemptId, activeAttempt?.expiresAtUtc, activeAttempt?.submittedAtUtc]);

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
      if (data?.id) setSelectedFolderId(data.id);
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
    if (!selectedFolderId || !subfolderTitle.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series/folders/${selectedFolderId}/subfolders`, {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ title: subfolderTitle.trim(), sortOrder: 1 }),
      });
      const data = await parseBody(res);
      if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
      setSubfolderTitle("");
      if (data?.id) setSelectedSubfolderId(data.id);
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
    if (!selectedSubfolderId || !testTitle.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series/subfolders/${selectedSubfolderId}/tests`, {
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
      if (data?.id) setSelectedTestId(data.id);
      await loadDetail(detail.id);
      onNotify?.(`Created test "${data.title}".`);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddQuestion(e) {
    e.preventDefault();
    if (!selectedTestId || !qPrompt.trim()) return;
    const isChoice = qType === "SingleChoice" || qType === "MultipleChoice";
    const optsJson = isChoice ? JSON.stringify(qOptions.map((o, idx) => o.trim() || `Option ${idx + 1}`)) : null;
    const correctVal =
      qType === "SingleChoice"
        ? qCorrectSingle
        : qType === "MultipleChoice"
        ? JSON.stringify(qCorrectMulti)
        : qCorrectText.trim();

    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/test-series/tests/${selectedTestId}/questions`, {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          questionType: qType,
          prompt: qPrompt.trim(),
          optionsJson: optsJson,
          correctAnswer: correctVal,
          explanation: qExplanation.trim() || null,
          sortOrder: 1,
        }),
      });
      const data = await parseBody(res);
      if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
      setQPrompt("");
      setQOptions(["", "", "", ""]);
      setQCorrectSingle("0");
      setQCorrectMulti([]);
      setQCorrectText("");
      setQExplanation("");
      await loadDetail(detail.id);
      onNotify?.("Added question to test.");
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleStartTest(testId) {
    setLoading(true);
    setLatestResult(null);
    try {
      const res = await fetch(`${apiBase}/api/test-series/tests/${testId}/attempts/start`, {
        method: "POST",
        headers: headers(),
      });
      const data = await parseBody(res);
      if (!res.ok) throw new Error(data?.message || "Unable to start test.");
      setActiveAttempt(data);
      const initAnswers = {};
      for (const r of data.review || []) {
        initAnswers[r.questionId] = r.submittedAnswer || "";
      }
      setAnswersMap(initAnswers);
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
      setLatestResult(data);
      await loadAttemptsHistory(data.testItemId);
      await loadDetail(selectedSeriesId);
      onNotify?.(
        isAuto
          ? `Time expired — test auto-submitted! Score: ${data.score}/${data.maxScore}`
          : `Test submitted! Score: ${data.score}/${data.maxScore}`
      );
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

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

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="stack">
      <div className="section-head">
        <div>
          <h2 className="section-title" style={{ margin: 0 }}>Test Series</h2>
          <p className="muted-sm">
            {role === "Admin"
              ? "Create standalone test series (free or paid), set pricing, and assign teachers."
              : role === "Teacher"
              ? "Build folders, subfolders, timed tests, marking schemes, and questions."
              : "Unlock test series and take timed tests with instant scorecards and explanations."}
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={loadSeries} disabled={loading}>
          Refresh
        </button>
      </div>

      {role === "Admin" && (
        <form onSubmit={handleCreateSeries} className="form mini-card">
          <strong>Create Test Series</strong>
          <div className="two-col">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Test series title"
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
            placeholder="Description"
          />
          {teachers.length > 0 && (
            <div>
              <div className="muted-sm" style={{ marginBottom: 6 }}>Assign Teachers:</div>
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
              {role === "Student" && (
                <>
                  <span>·</span>
                  <span>{s.isUnlocked ? "Unlocked" : "Locked"}</span>
                </>
              )}
            </div>
            {role === "Student" && !s.isUnlocked && (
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
              <div className="banner-kicker">TEST SERIES · {Number(detail.price) > 0 ? `₹${detail.price}` : "FREE"}</div>
              <h3 className="banner-title">{detail.title}</h3>
              <div className="teachers-line">
                Teachers: {detail.assignedTeachers?.length ? detail.assignedTeachers.map((t) => t.fullName).join(", ") : "None"}
              </div>
            </div>
            {role === "Student" && !detail.isUnlocked && (
              <button type="button" disabled={loading} className="btn-primary" onClick={() => handleUnlockSeries(detail)}>
                {Number(detail.price) > 0 ? `Unlock (₹${detail.price})` : "Unlock Free"}
              </button>
            )}
          </div>

          {role === "Admin" && teachers.length > 0 && (
            <div className="mini-card" style={{ marginBottom: 12 }}>
              <strong>Manage Assigned Teachers</strong>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 8 }}>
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
          )}

          {(role === "Teacher" || role === "Admin") && (
            <div className="stack" style={{ marginBottom: 16 }}>
              <form onSubmit={handleCreateFolder} className="inline-row">
                <input
                  type="text"
                  required
                  value={folderTitle}
                  onChange={(e) => setFolderTitle(e.target.value)}
                  placeholder="New folder (e.g. Organon Mock Series)"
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
                    placeholder="New subfolder (e.g. Chapterwise Tests)"
                  />
                  <button type="submit" disabled={loading} className="btn-primary">+ Subfolder</button>
                </form>
              )}

              {(() => {
                const activeFolder =
                  (detail.folders || []).find((f) => f.id === selectedFolderId) || detail.folders?.[0];
                const subfolders = activeFolder?.subfolders || [];
                if (subfolders.length === 0) return null;
                const activeSubId = subfolders.some((sf) => sf.id === selectedSubfolderId)
                  ? selectedSubfolderId
                  : subfolders[0].id;
                return (
                  <form onSubmit={handleCreateTest} className="form mini-card">
                    <strong>Create Test inside Subfolder</strong>
                    <div className="two-col">
                      <select
                        className="batch-select"
                        value={activeSubId}
                        onChange={(e) => setSelectedSubfolderId(e.target.value)}
                      >
                        {subfolders.map((sf) => (
                          <option key={sf.id} value={sf.id}>Subfolder: {sf.title}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        required
                        value={testTitle}
                        onChange={(e) => setTestTitle(e.target.value)}
                        placeholder="Test title (e.g. Test 1)"
                      />
                    </div>
                    <div className="two-col">
                      <input
                        type="number"
                        min="1"
                        value={testDuration}
                        onChange={(e) => setTestDuration(e.target.value)}
                        placeholder="Duration (minutes)"
                      />
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={testPosMarks}
                        onChange={(e) => setTestPosMarks(e.target.value)}
                        placeholder="Positive marks (+)"
                      />
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={testNegMarks}
                        onChange={(e) => setTestNegMarks(e.target.value)}
                        placeholder="Negative marks (-)"
                      />
                    </div>
                    <input
                      type="text"
                      value={testDesc}
                      onChange={(e) => setTestDesc(e.target.value)}
                      placeholder="Test instructions / description"
                    />
                    <button type="submit" disabled={loading} className="btn-primary btn-full">Create Test</button>
                  </form>
                );
              })()}

              {(() => {
                const allTests = (detail.folders || []).flatMap((f) =>
                  (f.subfolders || []).flatMap((sf) =>
                    (sf.tests || []).map((t) => ({ ...t, label: `${f.title} / ${sf.title} / ${t.title}` }))
                  )
                );
                if (allTests.length === 0) return null;
                const currentTestId = allTests.some((t) => t.id === selectedTestId) ? selectedTestId : allTests[0].id;
                return (
                  <form onSubmit={handleAddQuestion} className="form mini-card">
                    <strong>Add Question to Test</strong>
                    <div className="two-col">
                      <select
                        className="batch-select"
                        value={currentTestId}
                        onChange={(e) => setSelectedTestId(e.target.value)}
                      >
                        {allTests.map((t) => (
                          <option key={t.id} value={t.id}>{t.label}</option>
                        ))}
                      </select>
                      <select
                        className="batch-select"
                        value={qType}
                        onChange={(e) => setQType(e.target.value)}
                      >
                        <option value="SingleChoice">Single Choice MCQ</option>
                        <option value="MultipleChoice">Multiple Choice MSQ</option>
                        <option value="Numerical">Numerical</option>
                        <option value="Subjective">Subjective</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      required
                      value={qPrompt}
                      onChange={(e) => setQPrompt(e.target.value)}
                      placeholder="Question prompt"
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
                        <option value="0">Correct: Option 1</option>
                        <option value="1">Correct: Option 2</option>
                        <option value="2">Correct: Option 3</option>
                        <option value="3">Correct: Option 4</option>
                      </select>
                    )}
                    {qType === "MultipleChoice" && (
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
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
                              <span>Option {idx + 1}</span>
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
                        placeholder={qType === "Numerical" ? "Correct number (e.g. 42)" : "Reference answer"}
                      />
                    )}
                    <input
                      type="text"
                      value={qExplanation}
                      onChange={(e) => setQExplanation(e.target.value)}
                      placeholder="Explanation / solution note (shown after submission)"
                    />
                    <button type="submit" disabled={loading} className="btn-primary btn-full">Add Question</button>
                  </form>
                );
              })()}
            </div>
          )}

          {role === "Student" && !detail.isUnlocked ? (
            <div className="lock-banner">
              <strong>Locked:</strong> Unlock this test series to view folders, subfolders, and start tests.
            </div>
          ) : (
            <div className="stack">
              {(detail.folders || []).map((folder) => (
                <div key={folder.id} className="mini-card">
                  <strong>📁 {folder.title}</strong>
                  {(folder.subfolders || []).map((sub) => (
                    <div key={sub.id} style={{ marginTop: 10, paddingLeft: 12 }}>
                      <div className="muted-sm" style={{ fontWeight: 600 }}>📂 {sub.title}</div>
                      {(sub.tests || []).map((t) => (
                        <div key={t.id} className="resource-row" style={{ marginTop: 6 }}>
                          <div>
                            <div className="resource-title">{t.title}</div>
                            <div className="resource-sub">
                              {t.durationMinutes} mins · +{t.positiveMarks} / -{t.negativeMarks} · {t.questionCount} Qs
                              {t.bestScore != null ? ` · Best: ${t.bestScore}` : ""}
                            </div>
                          </div>
                          {role === "Student" && (
                            <button
                              type="button"
                              disabled={loading}
                              className="btn-primary btn-sm"
                              onClick={() => handleStartTest(t.id)}
                            >
                              {t.attemptCount > 0 ? "Retake Test" : "Start Test"}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {activeAttempt && !activeAttempt.submittedAtUtc && (
            <div className="mini-card" style={{ marginTop: 16 }}>
              <div className="section-head">
                <div>
                  <strong>{activeAttempt.testTitle}</strong>
                  <div className="muted-sm">Attempt #{activeAttempt.attemptNumber}</div>
                </div>
                <span className="price-tag">⏱ {formatTimer(secondsLeft)}</span>
              </div>

              <div className="stack" style={{ marginTop: 12 }}>
                {(activeAttempt.review || []).map((q, idx) => {
                  let parsedOpts = [];
                  if (q.optionsJson) {
                    try {
                      parsedOpts = JSON.parse(q.optionsJson) || [];
                    } catch {
                      parsedOpts = [];
                    }
                  }
                  const val = answersMap[q.questionId] ?? "";
                  return (
                    <div key={q.questionId} className="mini-card">
                      <div><strong>Q{idx + 1}.</strong> {q.prompt} <span className="muted-sm">({q.questionType})</span></div>
                      {q.questionType === "SingleChoice" && parsedOpts.map((opt, oIdx) => (
                        <label key={oIdx} style={{ display: "block", marginTop: 6 }}>
                          <input
                            type="radio"
                            name={`q-${q.questionId}`}
                            checked={String(val) === String(oIdx)}
                            onChange={() => setAnswersMap((prev) => ({ ...prev, [q.questionId]: String(oIdx) }))}
                          />{" "}
                          {opt}
                        </label>
                      ))}
                      {q.questionType === "MultipleChoice" && (() => {
                        let sel = [];
                        try {
                          sel = val ? JSON.parse(val) : [];
                        } catch {
                          sel = [];
                        }
                        return parsedOpts.map((opt, oIdx) => {
                          const sIdx = String(oIdx);
                          const isChecked = Array.isArray(sel) && sel.includes(sIdx);
                          return (
                            <label key={oIdx} style={{ display: "block", marginTop: 6 }}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...(Array.isArray(sel) ? sel : []), sIdx]
                                    : (Array.isArray(sel) ? sel : []).filter((x) => x !== sIdx);
                                  setAnswersMap((prev) => ({ ...prev, [q.questionId]: JSON.stringify(next) }));
                                }}
                              />{" "}
                              {opt}
                            </label>
                          );
                        });
                      })()}
                      {(q.questionType === "Numerical" || q.questionType === "Subjective") && (
                        <input
                          type={q.questionType === "Numerical" ? "number" : "text"}
                          step="any"
                          style={{ marginTop: 8 }}
                          value={val}
                          onChange={(e) => setAnswersMap((prev) => ({ ...prev, [q.questionId]: e.target.value }))}
                          placeholder="Enter your answer"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={loading}
                className="btn-primary btn-full"
                style={{ marginTop: 14 }}
                onClick={() => handleSubmitAttempt(false)}
              >
                {loading ? "Submitting..." : "Submit Test"}
              </button>
            </div>
          )}

          {latestResult && (
            <div className="mini-card" style={{ marginTop: 16 }}>
              <strong>Scorecard · {latestResult.testTitle} (Attempt #{latestResult.attemptNumber})</strong>
              <div className="course-stats" style={{ marginTop: 6 }}>
                <span>Score: <strong>{latestResult.score} / {latestResult.maxScore}</strong></span>
                <span>·</span>
                <span>Correct: {latestResult.correctCount}</span>
                <span>·</span>
                <span>Incorrect: {latestResult.incorrectCount}</span>
                <span>·</span>
                <span>Unanswered: {latestResult.unansweredCount}</span>
                {latestResult.autoSubmitted && <span>· Auto-submitted</span>}
              </div>

              <div className="stack" style={{ marginTop: 12 }}>
                {(latestResult.review || []).map((r, i) => (
                  <div key={r.questionId} className="mini-card">
                    <div><strong>Q{i + 1}.</strong> {r.prompt}</div>
                    <div className="muted-sm" style={{ marginTop: 4 }}>
                      Your Answer: <strong>{r.submittedAnswer || "—"}</strong> | Correct: <strong>{r.correctAnswer}</strong> | Marks: <strong>{r.marksAwarded}</strong>
                    </div>
                    {r.explanation && (
                      <div className="muted-sm" style={{ marginTop: 4 }}>
                        Explanation: {r.explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {attemptHistory.length > 1 && (
                <div className="muted-sm" style={{ marginTop: 10 }}>
                  Past attempts: {attemptHistory.map((a) => `#${a.attemptNumber}: ${a.score}/${a.maxScore}`).join(" · ")}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
