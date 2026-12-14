import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import StudentLayout from "./components/StudentLayout";
import StudentHomePage from "./pages/student/StudentHomePage";
import MyBatchesPage from "./pages/student/MyBatchesPage";
import ClassroomPage from "./pages/student/ClassroomPage";
import ExploreCoursesPage from "./pages/student/ExploreCoursesPage";
import StudentProfilePage from "./pages/student/StudentProfilePage";
import TestSeriesWorkspace from "./pages/TestSeriesWorkspace";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5032";

function AuthWorkspace() {
  const {
    auth,
    token,
    isAuthenticated,
    login,
    sendRegistrationOtp,
    verifyAndRegisterStudent,
    createTeacher,
    checkSession,
    logout,
  } = useAuth();

  const [mode, setMode] = useState("login");
  const [regStep, setRegStep] = useState(1);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [studentSection, setStudentSection] = useState("home");
  const [staffTab, setStaffTab] = useState("courses");

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [regEmail, setRegEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [regFullName, setRegFullName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [teacherFullName, setTeacherFullName] = useState("");
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherPhone, setTeacherPhone] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");
  const [createdTeacherInfo, setCreatedTeacherInfo] = useState(null);

  const [courses, setCourses] = useState([]);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");

  const [courseTitle, setCourseTitle] = useState("");
  const [courseDesc, setCourseDesc] = useState("");
  const [coursePrice, setCoursePrice] = useState("0");
  const [assignTeacherId, setAssignTeacherId] = useState("");
  const [selectedFolderId, setSelectedFolderId] = useState("");
  const [teacherExpandedFolders, setTeacherExpandedFolders] = useState({});
  const [folderTitle, setFolderTitle] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [videoFile, setVideoFile] = useState(null);
  const [lecturePdfFile, setLecturePdfFile] = useState(null);
  const [editingFolderId, setEditingFolderId] = useState("");
  const [editingFolderTitle, setEditingFolderTitle] = useState("");
  const [pdfTitle, setPdfTitle] = useState("");
  const [pdfFile, setPdfFile] = useState(null);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizPassScore, setQuizPassScore] = useState("60");
  const [quizQuestions, setQuizQuestions] = useState([
    {
      prompt: "",
      options: ["", "", "", ""],
      correctOptionIndex: 0,
      explanation: "",
    },
  ]);
  const [teachers, setTeachers] = useState([]);
  const [collabCourseId, setCollabCourseId] = useState("");
  const [collabTeacherId, setCollabTeacherId] = useState("");

  function resetMessages() {
    setStatusMessage("");
    setErrorMessage("");
  }

  function resolveAuthToken(overrideToken) {
    if (overrideToken) return overrideToken;
    if (auth?.accessToken) return auth.accessToken;
    if (auth?.token) return auth.token;
    if (typeof token === "string" && token) return token;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const raw = k ? localStorage.getItem(k) : null;
        if (!raw) continue;
        if (raw.startsWith("eyJ")) return raw;
        if (raw.startsWith("{")) {
          const parsed = JSON.parse(raw);
          if (parsed?.accessToken) return parsed.accessToken;
          if (parsed?.token) return parsed.token;
          if (parsed?.auth?.accessToken) return parsed.auth.accessToken;
        }
      }
    } catch {
      // ignore
    }
    return "";
  }

  function getActiveToken(overrideToken) {
    return resolveAuthToken(overrideToken);
  }

  function authHeaders(extra = {}, overrideToken) {
    const active = getActiveToken(overrideToken);
    return {
      ...(active ? { Authorization: `Bearer ${active}` } : {}),
      ...extra,
    };
  }

  async function parseResponseBody(res) {
    const rawText = await res.text();
    if (!rawText) return null;
    try {
      return JSON.parse(rawText);
    } catch {
      return { message: rawText };
    }
  }

  async function loadTeachers(activeToken) {
    const resolved = getActiveToken(activeToken);
    if (!resolved || auth?.role !== "Admin") {
      setTeachers([]);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/teachers`, {
        headers: { Authorization: `Bearer ${resolved}` },
      });
      if (!res.ok) return;
      const list = (await parseResponseBody(res)) || [];
      const arr = Array.isArray(list) ? list : [];
      setTeachers(arr);
      if (arr.length > 0) {
        setCollabTeacherId((prev) => (arr.some((t) => t.id === prev) ? prev : arr[0].id));
      }
    } catch {
      // ignore
    }
  }

  async function loadEnrollments(activeToken) {
    const resolved = getActiveToken(activeToken);
    if (!resolved || auth?.role !== "Student") {
      setEnrolledCourseIds([]);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/courses/my-enrollments`, {
        headers: { Authorization: `Bearer ${resolved}` },
      });
      if (res.ok) {
        const ids = await parseResponseBody(res);
        setEnrolledCourseIds(Array.isArray(ids) ? ids : []);
      }
    } catch {
      // ignore
    }
  }

  async function loadCourses(activeToken) {
    const resolvedToken = getActiveToken(activeToken);
    try {
      const url =
        !resolvedToken || auth?.role === "Student"
          ? `${API_BASE}/api/courses/catalog`
          : `${API_BASE}/api/courses`;
      const res = await fetch(url, {
        headers: resolvedToken ? { Authorization: `Bearer ${resolvedToken}` } : {},
      });
      if (!res.ok) return;
      const list = (await parseResponseBody(res)) || [];
      setCourses(list);
      if (list.length > 0 && !list.some((c) => c.id === selectedCourseId)) {
        setSelectedCourseId(list[0].id);
      }
      if (list.length > 0 && !list.some((c) => c.id === collabCourseId)) {
        setCollabCourseId(list[0].id);
      } else if (list.length === 0) {
        setSelectedCourseId("");
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadCourses();
    loadEnrollments();
    loadTeachers();
  }, [token, isAuthenticated, auth?.role]);

  function switchMode(nextMode) {
    setMode(nextMode);
    if (nextMode === "register") setRegStep(1);
    resetMessages();
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const user = await login(loginEmail.trim(), loginPassword);
      if (user.role === "Student") {
        setStudentSection("home");
      } else {
        setStaffTab("courses");
        if (user.role === "Admin") {
          await loadTeachers();
        }
      }
      setStatusMessage(`Welcome back, ${user.fullName}`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOtpStep(e) {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const res = await sendRegistrationOtp(regEmail.trim());
      setRegStep(2);
      setStatusMessage(res.message || "6-digit OTP sent to your email.");
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleConfirmOtpStep(e) {
    e.preventDefault();
    resetMessages();
    const cleanedOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setErrorMessage("Enter a valid 6-digit OTP.");
      return;
    }
    setOtp(cleanedOtp);
    setRegStep(3);
  }

  async function handleCompleteRegistrationStep(e) {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const user = await verifyAndRegisterStudent({
        fullName: regFullName.trim(),
        email: regEmail.trim(),
        phoneNumber: regPhone.trim(),
        password: regPassword,
        otp: otp.trim(),
      });
      setStudentSection("home");
      setStatusMessage(`Welcome to Synthesis - Homeo Academy, ${user.fullName}`);
    } catch (err) {
      setErrorMessage(err.message);
      if (err.message?.toLowerCase().includes("otp")) setRegStep(2);
    } finally {
      setLoading(false);
    }
  }

  async function handleEnrollCourse(courseId, openClassroomAfter = false) {
    resetMessages();
    setLoading(true);
    try {
      const targetCourse = courses.find((c) => c.id === courseId);
      const isPaidCourse = Number(targetCourse?.price || 0) > 0;

      if (!isPaidCourse) {
        const res = await fetch(`${API_BASE}/api/courses/${courseId}/enroll`, {
          method: "POST",
          headers: authHeaders(),
        });
        const data = (await parseResponseBody(res)) || {};
        if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
        await loadEnrollments();
        setSelectedCourseId(courseId);
        if (openClassroomAfter) {
          setStudentSection("classroom");
        }
        setStatusMessage("Course unlocked! Topic folders, videos, and PDFs are now available.");
        return;
      }

      if (typeof window.Razorpay !== "function") {
        throw new Error("Razorpay checkout SDK did not load. Check your internet connection and refresh.");
      }

      const orderRes = await fetch(`${API_BASE}/api/payments/create-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({ courseId }),
      });
      const orderData = (await parseResponseBody(orderRes)) || {};
      if (!orderRes.ok) {
        throw new Error(orderData.message || `Unable to start Razorpay checkout (HTTP ${orderRes.status})`);
      }

      if (orderData.alreadyEnrolled) {
        await loadEnrollments();
        setSelectedCourseId(courseId);
        if (openClassroomAfter) setStudentSection("classroom");
        setStatusMessage("This course is already unlocked.");
        return;
      }

      await new Promise((resolve, reject) => {
        let settled = false;
        const rzp = new window.Razorpay({
          key: orderData.keyId,
          amount: orderData.amountPaise,
          currency: orderData.currency || "INR",
          name: "Synthesis Homeo Academy",
          description: orderData.courseTitle || targetCourse?.title || "Course Purchase",
          order_id: orderData.orderId,
          prefill: {
            name: orderData.studentName || auth?.fullName || "",
            email: orderData.studentEmail || auth?.email || "",
            contact: orderData.studentPhone || "",
          },
          theme: { color: "#0f766e" },
          handler: async (paymentResp) => {
            try {
              const verifyRes = await fetch(`${API_BASE}/api/payments/verify`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  ...authHeaders(),
                },
                body: JSON.stringify({
                  courseId,
                  razorpayOrderId: paymentResp.razorpay_order_id,
                  razorpayPaymentId: paymentResp.razorpay_payment_id,
                  razorpaySignature: paymentResp.razorpay_signature,
                }),
              });
              const verifyData = (await parseResponseBody(verifyRes)) || {};
              if (!verifyRes.ok) {
                throw new Error(verifyData.message || "Payment signature verification failed.");
              }
              await loadEnrollments();
              setSelectedCourseId(courseId);
              if (openClassroomAfter) {
                setStudentSection("classroom");
              }
              const emailNote = verifyData.receiptEmailSent
                ? " Payment receipt and unlock confirmation emailed via Brevo."
                : " Course unlocked.";
              setStatusMessage(`Payment successful! ${verifyData.courseTitle || "Course"} is unlocked.${emailNote}`);
              settled = true;
              resolve();
            } catch (verifyErr) {
              settled = true;
              reject(verifyErr);
            }
          },
          modal: {
            ondismiss: () => {
              if (!settled) {
                settled = true;
                reject(new Error("Payment cancelled before completion."));
              }
            },
          },
        });

        rzp.on("payment.failed", (failEvent) => {
          if (!settled) {
            settled = true;
            reject(new Error(failEvent?.error?.description || "Razorpay payment failed."));
          }
        });

        rzp.open();
      });
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteCourse(courseId, courseTitleText) {
    if (!window.confirm(`Delete course "${courseTitleText}"? This removes its enrollments and course record.`)) {
      return;
    }
    resetMessages();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/courses/${courseId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      if (selectedCourseId === courseId) {
        setSelectedCourseId("");
      }
      await loadCourses();
      setStatusMessage(`Deleted course "${courseTitleText}".`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCollaborateAssign(e) {
    e.preventDefault();
    const targetCourseId = collabCourseId || selectedCourseId;
    const targetTeacherId = collabTeacherId;
    if (!targetCourseId || !targetTeacherId) {
      setErrorMessage("Please select both a course and a teacher.");
      return;
    }
    resetMessages();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/courses/${targetCourseId}/teachers`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ teacherId: targetTeacherId }),
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      await loadCourses();
      const chosenCourse = courses.find((c) => c.id === targetCourseId);
      const chosenTeacher = teachers.find((t) => t.id === targetTeacherId);
      setStatusMessage(
        `Assigned ${chosenTeacher?.fullName || "teacher"} to collaborate on "${chosenCourse?.title || "course"}".`
      );
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateFolder(e) {
    e.preventDefault();
    const targetCourseId = selectedCourse?.id || selectedCourseId;
    if (!targetCourseId || !folderTitle.trim()) return;
    resetMessages();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/courses/${targetCourseId}/folders`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          title: folderTitle.trim(),
          sortOrder: (selectedCourse?.folders?.length || 0) + 1,
        }),
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      setFolderTitle("");
      if (data.id) setSelectedFolderId(data.id);
      await loadCourses();
      setStatusMessage(`Created folder "${data.title}"`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleUploadVideo(e) {
    e.preventDefault();
    const targetFolderId = selectedFolderId || selectedCourse?.folders?.[0]?.id;
    if (!targetFolderId) {
      setErrorMessage("Create or select a topic folder first before uploading a video.");
      return;
    }
    if (!videoFile) return;
    resetMessages();
    setLoading(true);
    try {
      const activeFolderObj = (selectedCourse?.folders || []).find((f) => f.id === targetFolderId);
      const nextLectureNum = (activeFolderObj?.videos?.length || 0) + 1;
      const baseName = videoFile.name.replace(/\.[^/.]+$/, "");
      const rawTitle = videoTitle.trim() || baseName;
      const sequentialTitle = /^lecture\s*\d+/i.test(rawTitle)
        ? rawTitle
        : `Lecture ${nextLectureNum}: ${rawTitle}`;

      const form = new FormData();
      form.append("title", sequentialTitle);
      form.append("videoFile", videoFile);
      if (lecturePdfFile) {
        form.append("pdfFile", lecturePdfFile);
        form.append("pdfTitle", `${sequentialTitle} - Notes`);
      }
      const res = await fetch(`${API_BASE}/api/courses/folders/${targetFolderId}/lectures`, {
        method: "POST",
        headers: authHeaders(),
        body: form,
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      setVideoTitle("");
      setVideoFile(null);
      setLecturePdfFile(null);
      await loadCourses();
      setStatusMessage(
        data.attachedPdf
          ? `Uploaded lecture "${data.title}" with attached PDF notes`
          : `Uploaded lecture "${data.title}"`
      );
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }


  async function handleRenameFolder(e, folderId) {
    e.preventDefault();
    if (!editingFolderTitle.trim()) return;
    resetMessages();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/courses/folders/${folderId}`, {
        method: "PUT",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ title: editingFolderTitle.trim() }),
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      setEditingFolderId("");
      setEditingFolderTitle("");
      await loadCourses();
      setStatusMessage(`Renamed folder to "${data.title}"`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteFolder(folderId, titleText) {
    if (!window.confirm(`Delete folder "${titleText}" and all its videos, PDFs, and quizzes?`)) return;
    resetMessages();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/courses/folders/${folderId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      if (selectedFolderId === folderId) setSelectedFolderId("");
      await loadCourses();
      setStatusMessage(`Deleted folder "${titleText}"`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleMoveFolder(courseId, foldersList, index, direction) {
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= foldersList.length) return;
    const reordered = [...foldersList];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, moved);
    resetMessages();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/courses/${courseId}/folders/reorder`, {
        method: "PUT",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ orderedFolderIds: reordered.map((f) => f.id) }),
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      await loadCourses();
      setStatusMessage("Updated folder sequence.");
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteLectureItem(type, itemId, titleText) {
    const label = type === "videos" ? "lecture" : type === "pdfs" ? "PDF" : "quiz";
    if (!window.confirm(`Delete ${label} "${titleText}"?`)) return;
    resetMessages();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/courses/${type}/${itemId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      await loadCourses();
      setStatusMessage(`Deleted ${label} "${titleText}".`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleUploadPdf(e) {
    e.preventDefault();
    const targetFolderId = selectedFolderId || selectedCourse?.folders?.[0]?.id;
    if (!targetFolderId || !pdfFile) return;
    resetMessages();
    setLoading(true);
    try {
      const form = new FormData();
      form.append("title", pdfTitle.trim() || pdfFile.name);
      form.append("file", pdfFile);
      const res = await fetch(`${API_BASE}/api/courses/folders/${targetFolderId}/pdfs`, {
        method: "POST",
        headers: authHeaders(),
        body: form,
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      setPdfTitle("");
      setPdfFile(null);
      await loadCourses();
      setStatusMessage(`Uploaded PDF "${data.title}"`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  function updateDraftQuestion(qIdx, updater) {
    setQuizQuestions((prev) =>
      prev.map((q, idx) => (idx === qIdx ? updater(q) : q))
    );
  }

  function addDraftQuestion() {
    setQuizQuestions((prev) => [
      ...prev,
      {
        prompt: "",
        options: ["", "", "", ""],
        correctOptionIndex: 0,
        explanation: "",
      },
    ]);
  }

  function removeDraftQuestion(qIdx) {
    setQuizQuestions((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== qIdx) : prev));
  }

  async function handleCreateQuiz(e) {
    e.preventDefault();
    const targetFolderId = selectedFolderId || selectedCourse?.folders?.[0]?.id;
    if (!targetFolderId || !quizTitle.trim()) return;
    const preparedQuestions = quizQuestions
      .map((q) => {
        const opts = [0, 1, 2, 3].map((i) => (q.options?.[i] || "").trim() || `Option ${i + 1}`);
        const correctIdx = Math.min(3, Math.max(0, Number(q.correctOptionIndex) || 0));
        const reasons = {};
        const exp = (q.explanation || "").trim();
        if (exp) reasons["summary"] = exp;
        return {
          prompt: q.prompt.trim(),
          options: opts,
          correctOptionIndex: correctIdx,
          wrongOptionReasons: reasons,
        };
      })
      .filter((q) => q.prompt.length > 0);

    if (preparedQuestions.length === 0) {
      setErrorMessage("Add at least one question prompt.");
      return;
    }

    resetMessages();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/courses/folders/${targetFolderId}/quizzes`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          title: quizTitle.trim(),
          passingScorePercent: Number(quizPassScore) || 60,
          questions: preparedQuestions,
        }),
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      setQuizTitle("");
      setQuizQuestions([
        {
          prompt: "",
          options: ["", "", "", ""],
          correctOptionIndex: 0,
          explanation: "",
        },
      ]);
      await loadCourses();
      setStatusMessage(`Created quiz "${data.title}" with ${preparedQuestions.length} question(s)`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateCourse(e) {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const titleVal = (typeof courseTitle === "string" ? courseTitle : "").trim();
      const descVal = (typeof courseDesc === "string" ? courseDesc : "").trim();
      const parsedPrice = Number(coursePrice);

      const res = await fetch(`${API_BASE}/api/courses`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({
          title: titleVal,
          description: descVal,
          price: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0,
          teacherId: (assignTeacherId || "").trim() || null
        }),
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);

      if (typeof setCourseTitle === "function") setCourseTitle("");
      if (typeof setCourseDesc === "function") setCourseDesc("");
      if (typeof setCoursePrice === "function") setCoursePrice("0");
      if (typeof setAssignTeacherId === 'function') setAssignTeacherId("");
      if (typeof loadCourses === "function") {
        await loadCourses();
      }
      setStatusMessage("Course created successfully.");
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateTeacher(e) {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/admin/create-teacher`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({
          fullName: teacherFullName.trim(),
          email: teacherEmail.trim(),
          phoneNumber: teacherPhone.trim(),
          password: teacherPassword,
        }),
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);

      setCreatedTeacherInfo({
        fullName: teacherFullName.trim(),
        email: teacherEmail.trim(),
        password: teacherPassword,
      });
      setTeacherFullName("");
      setTeacherEmail("");
      setTeacherPhone("");
      setTeacherPassword("");
      await loadTeachers();
      setStatusMessage("Teacher account created successfully.");
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAssignTeacher(e) {
    e.preventDefault();
    if (!selectedCourseId || !assignTeacherId.trim()) return;
    resetMessages();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/courses/${selectedCourseId}/teachers`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ teacherId: assignTeacherId.trim() }),
      });
      const data = (await parseResponseBody(res)) || {};
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      await loadCourses();
      setStatusMessage("Teacher assigned to course.");
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCheckSession() {
    resetMessages();
    setLoading(true);
    try {
      const me = await checkSession();
      setStatusMessage(`Active session · ${me.fullName} (${me.role})`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    resetMessages();
    setLoading(true);
    try {
      await logout();
      setCreatedTeacherInfo(null);
      setEnrolledCourseIds([]);
      setRegStep(1);
      setStatusMessage("Signed out.");
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleOpenClassroom(courseId) {
    setSelectedCourseId(courseId);
    setStudentSection("classroom");
  }

  const isStudent = auth?.role === "Student";
  const enrolledCourses = courses.filter((c) => enrolledCourseIds.includes(c.id));
  const selectedCourse =
    courses.find((c) => c.id === selectedCourseId) || enrolledCourses[0] || courses[0] || null;
  const activeJwt = resolveAuthToken();

  return (
    <div className="page-shell">
      <div className={`container ${isAuthenticated ? "container-portal" : "container-auth"}`}>
        {(!isAuthenticated || !isStudent) && (
          <header className="brand-header">
            <div className="brand-mark">
              <img src="/logo.jpeg" alt="Synthesis - Homeo Academy" className="brand-logo-img" />
              <div>
                <h1>Synthesis - Homeo Academy</h1>
                </div>
            </div>
            {isAuthenticated && (
              <div className="header-user">
                <span className="header-name">{auth.fullName}</span>
                <span className="role-badge">{auth.role}</span>
              </div>
            )}
          </header>
        )}

        {statusMessage && <div className="alert alert-success">{statusMessage}</div>}
        {errorMessage && <div className="alert alert-error">{errorMessage}</div>}

        {!isAuthenticated ? (
          <section className="auth-card login-elevated">
            <div className="auth-intro">
              <h2>{mode === "login" ? "Student & Faculty Login" : "Create Student Account"}</h2>
              </div>

            <div className="mode-switch">
              <button
                type="button"
                className={mode === "login" ? "switch-btn active" : "switch-btn"}
                onClick={() => switchMode("login")}
              >
                Login
              </button>
              <button
                type="button"
                className={mode === "register" ? "switch-btn active" : "switch-btn"}
                onClick={() => switchMode("register")}
              >
                Register
              </button>
            </div>

            {mode === "login" ? (
              <form onSubmit={handleLoginSubmit} className="form">
                <label>
                  <span>Email Address</span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="student@example.com"
                  />
                </label>

                <label>
                  <span>Password</span>
                  <div className="password-field">
                    <input
                      type={showLoginPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter password"
                    />
                    <button
                      type="button"
                      className="toggle-pass"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                    >
                      {showLoginPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </label>

                <button type="submit" disabled={loading} className="btn-primary btn-full">
                  {loading ? "Signing in..." : "Sign In"}
                </button>

                <div className="login-footnote">
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => switchMode("register")}
                  >
                    New student? Register
                  </button>
                </div>
              </form>
            ) : (
              <div className="wizard">
                <div className="stepper">
                  <button
                    type="button"
                    className={`step-pill ${regStep === 1 ? "active" : ""} ${regStep > 1 ? "done" : ""}`}
                    onClick={() => setRegStep(1)}
                  >
                    1. Email
                  </button>
                  <span className="step-divider" />
                  <button
                    type="button"
                    className={`step-pill ${regStep === 2 ? "active" : ""} ${regStep > 2 ? "done" : ""}`}
                    disabled={!regEmail}
                    onClick={() => setRegStep(2)}
                  >
                    2. OTP
                  </button>
                  <span className="step-divider" />
                  <button
                    type="button"
                    className={`step-pill ${regStep === 3 ? "active" : ""}`}
                    disabled={otp.length !== 6}
                    onClick={() => setRegStep(3)}
                  >
                    3. Details
                  </button>
                </div>

                {regStep === 1 && (
                  <form onSubmit={handleSendOtpStep} className="form">
                    <label>
                      <span>Student Email</span>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="you@example.com"
                      />
                    </label>
                    <button type="submit" disabled={loading} className="btn-primary btn-full">
                      {loading ? "Sending OTP..." : "Send OTP"}
                    </button>
                  </form>
                )}

                {regStep === 2 && (
                  <form onSubmit={handleConfirmOtpStep} className="form">
                    <div className="step-meta">
                      <span>{regEmail}</span>
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => {
                          resetMessages();
                          setRegStep(1);
                        }}
                      >
                        Change
                      </button>
                    </div>
                    <label>
                      <span>6-Digit OTP</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="\d{6}"
                        required
                        maxLength={6}
                        minLength={6}
                        className="otp-input"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                        placeholder="000000"
                      />
                    </label>
                    <button type="submit" disabled={loading || otp.length !== 6} className="btn-primary btn-full">
                      Continue
                    </button>
                    <div className="wizard-footer">
                      <button type="button" className="btn-link" disabled={loading} onClick={handleSendOtpStep}>
                        {loading ? "Sending..." : "Resend OTP"}
                      </button>
                    </div>
                  </form>
                )}

                {regStep === 3 && (
                  <form onSubmit={handleCompleteRegistrationStep} className="form">
                    <div className="step-meta">
                      <span>{regEmail}</span>
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => {
                          resetMessages();
                          setRegStep(2);
                        }}
                      >
                        Edit OTP
                      </button>
                    </div>
                    <div className="two-col">
                      <label>
                        <span>Full Name</span>
                        <input
                          type="text"
                          required
                          autoComplete="name"
                          value={regFullName}
                          onChange={(e) => setRegFullName(e.target.value)}
                          placeholder="Full name"
                        />
                      </label>
                      <label>
                        <span>Phone</span>
                        <input
                          type="tel"
                          required
                          autoComplete="tel"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="9876543210"
                        />
                      </label>
                    </div>
                    <label>
                      <span>Password</span>
                      <div className="password-field">
                        <input
                          type={showRegPassword ? "text" : "password"}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Min 6 characters"
                        />
                        <button
                          type="button"
                          className="toggle-pass"
                          onClick={() => setShowRegPassword((prev) => !prev)}
                        >
                          {showRegPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                    </label>
                    <button type="submit" disabled={loading} className="btn-primary btn-full">
                      {loading ? "Registering..." : "Create Account"}
                    </button>
                  </form>
                )}
              </div>
            )}
          </section>
        ) : isStudent ? (
          <StudentLayout
            studentName={auth.fullName}
            enrolledCount={enrolledCourses.length}
            activeSection={studentSection}
            onSelectSection={setStudentSection}
          >
            {studentSection === "home" && (
              <StudentHomePage
                studentName={auth.fullName}
                enrolledCourses={enrolledCourses}
                catalogCourses={courses}
                onOpenClassroom={handleOpenClassroom}
                onNavigate={setStudentSection}
                onEnroll={handleEnrollCourse}
                loading={loading}
              />
            )}

            {studentSection === "batches" && (
              <MyBatchesPage
                enrolledCourses={enrolledCourses}
                onOpenClassroom={handleOpenClassroom}
                onExploreMore={() => setStudentSection("explore")}
              />
            )}

            {studentSection === "classroom" && (
              <ClassroomPage
                apiBase={API_BASE}
                accessToken={activeJwt}
                courses={courses}
                enrolledCourseIds={enrolledCourseIds}
                selectedCourseId={selectedCourse?.id || ""}
                onSelectCourse={handleOpenClassroom}
                onEnroll={handleEnrollCourse}
                loading={loading}
              />
            )}

            {studentSection === "explore" && (
              <ExploreCoursesPage
                courses={courses}
                enrolledCourseIds={enrolledCourseIds}
                onEnroll={handleEnrollCourse}
                onOpenClassroom={handleOpenClassroom}
                loading={loading}
              />
            )}

            {studentSection === "profile" && (
              <StudentProfilePage
                auth={auth}
                enrolledCount={enrolledCourses.length}
                onCheckSession={handleCheckSession}
                onLogout={handleLogout}
                loading={loading}
              />
            )}

            {studentSection === "test-series" && (
              <TestSeriesWorkspace
                apiBase={API_BASE}
                token={activeJwt}
                role={auth.role}
                teachers={teachers}
                onNotify={setStatusMessage}
                onError={setErrorMessage}
              />
            )}
          </StudentLayout>
        ) : (
          <div className="stack">
            <nav className="top-tabs">
              <button
                type="button"
                className={`tab-btn ${staffTab === "courses" ? "tab-active" : ""}`}
                onClick={() => setStaffTab("courses")}
              >
                Courses
              </button>
              <button
                type="button"
                className={`tab-btn ${staffTab === "test-series" ? "tab-active" : ""}`}
                onClick={() => setStaffTab("test-series")}
              >
                Test Series
              </button>
              <button
                type="button"
                className={`tab-btn ${staffTab === "account" ? "tab-active" : ""}`}
                onClick={() => setStaffTab("account")}
              >
                {auth.role === "Admin" ? "Admin & Account" : "Account"}
              </button>
            </nav>

            {staffTab === "account" ? (
              <StudentProfilePage
                auth={auth}
                enrolledCount={courses.length}
                onCheckSession={handleCheckSession}
                onLogout={handleLogout}
                loading={loading}
              />
            ) : staffTab === "test-series" ? (
              <section className="auth-card">
                <TestSeriesWorkspace
                  apiBase={API_BASE}
                  token={activeJwt}
                  role={auth.role}
                  teachers={teachers}
                  onNotify={setStatusMessage}
                  onError={setErrorMessage}
                />
              </section>
            ) : (
              <section className="auth-card">
                <div className="section-head">
                  <div>
                    <h2 className="section-title" style={{ margin: 0 }}>
                      {auth.role === "Teacher" ? "Assigned Courses & Upload Studio" : "Courses"}
                    </h2>
                    {auth.role === "Teacher" && (
                      <p className="muted-sm">
                        Select a course assigned to you to create folders and upload videos, PDFs, or quizzes.
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => loadCourses()}
                    disabled={loading}
                    className="btn-secondary"
                  >
                    Refresh
                  </button>
                </div>

                <div className="course-grid">
                  {courses.map((c) => {
                    const isAssigned =
                      auth.role === "Teacher" &&
                      (c.assignedTeachers || []).some(
                        (t) =>
                          t.email?.toLowerCase() === auth.email?.toLowerCase() ||
                          t.userId === auth.userId ||
                          t.id === auth.userId
                      );
                    return (
                      <div
                        key={c.id}
                        className={`course-card ${selectedCourse?.id === c.id ? "course-card-active" : ""}`}
                        onClick={() => {
                          setSelectedCourseId(c.id);
                          setSelectedFolderId(c.folders?.[0]?.id || "");
                        }}
                      >
                        <div className="course-card-top">
                          <strong>{c.title}</strong>
                          <div className="actions">
                            <span className="price-tag">{c.price > 0 ? `₹${c.price}` : "FREE"}</span>
                            {auth.role === "Admin" && (
                              <button
                                type="button"
                                disabled={loading}
                                className="btn-danger btn-sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteCourse(c.id, c.title);
                                }}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                        {c.description && <p className="muted-sm">{c.description}</p>}
                        {auth.role === "Teacher" && (
                          <div className="course-stats">
                            <span>{isAssigned ? "Assigned" : "Not Assigned"}</span>
                            <span>·</span>
                            <span>{(c.folders || []).length} Folders</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {auth.role === "Teacher" && selectedCourse && (
                  <div className="workspace-shell">
                    <div className="course-banner">
                      <div>
                        <div className="banner-kicker">TEACHER UPLOAD STUDIO</div>
                        <h3 className="banner-title">{selectedCourse.title}</h3>
                        <div className="teachers-line">
                          Assigned Faculty:{" "}
                          {selectedCourse.assignedTeachers?.length
                            ? selectedCourse.assignedTeachers.map((t) => t.fullName).join(", ")
                            : "None assigned yet"}
                        </div>
                      </div>
                    </div>

                    {!(selectedCourse.assignedTeachers || []).some(
                      (t) =>
                        t.email?.toLowerCase() === auth.email?.toLowerCase() ||
                        t.userId === auth.userId ||
                        t.id === auth.userId
                    ) ? (
                      <div className="lock-banner">
                        <strong>Access Restricted:</strong> Ask Admin to assign{" "}
                        <strong>{selectedCourse.title}</strong> to your teacher account to upload content.
                      </div>
                    ) : (
                      <>
                        <details className="collapsible-panel" open>
                          <summary className="collapsible-summary">
                            <span>Create Topic Folder</span>
                            <span className="batch-pill">{(selectedCourse.folders || []).length} Folders</span>
                          </summary>
                          <div className="collapsible-content">
                            <form onSubmit={handleCreateFolder} className="inline-row">
                              <input
                                type="text"
                                required
                                value={folderTitle}
                                onChange={(e) => setFolderTitle(e.target.value)}
                                placeholder="New topic folder (e.g. Organon §1–§20)"
                              />
                              <button type="submit" disabled={loading} className="btn-primary">
                                + Add Folder
                              </button>
                            </form>
                          </div>
                        </details>

                        {(selectedCourse.folders || []).length > 0 && (
                          <details className="collapsible-panel" open>
                            <summary className="collapsible-summary">
                              <span>Manage Folders, Sequence &amp; Content</span>
                              <span className="batch-pill">
                                {(selectedCourse.folders || []).length} Folders ·{" "}
                                {(selectedCourse.folders || []).reduce((acc, f) => acc + (f.videos?.length || 0), 0)} Lectures
                              </span>
                            </summary>
                            <div className="collapsible-content">
                              <div className="folder-layout">
                                <aside className="folder-tree" aria-label="Course Folder Hierarchy">
                                  <div className="tree-header">
                                    <span>FOLDERS (REORDER / EDIT)</span>
                                  </div>
                                  <div className="tree-list">
                                    {selectedCourse.folders.map((f, fIdx) => {
                                      const activeFId = selectedFolderId || selectedCourse.folders[0].id;
                                      const isSelected = f.id === activeFId;
                                      return (
                                        <div
                                          key={f.id}
                                          className={`tree-node ${isSelected ? "tree-node-active" : ""}`}
                                        >
                                          <div style={{ display: "flex", alignItems: "center", gap: 4, paddingRight: 6 }}>
                                            <button
                                              type="button"
                                              className="tree-folder-btn"
                                              style={{ flex: 1 }}
                                              onClick={() => setSelectedFolderId(f.id)}
                                            >
                                              <span className="tree-folder-icon">📁</span>
                                              <span className="tree-folder-name">
                                                {fIdx + 1}. {f.title}
                                              </span>
                                            </button>
                                            <button
                                              type="button"
                                              className="btn-secondary btn-sm"
                                              title="Move folder up"
                                              disabled={loading || fIdx === 0}
                                              onClick={() => handleMoveFolder(selectedCourse.id, selectedCourse.folders, fIdx, -1)}
                                            >
                                              ↑
                                            </button>
                                            <button
                                              type="button"
                                              className="btn-secondary btn-sm"
                                              title="Move folder down"
                                              disabled={loading || fIdx === selectedCourse.folders.length - 1}
                                              onClick={() => handleMoveFolder(selectedCourse.id, selectedCourse.folders, fIdx, 1)}
                                            >
                                              ↓
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </aside>

                                <div className="folder-stage" style={{ minHeight: "auto", padding: 14 }}>
                                  {(() => {
                                    const activeF =
                                      (selectedCourse.folders || []).find(
                                        (f) => f.id === (selectedFolderId || selectedCourse.folders[0].id)
                                      ) || selectedCourse.folders[0];
                                    const standalonePdfs = (activeF.pdfs || []).filter((p) => !p.videoId);
                                    return (
                                      <div className="stack">
                                        <div className="stage-header" style={{ marginBottom: 8 }}>
                                          {editingFolderId === activeF.id ? (
                                            <form onSubmit={(e) => handleRenameFolder(e, activeF.id)} className="inline-row" style={{ flex: 1 }}>
                                              <input
                                                type="text"
                                                required
                                                value={editingFolderTitle}
                                                onChange={(e) => setEditingFolderTitle(e.target.value)}
                                              />
                                              <button type="submit" disabled={loading} className="btn-primary btn-sm">
                                                Save
                                              </button>
                                              <button
                                                type="button"
                                                className="btn-secondary btn-sm"
                                                onClick={() => setEditingFolderId("")}
                                              >
                                                Cancel
                                              </button>
                                            </form>
                                          ) : (
                                            <>
                                              <div>
                                                <div className="stage-kicker">SELECTED TOPIC FOLDER</div>
                                                <h3 className="stage-title" style={{ margin: 0 }}>📁 {activeF.title}</h3>
                                              </div>
                                              <div className="actions">
                                                <button
                                                  type="button"
                                                  className="btn-secondary btn-sm"
                                                  onClick={() => {
                                                    setEditingFolderId(activeF.id);
                                                    setEditingFolderTitle(activeF.title);
                                                  }}
                                                >
                                                  Edit Folder
                                                </button>
                                                <button
                                                  type="button"
                                                  disabled={loading}
                                                  className="btn-danger btn-sm"
                                                  onClick={() => handleDeleteFolder(activeF.id, activeF.title)}
                                                >
                                                  Delete Folder
                                                </button>
                                              </div>
                                            </>
                                          )}
                                        </div>

                                        <div className="resource-list">
                                          <div className="muted-sm" style={{ fontWeight: 600 }}>
                                            Lectures ({(activeF.videos || []).length})
                                          </div>
                                          {(activeF.videos || []).length === 0 ? (
                                            <div className="muted-sm">No video lectures uploaded yet.</div>
                                          ) : (
                                            activeF.videos.map((v, idx) => (
                                              <div key={v.id} className="resource-row">
                                                <div className="resource-info">
                                                  <span className="resource-index">{idx + 1}</span>
                                                  <div>
                                                    <div className="resource-title">{v.title}</div>
                                                    <div className="resource-sub">Lecture Video</div>
                                                  </div>
                                                </div>
                                                <button
                                                  type="button"
                                                  disabled={loading}
                                                  className="btn-danger btn-sm"
                                                  onClick={() => handleDeleteLectureItem("videos", v.id, v.title)}
                                                >
                                                  Delete
                                                </button>
                                              </div>
                                            ))
                                            )}
                                        </div>
                                      </div>
                                    );
                                  })()}
                                </div>
                              </div>
                            </div>
                          </details>
                        )}

                        {(selectedCourse.folders || []).length > 0 ? (
                          <div className="stack">
                            <label className="form">
                              <span>Target Folder for New Uploads</span>
                              <select
                                className="batch-select"
                                value={selectedFolderId || selectedCourse.folders[0].id}
                                onChange={(e) => setSelectedFolderId(e.target.value)}
                              >
                                {selectedCourse.folders.map((f, idx) => (
                                  <option key={f.id} value={f.id}>
                                    {idx + 1}. {f.title} ({(f.videos || []).length} Videos, {(f.pdfs || []).length} PDFs)
                                  </option>
                                ))}
                              </select>
                            </label>

                            <details className="collapsible-panel" open>
                              <summary className="collapsible-summary">
                                {(() => {
                                  const activeFolderObj =
                                    (selectedCourse.folders || []).find(
                                      (f) => f.id === (selectedFolderId || selectedCourse.folders[0].id)
                                    ) || selectedCourse.folders[0];
                                  const nextSeq = (activeFolderObj?.videos?.length || 0) + 1;
                                  return (
                                    <>
                                      <span>Upload Lecture (Video + Optional PDF Notes)</span>
                                      <span className="batch-pill">Next: Lecture #{nextSeq}</span>
                                    </>
                                  );
                                })()}
                              </summary>
                              <div className="collapsible-content">
                                <form onSubmit={handleUploadVideo} className="form mini-card">
                                  {(() => {
                                    const activeFolderObj =
                                      (selectedCourse.folders || []).find(
                                        (f) => f.id === (selectedFolderId || selectedCourse.folders[0].id)
                                      ) || selectedCourse.folders[0];
                                    const nextSeq = (activeFolderObj?.videos?.length || 0) + 1;
                                    return (
                                      <>
                                        <span className="muted-sm">
                                          Folder: <strong>{activeFolderObj?.title}</strong>
                                        </span>
                                        <input
                                          type="text"
                                          value={videoTitle}
                                          onChange={(e) => setVideoTitle(e.target.value)}
                                          placeholder={`Lecture ${nextSeq} title (optional)`}
                                        />
                                        <label className="form">
                                          <span className="muted-sm">Lecture Video (MP4 / WebM — Required)</span>
                                          <input
                                            type="file"
                                            accept="video/mp4,video/webm,.mp4,.webm"
                                            required
                                            onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                                          />
                                        </label>
                                        <label className="form">
                                          <span className="muted-sm">Attached PDF Notes (Optional)</span>
                                          <input
                                            type="file"
                                            accept="application/pdf,.pdf"
                                            onChange={(e) => setLecturePdfFile(e.target.files?.[0] || null)}
                                          />
                                        </label>
                                        {(activeFolderObj?.videos || []).length > 0 && (
                                          <div className="muted-sm">
                                            Current sequence:{" "}
                                            {activeFolderObj.videos.map((v, idx) => `#${idx + 1} ${v.title}`).join(" → ")}
                                          </div>
                                        )}
                                        <button
                                          type="submit"
                                          disabled={loading || !videoFile}
                                          className="btn-primary btn-full"
                                        >
                                          {loading ? "Uploading..." : `Upload as Lecture #${nextSeq}`}
                                        </button>
                                      </>
                                    );
                                  })()}
                                </form>
                              </div>
                            </details>

                            <details className="collapsible-panel">
                              <summary className="collapsible-summary">
                                <span>Upload Standalone PDF Only</span>
                                <span className="batch-pill">PDF</span>
                              </summary>
                              <div className="collapsible-content">
                                <form onSubmit={handleUploadPdf} className="form mini-card">
                                  <input
                                    type="text"
                                    value={pdfTitle}
                                    onChange={(e) => setPdfTitle(e.target.value)}
                                    placeholder="Standalone PDF title"
                                  />
                                  <input
                                    type="file"
                                    accept="application/pdf,.pdf"
                                    required
                                    onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                                  />
                                  <button type="submit" disabled={loading || !pdfFile} className="btn-primary btn-full">
                                    {loading ? "Uploading..." : "Upload Standalone PDF"}
                                  </button>
                                </form>
                              </div>
                            </details>

                            <details className="collapsible-panel">
                              <summary className="collapsible-summary">
                                <span>Create Practice Quiz</span>
                                <span className="batch-pill">QUIZ</span>
                              </summary>
                              <div className="collapsible-content">
                                <form onSubmit={handleCreateQuiz} className="form mini-card">
                                  <div className="two-col">
                                    <input
                                      type="text"
                                      required
                                      value={quizTitle}
                                      onChange={(e) => setQuizTitle(e.target.value)}
                                      placeholder="Quiz title"
                                    />
                                    <input
                                      type="number"
                                      min="1"
                                      max="100"
                                      value={quizPassScore}
                                      onChange={(e) => setQuizPassScore(e.target.value)}
                                      placeholder="Pass %"
                                    />
                                  </div>

                                  {quizQuestions.map((q, qIdx) => (
                                    <div key={qIdx} className="mini-card" style={{ display: "grid", gap: 8, padding: 12 }}>
                                      <div className="section-head" style={{ margin: 0 }}>
                                        <strong>Question {qIdx + 1} (4 Options · 1 True)</strong>
                                        {quizQuestions.length > 1 && (
                                          <button
                                            type="button"
                                            className="btn-danger btn-sm"
                                            onClick={() => removeDraftQuestion(qIdx)}
                                          >
                                            Remove
                                          </button>
                                        )}
                                      </div>

                                      <input
                                        type="text"
                                        required
                                        value={q.prompt}
                                        onChange={(e) =>
                                          updateDraftQuestion(qIdx, (prev) => ({ ...prev, prompt: e.target.value }))
                                        }
                                        placeholder={`Enter question ${qIdx + 1}`}
                                      />

                                      <div className="two-col">
                                        {[0, 1, 2, 3].map((optIdx) => (
                                          <input
                                            key={optIdx}
                                            type="text"
                                            required
                                            value={q.options?.[optIdx] || ""}
                                            onChange={(e) =>
                                              updateDraftQuestion(qIdx, (prev) => {
                                                const nextOpts = [...(prev.options || ["", "", "", ""])];
                                                nextOpts[optIdx] = e.target.value;
                                                return { ...prev, options: nextOpts };
                                              })
                                            }
                                            placeholder={`Option ${optIdx + 1}`}
                                          />
                                        ))}
                                      </div>

                                      <label className="form">
                                        <span className="muted-sm">Which option is True?</span>
                                        <select
                                          className="batch-select"
                                          value={q.correctOptionIndex}
                                          onChange={(e) =>
                                            updateDraftQuestion(qIdx, (prev) => ({
                                              ...prev,
                                              correctOptionIndex: Number(e.target.value),
                                            }))
                                          }
                                        >
                                          {[0, 1, 2, 3].map((optIdx) => (
                                            <option key={optIdx} value={optIdx}>
                                              Option {optIdx + 1} is True
                                            </option>
                                          ))}
                                        </select>
                                      </label>

                                      <label className="form">
                                        <span className="muted-sm" style={{ fontWeight: 600 }}>
                                          Reason / Explanation (why true is right &amp; others are wrong):
                                        </span>
                                        <textarea
                                          rows={3}
                                          value={q.explanation || ""}
                                          onChange={(e) =>
                                            updateDraftQuestion(qIdx, (prev) => ({
                                              ...prev,
                                              explanation: e.target.value,
                                            }))
                                          }
                                          placeholder="Write full explanation for this question..."
                                        />
                                      </label>
                                    </div>
                                  ))}

                                  <button type="button" onClick={addDraftQuestion} className="btn-secondary btn-full">
                                    + Add Another Question
                                  </button>

                                  <button type="submit" disabled={loading} className="btn-primary btn-full">
                                    {loading ? "Saving..." : "Add Quiz"}
                                  </button>
                                </form>
                              </div>
                            </details>
                          </div>
                        ) : (
                          <div className="muted-sm">
                            Create a folder above first, then upload videos, PDFs, or quizzes into it.
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {auth.role === "Admin" && (
                  <>
                    <div className="auth-card" style={{ marginTop: 16 }}>
                      <h3 className="section-title" style={{ marginTop: 0 }}>
                        Assign Course to Teacher (Collaborate)
                      </h3>
                      <form onSubmit={handleCollaborateAssign} className="form">
                        <div className="two-col">
                          <label>
                            <span>Select Course</span>
                            <select
                              className="batch-select"
                              value={collabCourseId || selectedCourseId}
                              onChange={(e) => setCollabCourseId(e.target.value)}
                            >
                              {courses.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.title}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label>
                            <span>Select Teacher</span>
                            <select
                              className="batch-select"
                              value={collabTeacherId}
                              onChange={(e) => setCollabTeacherId(e.target.value)}
                            >
                              {teachers.length === 0 ? (
                                <option value="">No teachers found</option>
                              ) : (
                                teachers.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.fullName} ({t.email})
                                  </option>
                                ))
                              )}
                            </select>
                          </label>
                        </div>

                        <button
                          type="submit"
                          disabled={loading || courses.length === 0 || teachers.length === 0}
                          className="btn-primary btn-full"
                        >
                          {loading ? "Assigning..." : "Assign Course to Teacher"}
                        </button>
                      </form>
                    </div>

                    <div className="dashboard-grid" style={{ marginTop: 16 }}>
                      <form onSubmit={handleCreateTeacher} className="form mini-card">
                        <strong>Create Teacher</strong>
                        <div className="two-col">
                          <input
                            type="text"
                            required
                            value={teacherFullName}
                            onChange={(e) => setTeacherFullName(e.target.value)}
                            placeholder="Full name"
                          />
                          <input
                            type="tel"
                            required
                            value={teacherPhone}
                            onChange={(e) => setTeacherPhone(e.target.value)}
                            placeholder="Phone"
                          />
                        </div>
                        <div className="two-col">
                          <input
                            type="email"
                            required
                            value={teacherEmail}
                            onChange={(e) => setTeacherEmail(e.target.value)}
                            placeholder="teacher@example.com"
                          />
                          <input
                            type="password"
                            required
                            minLength={6}
                            value={teacherPassword}
                            onChange={(e) => setTeacherPassword(e.target.value)}
                            placeholder="Password (min 6)"
                          />
                        </div>
                        <button type="submit" disabled={loading} className="btn-primary btn-full">
                          Create Teacher
                        </button>
                        {createdTeacherInfo && (
                          <div className="info-box">
                            <div>{createdTeacherInfo.fullName} · {createdTeacherInfo.email}</div>
                            <div className="mono">{createdTeacherInfo.userId}</div>
                          </div>
                        )}
                      </form>

                      <form onSubmit={handleCreateCourse} className="form mini-card">
                        <strong>Create Course</strong>
                        <div className="two-col">
                          <input
                            type="text"
                            required
                            value={courseTitle}
                            onChange={(e) => setCourseTitle(e.target.value)}
                            placeholder="Course title"
                          />
                          <input
                            type="number"
                            min="0"
                            value={coursePrice}
                            onChange={(e) => setCoursePrice(e.target.value)}
                            placeholder="Price (INR)"
                          />
                        </div>
                        <input
                          type="text"
                          value={courseDesc}
                          onChange={(e) => setCourseDesc(e.target.value)}
                          placeholder="Course description"
                        />
                        <input
                          type="text"
                          value={assignTeacherId}
                          onChange={(e) => setAssignTeacherId(e.target.value)}
                          placeholder="Teacher GUID (optional)"
                        />
                        <button type="submit" disabled={loading} className="btn-primary btn-full">
                          Create Course
                        </button>
                      </form>
                    </div>
                  </>
                )}
              </section>
                        )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AuthWorkspace />
    </AuthProvider>
  );
}
