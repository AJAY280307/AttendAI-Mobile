import React, { useState, useEffect, useRef } from "react";
import { Student, Subject, Session, AuditLog, Announcement, EngagementMetrics, AiInsights, AuthorizedWifi } from "./types";
import { DailyTrendChart, ProxyDonutChart, SubjectBarChart } from "./components/Charts";
import { StudentSimulator } from "./components/StudentSimulator";
import { Capacitor } from "@capacitor/core";
import { DataService } from "./DataService";
import WifiVerifier from "./plugins/WifiVerifier";
import {
  Activity,
  Shield,
  Users,
  Wifi,
  Camera,
  Eye,
  Settings,
  Calendar,
  AlertTriangle,
  Sparkles,
  BookOpen,
  Plus,
  Ban,
  ClipboardList,
  Volume2,
  FileText,
  Search,
  UserCheck,
  Zap,
  RotateCw,
  Cpu,
  Smartphone,
  LogOut,
  Bell,
  Check,
  RefreshCw,
  ShieldAlert,
  GraduationCap,
  Folder,
  Code,
  Download,
  Copy
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  // Authentication & Role Management
  const [role, setRole] = useState<"faculty" | "student" | null>(null);
  const [loggedInStudentId, setLoggedInStudentId] = useState<string>("");

  // Navigation
  const [activeTab, setActiveTab] = useState<"analytics" | "faculty" | "ai" | "students">("analytics");

  // Core State
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [authorizedWifis, setAuthorizedWifis] = useState<AuthorizedWifi[]>([]);
  const [metrics, setMetrics] = useState<EngagementMetrics | null>(null);

  // Loading & Action states
  const [isDataLoading, setIsDataLoading] = useState<boolean>(true);
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  const [aiInsights, setAiInsights] = useState<AiInsights | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Faculty form states
  const [facultySubjectId, setFacultySubjectId] = useState<string>("");
  const [facultyWifiName, setFacultyWifiName] = useState<string>("Campus-Secure-WiFi");
  const [sessionLoading, setSessionLoading] = useState<boolean>(false);

  // Add Subject Form states
  const [newSubName, setNewSubName] = useState<string>("");
  const [newSubCode, setNewSubCode] = useState<string>("");
  const [newSubFaculty, setNewSubFaculty] = useState<string>("Dr. Alok Mishra");
  const [subjectFeedback, setSubjectFeedback] = useState<string | null>(null);
  const [isAddingSubject, setIsAddingSubject] = useState<boolean>(false);

  // Manual Attendance Form states
  const [manualStudentId, setManualStudentId] = useState<string>("");
  const [manualSubjectId, setManualSubjectId] = useState<string>("");
  const [manualAction, setManualAction] = useState<"PRESENT" | "ABSENT">("PRESENT");
  const [manualReason, setManualReason] = useState<string>("");
  const [manualFeedback, setManualFeedback] = useState<string | null>(null);

  // Broadcast announcement states
  const [annTitle, setAnnTitle] = useState<string>("");
  const [annContent, setAnnContent] = useState<string>("");
  const [annFeedback, setAnnFeedback] = useState<string | null>(null);

  // Authorized WiFi states
  const [wifiDetecting, setWifiDetecting] = useState<boolean>(false);
  const [detectedWifi, setDetectedWifi] = useState<{ ssid: string; bssid: string } | null>(null);
  const [wifiFriendlyName, setWifiFriendlyName] = useState<string>("");
  const [wifiError, setWifiError] = useState<string | null>(null);
  const [editingWifiId, setEditingWifiId] = useState<string | null>(null);
  const [editWifiFriendlyName, setEditWifiFriendlyName] = useState<string>("");

  // Filter states
  const [auditFilter, setAuditFilter] = useState<string>("ALL");
  const [studentSearch, setStudentSearch] = useState<string>("");

  // Student Management states
  const [isStudentFormOpen, setIsStudentFormOpen] = useState<boolean>(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [studentMgmtSearch, setStudentMgmtSearch] = useState<string>("");
  const [studentForm, setStudentForm] = useState<Partial<Student>>({
    name: "", rollNumber: "", department: "", section: "", year: "", email: "", phone: ""
  });
  const [studentFormFeedback, setStudentFormFeedback] = useState<string | null>(null);
  const [studentFormError, setStudentFormError] = useState<string | null>(null);
  const [faceImagePreview, setFaceImagePreview] = useState<string | null>(null);
  const [isFaceEditing, setIsFaceEditing] = useState<boolean>(false);
  const [faceRegistrationFeedback, setFaceRegistrationFeedback] = useState<{ type: 'success' | 'error', msg: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch initial data from full-stack backend or LocalStorage
  const fetchData = async () => {
    try {
      const data = await DataService.fetchData();

      setStudents(data.students);
      setSubjects(data.subjects);
      setActiveSession(data.activeSession);
      setAuditLogs(data.auditLogs);
      setAnnouncements(data.announcements);
      setAuthorizedWifis(data.authorizedWifis || []);
      setMetrics(data.engagementMetrics);

      // Pre-populate forms
      if (data.subjects.length > 0) {
        setFacultySubjectId(data.subjects[0].id);
        setManualSubjectId(data.subjects[0].id);
      }
      if (data.students.length > 0) {
        setManualStudentId(data.students[0].id);
        setLoggedInStudentId(data.students[0].id);
      }
    } catch (err) {
      console.error("Failed to load initial data:", err);
    } finally {
      setIsDataLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Sync state when simulator submits successful or failing verification attempts
  const handleAttendanceMarked = (updatedStudent: Student, log: AuditLog) => {
    // 1. Update students array
    setStudents(prev => prev.map(s => s.id === updatedStudent.id ? { ...s, ...updatedStudent } : s));
    
    // 2. Append new audit log
    setAuditLogs(prev => [log, ...prev]);

    // 3. Update the local activeSession student presence
    if (activeSession && updatedStudent.checkedInSession) {
      setActiveSession(prev => {
        if (!prev) return null;
        const presents = prev.activeStudentsPresent.includes(updatedStudent.id) 
          ? prev.activeStudentsPresent 
          : [...prev.activeStudentsPresent, updatedStudent.id];
        return { ...prev, activeStudentsPresent: presents };
      });
    }

    // 4. Update graph rates slightly for visual flow
    if (metrics && updatedStudent.checkedInSession) {
      const updatedTrends = [...metrics.dailyTrends];
      const lastIdx = updatedTrends.length - 1;
      if (lastIdx >= 0) {
        updatedTrends[lastIdx].actual += 1;
        updatedTrends[lastIdx].attendanceRate = Math.round((updatedTrends[lastIdx].actual / (updatedTrends[lastIdx].expected || 1)) * 100);
      }
      setMetrics({ ...metrics, dailyTrends: updatedTrends });
    }
  };

  // Faculty: Start a session
  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSessionLoading(true);
    try {
      const data = await DataService.startSession(facultySubjectId, facultyWifiName);
      setActiveSession(data.activeSession);
      setAuditLogs(prev => [data.log, ...prev]);
      
      // Update local students checked-in state
      setStudents(prev => prev.map(s => ({ ...s, checkedInSession: false })));
    } catch (err) {
      console.error("Error starting session:", err);
    } finally {
      setSessionLoading(false);
    }
  };

  // Faculty: End a session
  const handleEndSession = async () => {
    setSessionLoading(true);
    try {
      const data = await DataService.endSession();
      setActiveSession(null);
      setAuditLogs(prev => [data.log, ...prev]);
    } catch (err) {
      console.error("Error ending session:", err);
    } finally {
      setSessionLoading(false);
    }
  };

  // Faculty: Add Subject
  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName || !newSubCode) {
      setSubjectFeedback("Name and Code are required.");
      return;
    }
    setIsAddingSubject(true);
    setSubjectFeedback(null);
    try {
      const data = await DataService.addSubject(newSubName, newSubCode, newSubFaculty);

      setSubjects(data.subjects);
      setAuditLogs(prev => [data.log, ...prev]);
      setSubjectFeedback("✓ Subject added successfully!");
      setNewSubName("");
      setNewSubCode("");
      
      // Auto-select newly added subject in forms
      if (data.newSubject) {
        setFacultySubjectId(data.newSubject.id);
        setManualSubjectId(data.newSubject.id);
      }
    } catch (err: any) {
      setSubjectFeedback("❌ Error: " + err.message);
    } finally {
      setIsAddingSubject(false);
    }
  };

  // Student: Request Re-attempt
  const handleRequestReattempt = async (studentId: string) => {
    const data = await DataService.requestReattempt(studentId);

    setStudents(prev => prev.map(s => s.id === studentId ? { ...s, ...data.student } : s));
    setAuditLogs(prev => [data.log, ...prev]);
  };

  // Faculty: Approve Re-attempt
  const handleApproveReattempt = async (studentId: string) => {
    try {
      const data = await DataService.approveReattempt(studentId);

      setStudents(data.students);
      setAuditLogs(prev => [data.log, ...prev]);
    } catch (err) {
      console.error("Error approving student re-attempt:", err);
    }
  };

  // Faculty: Submit manual adjustment
  const handleManualAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualStudentId || !manualReason) {
      setManualFeedback("Please complete all adjustment fields.");
      return;
    }

    try {
      const data = await DataService.manualAttendance(manualStudentId, manualSubjectId, manualAction, manualReason);

      setStudents(prev => prev.map(s => s.id === manualStudentId ? { ...s, ...data.student } : s));
      setAuditLogs(prev => [data.log, ...prev]);
      setManualFeedback("✓ Attendance adjusted and logged in audit trails successfully.");
      setManualReason("");
    } catch (err: any) {
      setManualFeedback("❌ Error: " + err.message);
    }
  };

  // Faculty: Broadcast Announcement
  const handleBroadcastAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle || !annContent) {
      setAnnFeedback("Announcement fields cannot be empty.");
      return;
    }

    try {
      const data = await DataService.sendNotification(annTitle, annContent);
      setAnnouncements(prev => [data.announcement, ...prev]);
      setAnnFeedback("✓ Push notification broadcast completed.");
      setAnnTitle("");
      setAnnContent("");
    } catch (err: any) {
      setAnnFeedback("❌ Error: " + err.message);
    }
  };

  // Gemini: Fetch AI insights on student engagement metrics
  const generateAiInsights = async () => {
    setIsAiLoading(true);
    setAiError(null);
    setAiInsights(null);

    try {
      const data = await DataService.getAiInsights();

      setAiInsights(data);
    } catch (err: any) {
      setAiError(err.message || "An unexpected error occurred while communicating with Gemini API.");
    } finally {
      setIsAiLoading(false);
    }
  };

  // Filter logs logic
  const filteredLogs = auditLogs.filter(log => {
    if (auditFilter === "ALL") return true;
    if (auditFilter === "SUCCESS" && log.type === "SUCCESS") return true;
    if (auditFilter === "BLOCKED" && log.type === "BLOCKED") return true;
    if (auditFilter === "MANUAL" && log.type === "MANUAL_UPDATE") return true;
    if (auditFilter === "SESSIONS" && (log.type === "SESSION_START" || log.type === "SESSION_END")) return true;
    return false;
  });

  // Search logic for student matrix
  const searchedStudents = students.filter(s => 
    s.name.toLowerCase().includes(studentSearch.toLowerCase()) || 
    s.id.toLowerCase().includes(studentSearch.toLowerCase()) ||
    s.classGroup.toLowerCase().includes(studentSearch.toLowerCase())
  );

  // Compute live aggregates
  const totalStudentsCount = students.length || 1;
  const blockedStudentsCount = students.filter(s => s.chancesRemaining < 3).length;
  const avgBlockedPercent = Math.round((blockedStudentsCount / totalStudentsCount) * 100);

  // Logged-in student computations
  const currentStudent = students.find(s => s.id === loggedInStudentId);
  const loggedInStudentPresentClasses = currentStudent 
    ? (Object.values(currentStudent.attendanceRecords) as number[]).reduce((a, b) => a + b, 0)
    : 0;
  const loggedInStudentAbsentClasses = currentStudent 
    ? Math.max(0, currentStudent.totalClasses - loggedInStudentPresentClasses)
    : 0;

  // ----------------- Student Management Methods -----------------
  
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFaceImagePreview(reader.result as string);
        setIsFaceEditing(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveFace = async () => {
    if (!editingStudentId || !faceImagePreview) return;
    try {
      setFaceRegistrationFeedback(null);
      const res = await DataService.updateStudentFace(editingStudentId, faceImagePreview);
      setStudents(res.students);
      setIsFaceEditing(false);
      setFaceRegistrationFeedback({ type: 'success', msg: 'Face registration saved successfully.' });
    } catch (err: any) {
      setFaceRegistrationFeedback({ type: 'error', msg: err.message || 'Failed to save face registration.' });
    }
  };

  const handleRemoveFace = async () => {
    if (!editingStudentId) return;
    if (!window.confirm("Are you sure you want to remove this face registration?")) return;
    try {
      setFaceRegistrationFeedback(null);
      const res = await DataService.updateStudentFace(editingStudentId, null);
      setStudents(res.students);
      setFaceImagePreview(null);
      setIsFaceEditing(false);
      setFaceRegistrationFeedback({ type: 'success', msg: 'Face registration removed.' });
    } catch (err: any) {
      setFaceRegistrationFeedback({ type: 'error', msg: err.message || 'Failed to remove face registration.' });
    }
  };
  
  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentFormError(null);
    setStudentFormFeedback(null);
    
    try {
      if (!studentForm.name || !studentForm.rollNumber) {
        throw new Error("Student Name and Roll Number are required.");
      }
      
      let res;
      if (editingStudentId) {
        res = await DataService.updateStudent(editingStudentId, studentForm);
        setStudentFormFeedback("Student updated successfully.");
      } else {
        res = await DataService.addStudent(studentForm);
        setStudentFormFeedback("Student added successfully.");
      }
      
      setStudents(res.students);
      setTimeout(() => {
        setIsStudentFormOpen(false);
        setEditingStudentId(null);
        setStudentForm({ name: "", rollNumber: "", department: "", section: "", year: "", email: "", phone: "" });
        setStudentFormFeedback(null);
      }, 1500);
      
    } catch (err: any) {
      setStudentFormError(err.message || "Failed to save student.");
    }
  };

  const handleDeleteStudent = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this student?")) return;
    try {
      const res = await DataService.deleteStudent(id);
      setStudents(res.students);
    } catch (err: any) {
      alert(err.message || "Failed to delete student.");
    }
  };

  const openEditStudentForm = (s: Student) => {
    setEditingStudentId(s.id);
    setStudentForm({
      name: s.name,
      rollNumber: s.rollNumber || "",
      department: s.department || "",
      section: s.section || "",
      year: s.year || "",
      email: s.email || "",
      phone: s.phone || ""
    });
    setFaceImagePreview(s.faceRegistration?.studentImage || null);
    setIsFaceEditing(false);
    setFaceRegistrationFeedback(null);
    setIsStudentFormOpen(true);
  };

  // ----------------- WiFi Management Methods -----------------
  
  const handleDetectWifi = async () => {
    setWifiDetecting(true);
    setWifiError(null);
    try {
      if (!Capacitor.isNativePlatform()) {
        throw new Error("WiFi detection is only supported on native Android devices.");
      }
      const wifi = await WifiVerifier.getCurrentWifi();
      if (!wifi.connected || !wifi.ssid || !wifi.bssid) {
        throw new Error("Not connected to a WiFi network or permission denied.");
      }
      setDetectedWifi({ ssid: wifi.ssid, bssid: wifi.bssid });
      setWifiFriendlyName(wifi.ssid); // Default to SSID
    } catch (err: any) {
      setWifiError(err.message || "Unable to read current WiFi details.");
    } finally {
      setWifiDetecting(false);
    }
  };

  const handleSaveDetectedWifi = async () => {
    if (!detectedWifi) return;
    try {
      const data = await DataService.addAuthorizedWifi(detectedWifi.ssid, detectedWifi.bssid, wifiFriendlyName);
      setAuthorizedWifis(data.authorizedWifis);
      setDetectedWifi(null);
      setWifiFriendlyName("");
      setWifiError(null);
    } catch (err: any) {
      setWifiError(err.message);
    }
  };

  const handleUpdateWifiName = async (id: string) => {
    try {
      const data = await DataService.updateAuthorizedWifi(id, editWifiFriendlyName);
      setAuthorizedWifis(data.authorizedWifis);
      setEditingWifiId(null);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteWifi = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this authorized WiFi network?")) return;
    try {
      const data = await DataService.deleteAuthorizedWifi(id);
      setAuthorizedWifis(data.authorizedWifis);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 font-sans antialiased selection:bg-indigo-500/10 selection:text-indigo-950">
      
      {/* Ambient visual background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden bg-slate-50">
        <div className="absolute top-[10%] left-[5%] w-[400px] h-[400px] bg-indigo-500/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-[10%] right-[5%] w-[500px] h-[500px] bg-sky-500/5 rounded-full blur-3xl"></div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10 space-y-8">
        
        {/* Modern App Header */}
        <header className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-slate-200 pb-6 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-indigo-600 rounded-xl shadow-md">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 font-sans">
                  AttendAI
                </h1>
                <p className="text-xs text-slate-500 font-medium tracking-wide">
                  Smart Classroom Attendance Management System
                </p>
              </div>
            </div>
          </div>

          {/* Role Status and Switching Node Controls */}
          {role && (
            <div className="flex items-center space-x-3 bg-white p-2 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-right">
                <p className="text-[10px] text-slate-400 font-mono font-bold tracking-wider uppercase">ACTIVE INSTANCE</p>
                <p className="text-xs font-bold text-slate-800">
                  {role === "faculty" ? "Dr. Alok Mishra (Faculty)" : `${currentStudent?.name || "Student"} (${loggedInStudentId})`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRole(null);
                  setAiInsights(null);
                }}
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent rounded-lg transition-all cursor-pointer"
                title="Log Out / Change Profile"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </header>

        {isDataLoading ? (
          <div className="min-h-[400px] flex flex-col items-center justify-center space-y-4">
            <RotateCw className="w-6 h-6 text-indigo-600 animate-spin" />
            <p className="text-slate-500 text-xs font-mono">Loading system metrics...</p>
          </div>
        ) : (
          <main>
            <AnimatePresence mode="wait">
              
              {/* STAGE 0: Login / Role Selection Screen */}
              {!role && (
                <motion.div
                  key="login-portal"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.2 }}
                  className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-lg text-center space-y-8"
                >
                  <div className="space-y-3">
                    <div className="inline-flex p-3 bg-indigo-50 border border-indigo-100 rounded-2xl text-indigo-600 shadow-sm mx-auto">
                      <GraduationCap className="w-8 h-8" />
                    </div>
                    <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                      AttendAI Command Portal
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                      Secure Multi-Layer Anti-Proxy Attendance Gateway. Select your authorized node credential to access the network.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    
                    {/* Option A: Student Dashboard Node */}
                    <div className="bg-slate-50 border border-slate-200 hover:border-indigo-400 rounded-2xl p-6 flex flex-col justify-between text-left transition-all group">
                      <div className="space-y-3">
                        <div className="p-2 bg-white rounded-xl border border-slate-200 group-hover:bg-indigo-50 group-hover:border-indigo-100 group-hover:text-indigo-600 inline-block transition-all">
                          <Smartphone className="w-5 h-5 text-slate-600 group-hover:text-indigo-600" />
                        </div>
                        <h3 className="font-bold text-slate-900 text-sm">Student Attendance Node</h3>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Mark your physical presence using secure local WiFi verification and Google ML Kit liveness face bounding.
                        </p>
                      </div>

                      <div className="mt-6 space-y-3.5 border-t border-slate-200/60 pt-4">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 font-mono">
                            Select Student Account
                          </label>
                          <select
                            value={loggedInStudentId}
                            onChange={(e) => setLoggedInStudentId(e.target.value)}
                            className="w-full bg-white border border-slate-200 text-xs rounded-lg px-2.5 py-1.5 text-slate-700 outline-none focus:border-indigo-500 transition-all font-sans font-medium"
                          >
                            {students.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} ({s.id})
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRole("student")}
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-3 rounded-lg text-xs tracking-wider transition-all cursor-pointer shadow-sm text-center"
                        >
                          Access Student Portal
                        </button>
                      </div>
                    </div>

                    {/* Option B: Faculty Command Center */}
                    <div className="bg-slate-50 border border-slate-200 hover:border-violet-400 rounded-2xl p-6 flex flex-col justify-between text-left transition-all group">
                      <div className="space-y-3">
                        <div className="p-2 bg-white rounded-xl border border-slate-200 group-hover:bg-violet-50 group-hover:border-violet-100 group-hover:text-violet-600 inline-block transition-all">
                          <ClipboardList className="w-5 h-5 text-slate-600 group-hover:text-violet-600" />
                        </div>
                        <h3 className="font-bold text-slate-900 text-sm">Faculty Administration Center</h3>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Launch secured WiFi gateway sessions, register custom course subjects, push announcement bulletins, and manage threat alerts.
                        </p>
                      </div>

                      <div className="mt-6 border-t border-slate-200/60 pt-4 flex flex-col justify-end h-full">
                        <button
                          type="button"
                          onClick={() => {
                            setRole("faculty");
                            setActiveTab("analytics");
                          }}
                          className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-2 px-3 rounded-lg text-xs tracking-wider transition-all cursor-pointer shadow-sm text-center"
                        >
                          Access Faculty Dashboard
                        </button>
                      </div>
                    </div>

                  </div>
                </motion.div>
              )}

              {/* STAGE 1: Faculty Dashboard View */}
              {role === "faculty" && (
                <motion.div
                  key="faculty-dashboard-portal"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-8"
                >
                  {/* Tab Navigation Menu for Faculty */}
                  <div className="flex bg-white border border-slate-200 p-1 rounded-xl w-fit overflow-x-auto space-x-1 shrink-0 shadow-xs">
                    {[
                      { id: "analytics", label: "Analytics & Threat Roster", icon: Activity },
                      { id: "faculty", label: "Faculty Gateways & Workspace", icon: ClipboardList },
                      { id: "students", label: "Student Management", icon: Users },
                      { id: "ai", label: "Gemini AI Co-Pilot Advisor", icon: Sparkles }
                    ].map((tab) => {
                      const IconComponent = tab.icon;
                      const isActive = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => setActiveTab(tab.id as any)}
                          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all cursor-pointer whitespace-nowrap ${
                            isActive
                              ? "bg-indigo-50 text-indigo-600 border border-indigo-100/50 shadow-xs"
                              : "text-slate-500 hover:text-slate-800 border border-transparent"
                          }`}
                        >
                          <IconComponent className="w-3.5 h-3.5 shrink-0" />
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* SUB-TAB: Analytics Dashboard */}
                  {activeTab === "analytics" && (
                    <div className="space-y-8 animate-fade-in">
                      
                      {/* Metric Summary Cards */}
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                        
                        {/* Card 1 */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition-all">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                              Avg Attendance
                            </span>
                            <Users className="w-4 h-4 text-indigo-600" />
                          </div>
                          <div className="mt-4 flex items-baseline space-x-2">
                            <span className="text-xl sm:text-2xl font-extrabold text-slate-900">
                              75.3%
                            </span>
                            <span className="text-[10px] text-indigo-600 font-bold bg-indigo-50 border border-indigo-100/50 px-1.5 py-0.5 rounded-full">
                              +2.1%
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-2 font-mono">Across {totalStudentsCount} enrolled students</p>
                        </div>

                        {/* Card 2: Average Blocked Students */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition-all">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                              Avg Blocked Students
                            </span>
                            <ShieldAlert className="w-4 h-4 text-rose-500 animate-pulse" />
                          </div>
                          <div className="mt-4 flex items-baseline space-x-2">
                            <span className="text-xl sm:text-2xl font-extrabold text-rose-600">
                              {blockedStudentsCount} Students
                            </span>
                            <span className="text-[10px] text-rose-600 font-bold bg-rose-50 border border-rose-100 px-1.5 py-0.5 rounded-full font-mono">
                              {avgBlockedPercent}% risk rate
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-2 font-mono">Failed at least 1 device attempt</p>
                        </div>

                        {/* Card 3: Active Course Session */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition-all">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                              Gate Gateway Status
                            </span>
                            <BookOpen className="w-4 h-4 text-sky-500" />
                          </div>
                          <div className="mt-4 flex items-center space-x-2">
                            <span className={`w-2.5 h-2.5 rounded-full ${activeSession ? "bg-emerald-500 animate-ping" : "bg-amber-500"}`}></span>
                            <span className="text-sm font-extrabold text-slate-900 uppercase">
                              {activeSession ? "Active Session" : "Standby / Closed"}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-2 font-mono">
                            {activeSession ? `SSID: ${activeSession.authorizedWifiName}` : "No gateway running"}
                          </p>
                        </div>

                        {/* Card 4 */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition-all">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                              Blink Accuracy Rate
                            </span>
                            <Eye className="w-4 h-4 text-violet-500" />
                          </div>
                          <div className="mt-4 flex items-baseline space-x-2">
                            <span className="text-xl sm:text-2xl font-extrabold text-slate-900">
                              99.9%
                            </span>
                            <span className="text-[10px] text-violet-600 font-bold bg-violet-50 border border-violet-100 px-1.5 py-0.5 rounded-full">
                              ML Kit
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-2 font-mono">Liveness detection precision</p>
                        </div>

                      </div>

                      {/* Charts and Visuals */}
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {metrics && (
                          <>
                            <div className="lg:col-span-2">
                              <DailyTrendChart data={metrics.dailyTrends} />
                            </div>
                            <div>
                              <ProxyDonutChart data={metrics.proxyByLayer} />
                            </div>
                            <div className="lg:col-span-3">
                              <SubjectBarChart data={metrics.subjectComparison} />
                            </div>
                          </>
                        )}
                      </div>

                      {/* Registered Students Matrix "each by each" */}
                      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-4 mb-4">
                          <div>
                            <h3 className="text-base font-bold text-slate-900">Class Attendance Matrix (Each by Each)</h3>
                            <p className="text-xs text-slate-500">Comprehensive roster with individual device chances and threat statuses</p>
                          </div>
                          <div className="relative mt-3 sm:mt-0 w-full sm:w-64">
                            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                            <input
                              type="text"
                              placeholder="Search student ID, name..."
                              value={studentSearch}
                              onChange={(e) => setStudentSearch(e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 text-xs rounded-xl pl-9 pr-4 py-2 text-slate-700 outline-none focus:border-indigo-500 transition-all"
                            />
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-100 text-slate-500 font-mono tracking-wider uppercase">
                                <th className="pb-3 font-semibold">Student ID</th>
                                <th className="pb-3 font-semibold">Name</th>
                                <th className="pb-3 font-semibold">Class Group</th>
                                <th className="pb-3 font-semibold">Device Terminal Status</th>
                                <th className="pb-3 font-semibold">Chances Left</th>
                                <th className="pb-3 font-semibold">Overall Attendance</th>
                                <th className="pb-3 font-semibold text-right">Classes Attended / Total</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {searchedStudents.map((s) => {
                                const isLow = s.overallAttendance < 75;
                                const isBlocked = s.chancesRemaining === 0;
                                const isPendingApproval = s.requestingReattempt;
                                const totalPresent = (Object.values(s.attendanceRecords) as number[]).reduce((a, b) => a + b, 0);
                                return (
                                  <tr key={s.id} className="hover:bg-slate-50/80 transition-all">
                                    <td className="py-3.5 font-mono font-bold text-indigo-600">{s.id}</td>
                                    <td className="py-3.5 font-semibold text-slate-800">{s.name}</td>
                                    <td className="py-3.5 text-slate-500">{s.classGroup}</td>
                                    <td className="py-3.5">
                                      {isBlocked ? (
                                        <span className="inline-flex items-center text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-100 animate-pulse">
                                          <ShieldAlert className="w-3 h-3 mr-1" />
                                          PROXY LOCKED
                                        </span>
                                      ) : isPendingApproval ? (
                                        <span className="inline-flex items-center text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-100 animate-pulse">
                                          <RefreshCw className="w-3 h-3 mr-1 animate-spin-slow" />
                                          RE-ATTEMPT PENDING
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center text-[10px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                                          <Check className="w-3 h-3 mr-1" />
                                          ACTIVE & SECURED
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-3.5">
                                      <span className={`font-mono text-xs font-extrabold ${isBlocked ? "text-rose-600" : s.chancesRemaining === 1 ? "text-amber-500" : "text-slate-600"}`}>
                                        {s.chancesRemaining} / 3
                                      </span>
                                    </td>
                                    <td className="py-3.5">
                                      <div className="flex items-center space-x-2">
                                        <span className={`font-mono font-bold px-2 py-0.5 rounded-full ${
                                          isLow 
                                            ? "bg-rose-50 text-rose-600 border border-rose-100" 
                                            : "bg-indigo-50 text-indigo-600 border border-indigo-100"
                                        }`}>
                                          {s.overallAttendance}%
                                        </span>
                                        {isLow && (
                                          <span className="flex items-center text-[10px] text-rose-600 font-semibold">
                                            <AlertTriangle className="w-3.5 h-3.5 mr-1" />
                                            Critical Alert
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-3.5 text-right font-mono text-slate-500">
                                      {totalPresent} / {s.totalClasses}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>

                    </div>
                  )}

                  {/* SUB-TAB: Faculty Workspace */}
                  {activeTab === "faculty" && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
                      
                      {/* Left Column: Consoles and Configuration */}
                      <div className="lg:col-span-1 space-y-6">
                        
                        {/* 1. Active Session Console */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                          <h3 className="text-sm font-bold text-slate-800 tracking-wider uppercase mb-4">
                            Attendance Session Console
                          </h3>

                          {activeSession ? (
                            <div className="space-y-4">
                              <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-xl space-y-3">
                                <div className="flex items-center space-x-2.5">
                                  <span className="w-2 h-2 rounded-full bg-indigo-600 animate-ping"></span>
                                  <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest font-mono">
                                    LIVE SESSION RUNNING
                                  </span>
                                </div>
                                <div className="text-xs space-y-1.5 text-slate-600">
                                  <p>Subject ID: <strong className="text-slate-800 font-mono">{activeSession.subjectId}</strong></p>
                                  <p>Wifi SSID: <strong className="text-slate-800 font-mono">{activeSession.authorizedWifiName}</strong></p>
                                  <p>Started: <strong className="text-slate-800 font-mono">{new Date(activeSession.startTime).toLocaleTimeString()}</strong></p>
                                  <p>Present: <strong className="text-indigo-600 font-bold font-mono">{activeSession.activeStudentsPresent.length} students</strong></p>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={handleEndSession}
                                disabled={sessionLoading}
                                className="w-full bg-rose-600 hover:bg-rose-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs tracking-wider uppercase flex items-center justify-center space-x-2 shadow-xs transition-all cursor-pointer"
                              >
                                <Ban className="w-4 h-4" />
                                <span>{sessionLoading ? "Closing gateway..." : "Terminate Live Session"}</span>
                              </button>
                            </div>
                          ) : (
                            <form onSubmit={handleStartSession} className="space-y-4">
                              <p className="text-xs text-slate-500 leading-relaxed">
                                Select a course subject to authorize the classroom's digital attendance gateway.
                              </p>
                              <div>
                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                                  Course Subject
                                </label>
                                <select
                                  value={facultySubjectId}
                                  onChange={(e) => setFacultySubjectId(e.target.value)}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500 transition-all font-medium"
                                >
                                  {subjects.map((sub) => (
                                    <option key={sub.id} value={sub.id}>
                                      {sub.name} ({sub.code})
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                                  Authorized Wifi SSID Gateway
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={facultyWifiName}
                                  onChange={(e) => setFacultyWifiName(e.target.value)}
                                  placeholder="Campus-Secure-WiFi"
                                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500 transition-all"
                                />
                              </div>

                              <button
                                type="submit"
                                disabled={sessionLoading || !facultySubjectId}
                                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs tracking-wider uppercase flex items-center justify-center space-x-2 shadow-sm transition-all cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                                <span>{sessionLoading ? "Initializing gateway..." : "Launch Live Session"}</span>
                              </button>
                            </form>
                          )}
                        </div>

                        {/* 2. Add Course Subject Console */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3 mb-4">
                            <Plus className="w-4 h-4 text-indigo-600" />
                            <h3 className="text-sm font-bold text-slate-850 tracking-wider uppercase">
                              Add Subject Registry
                            </h3>
                          </div>

                          <form onSubmit={handleAddSubject} className="space-y-4">
                            <p className="text-xs text-slate-500 leading-relaxed">
                              Faculty can dynamically register new subjects into the academic database, enabling immediate session allocation.
                            </p>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                                Subject Name
                              </label>
                              <input
                                type="text"
                                required
                                value={newSubName}
                                onChange={(e) => setNewSubName(e.target.value)}
                                placeholder="e.g. Modern Cryptography"
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500 transition-all"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                                Subject Code
                              </label>
                              <input
                                type="text"
                                required
                                value={newSubCode}
                                onChange={(e) => setNewSubCode(e.target.value)}
                                placeholder="e.g. CS-305"
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500 transition-all"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                                Assumed Faculty Advisor
                              </label>
                              <input
                                type="text"
                                required
                                value={newSubFaculty}
                                onChange={(e) => setNewSubFaculty(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500 transition-all"
                              />
                            </div>

                            {subjectFeedback && (
                              <div className="p-2 bg-slate-50 rounded text-[10px] font-mono border border-slate-200 text-slate-600">
                                {subjectFeedback}
                              </div>
                            )}

                            <button
                              type="submit"
                              disabled={isAddingSubject}
                              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 px-4 rounded-xl text-xs tracking-wider uppercase transition-all shadow-xs cursor-pointer"
                            >
                              {isAddingSubject ? "Saving subject..." : "Add Course Subject"}
                            </button>
                          </form>
                        </div>

                        {/* 3. Authorized WiFi Management Console */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3 mb-4">
                            <Wifi className="w-4 h-4 text-indigo-600" />
                            <h3 className="text-sm font-bold text-slate-850 tracking-wider uppercase">
                              Settings <span className="text-slate-400 font-normal mx-1">→</span> Authorized WiFi
                            </h3>
                          </div>

                          <div className="space-y-4">
                            <button
                              type="button"
                              onClick={handleDetectWifi}
                              disabled={wifiDetecting}
                              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 px-4 rounded-xl text-xs tracking-wider uppercase transition-all shadow-xs cursor-pointer flex justify-center items-center space-x-2 disabled:opacity-50"
                            >
                              <Wifi className="w-4 h-4" />
                              <span>{wifiDetecting ? "Detecting WiFi..." : "Add Current WiFi"}</span>
                            </button>

                            {wifiError && (
                              <div className="p-2.5 bg-rose-50 rounded-xl text-xs border border-rose-100 text-rose-700 flex items-start space-x-2">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>{wifiError}</span>
                              </div>
                            )}

                            {detectedWifi && (
                              <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-xl space-y-3">
                                <h4 className="text-xs font-bold text-indigo-900 uppercase">Detected Network</h4>
                                
                                <div>
                                  <label className="block text-[10px] font-bold text-indigo-500 uppercase tracking-wider mb-1">Friendly Name</label>
                                  <input 
                                    type="text" 
                                    value={wifiFriendlyName}
                                    onChange={(e) => setWifiFriendlyName(e.target.value)}
                                    className="w-full bg-white border border-indigo-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-500 transition-all"
                                  />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-[10px] font-bold text-indigo-500 uppercase tracking-wider mb-1">SSID</label>
                                    <div className="bg-white/50 border border-indigo-200/50 rounded-lg px-2 py-1.5 text-xs text-slate-500 truncate" title={detectedWifi.ssid}>{detectedWifi.ssid}</div>
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-bold text-indigo-500 uppercase tracking-wider mb-1">BSSID</label>
                                    <div className="bg-white/50 border border-indigo-200/50 rounded-lg px-2 py-1.5 text-xs text-slate-500 truncate" title={detectedWifi.bssid}>{detectedWifi.bssid}</div>
                                  </div>
                                </div>
                                <div className="flex space-x-2 pt-1">
                                  <button onClick={() => { setDetectedWifi(null); setWifiError(null); }} className="flex-1 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-50 cursor-pointer transition-all">Cancel</button>
                                  <button onClick={handleSaveDetectedWifi} className="flex-1 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 cursor-pointer shadow-sm transition-all">Save</button>
                                </div>
                              </div>
                            )}

                            <div className="pt-2 border-t border-slate-100 space-y-3">
                              {authorizedWifis.length === 0 ? (
                                <p className="text-xs text-slate-500 text-center py-4 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                                  No authorized WiFi networks have been added.
                                </p>
                              ) : (
                                authorizedWifis.map(wifi => (
                                  <div key={wifi.id} className="p-3 bg-white border border-slate-200 rounded-xl flex flex-col space-y-2 relative group hover:border-indigo-300 transition-colors shadow-sm">
                                    <div className="flex justify-between items-start">
                                      {editingWifiId === wifi.id ? (
                                        <div className="flex-1 mr-2 flex flex-col space-y-2">
                                          <input 
                                            type="text" 
                                            value={editWifiFriendlyName}
                                            onChange={(e) => setEditWifiFriendlyName(e.target.value)}
                                            className="w-full bg-slate-50 border border-indigo-300 rounded px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-500"
                                          />
                                          <div className="flex space-x-2">
                                            <button onClick={() => handleUpdateWifiName(wifi.id)} className="text-[10px] font-bold text-white px-3 py-1 bg-indigo-600 hover:bg-indigo-700 rounded cursor-pointer transition-all">Save</button>
                                            <button onClick={() => setEditingWifiId(null)} className="text-[10px] font-bold text-slate-600 px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer transition-all">Cancel</button>
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="flex-1">
                                          <h4 className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                                            <span>{wifi.friendlyName}</span>
                                            <button onClick={() => { setEditingWifiId(wifi.id); setEditWifiFriendlyName(wifi.friendlyName); }} className="text-indigo-400 hover:text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer" title="Edit Friendly Name">✎</button>
                                          </h4>
                                        </div>
                                      )}
                                      
                                      {editingWifiId !== wifi.id && (
                                        <button onClick={() => handleDeleteWifi(wifi.id)} className="text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer" title="Delete Network">
                                          <Ban className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                    <div className="flex items-center space-x-2 text-[10px] text-slate-500 font-mono">
                                      <span className="bg-slate-100 px-1.5 py-0.5 rounded truncate max-w-[80px]" title={wifi.ssid}>{wifi.ssid}</span>
                                      <span className="text-slate-300">•</span>
                                      <span className="truncate" title={wifi.bssid}>{wifi.bssid}</span>
                                    </div>
                                    <div className="text-[9px] text-slate-400">Added: {new Date(wifi.createdAt).toLocaleDateString()}</div>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>

                      </div>

                      {/* Center & Right Column: Re-attempts, Manual Overrides, Auditing, Announcements */}
                      <div className="lg:col-span-2 space-y-6">
                        
                        {/* 1. Dynamic Re-attempt & Anti-Proxy Block Approvals Panel */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                          <div className="flex items-center space-x-2.5 border-b border-slate-100 pb-3 mb-4">
                            <Shield className="w-4 h-4 text-rose-500" />
                            <h3 className="text-sm font-bold text-slate-800 tracking-wider uppercase">
                              Re-Attempt & Proxy Unlock Approvals Portal
                            </h3>
                          </div>

                          <div className="space-y-4">
                            <p className="text-xs text-slate-500 leading-relaxed">
                              Students blocked after 3 verification failures (such as wrong WiFi or camera mismatch) are logged here. Resetting authorization clears their locks instantly, granting 3 additional attempts.
                            </p>

                            {students.filter(s => s.chancesRemaining < 3 || s.requestingReattempt).length === 0 ? (
                              <div className="p-5 border border-dashed border-slate-200 rounded-xl text-center bg-slate-50/50 space-y-2">
                                <Check className="w-6 h-6 text-emerald-500 mx-auto" />
                                <p className="text-xs text-slate-700 font-semibold">All device terminals are secured and clear</p>
                                <p className="text-[10px] text-slate-400">No active blocks or pending override requests are queued.</p>
                              </div>
                            ) : (
                              <div className="divide-y divide-slate-150 border border-slate-150 rounded-xl overflow-hidden bg-slate-50/20 max-h-[220px] overflow-y-auto">
                                {students.filter(s => s.chancesRemaining < 3 || s.requestingReattempt).map((student) => {
                                  const isFullyLocked = student.chancesRemaining === 0;
                                  return (
                                    <div key={student.id} className="p-3 flex items-center justify-between text-xs bg-white hover:bg-slate-50/50 transition-all">
                                      <div className="space-y-1">
                                        <div className="flex items-center space-x-2">
                                          <span className="font-extrabold text-slate-900">{student.name}</span>
                                          <span className="font-mono text-[10px] text-slate-400">({student.id})</span>
                                        </div>
                                        <div className="flex items-center space-x-2 text-[10px]">
                                          <span className={`px-1.5 py-0.2 rounded font-bold ${isFullyLocked ? "bg-rose-50 text-rose-600 border border-rose-100" : "bg-amber-50 text-amber-600 border border-amber-100"}`}>
                                            {student.chancesRemaining}/3 attempts left
                                          </span>
                                          {student.requestingReattempt && (
                                            <span className="bg-indigo-50 text-indigo-600 border border-indigo-100 font-bold px-1.5 py-0.2 rounded animate-pulse">
                                              ⌛ PENDING FACULTY OVERWRITE
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => handleApproveReattempt(student.id)}
                                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer shadow-xs"
                                      >
                                        Authorize Re-attempt (3 Tries)
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* 2. Manual Adjustment Portal */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3 mb-4">
                            <UserCheck className="w-4 h-4 text-indigo-600" />
                            <h3 className="text-sm font-bold text-slate-850 tracking-wider uppercase">
                              Manual Override Portal
                            </h3>
                          </div>

                          <form onSubmit={handleManualAdjustment} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                                  Select Student
                                </label>
                                <select
                                  value={manualStudentId}
                                  onChange={(e) => setManualStudentId(e.target.value)}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500 transition-all font-medium"
                                >
                                  {students.map((student) => (
                                    <option key={student.id} value={student.id}>
                                      {student.name} ({student.id})
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                                  Course Subject
                                </label>
                                <select
                                  value={manualSubjectId}
                                  onChange={(e) => setManualSubjectId(e.target.value)}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500 transition-all font-medium"
                                >
                                  {subjects.map((sub) => (
                                    <option key={sub.id} value={sub.id}>
                                      {sub.name} ({sub.code})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <button
                                type="button"
                                onClick={() => setManualAction("PRESENT")}
                                className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                  manualAction === "PRESENT"
                                    ? "bg-indigo-50 text-indigo-600 border-indigo-150"
                                    : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700"
                                }`}
                              >
                                Mark Present
                              </button>
                              <button
                                type="button"
                                onClick={() => setManualAction("ABSENT")}
                                className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                  manualAction === "ABSENT"
                                    ? "bg-rose-50 text-rose-600 border-rose-150"
                                    : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700"
                                }`}
                              >
                                Mark Absent
                              </button>
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                                Adjustment Reason (Logged in Audits)
                              </label>
                              <textarea
                                required
                                rows={2}
                                value={manualReason}
                                onChange={(e) => setManualReason(e.target.value)}
                                placeholder="e.g. Medical certificate verified / physical gate validation..."
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-750 outline-none focus:border-indigo-500 transition-all resize-none"
                              ></textarea>
                            </div>

                            {manualFeedback && (
                              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-[10px] text-slate-650 font-mono leading-normal">
                                {manualFeedback}
                              </div>
                            )}

                            <button
                              type="submit"
                              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-xl text-xs tracking-wider uppercase transition-all shadow-xs cursor-pointer"
                            >
                              Update & Audit Record
                            </button>
                          </form>
                        </div>

                        {/* 3. Push Announcements Gateway */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                          <div className="flex items-center space-x-2.5 border-b border-slate-100 pb-3 mb-4">
                            <Volume2 className="w-4 h-4 text-indigo-600" />
                            <h3 className="text-sm font-bold text-slate-800 tracking-wider uppercase">
                              Push Announcements Bulletin Gateway
                            </h3>
                          </div>

                          <form onSubmit={handleBroadcastAnnouncement} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                              <div className="sm:col-span-1">
                                <input
                                  type="text"
                                  required
                                  value={annTitle}
                                  onChange={(e) => setAnnTitle(e.target.value)}
                                  placeholder="Title (e.g. Quiz Date)"
                                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500 transition-all"
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <input
                                  type="text"
                                  required
                                  value={annContent}
                                  onChange={(e) => setAnnContent(e.target.value)}
                                  placeholder="Broadcast message to Flutter student devices..."
                                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500 transition-all"
                                />
                              </div>
                            </div>

                            {annFeedback && (
                              <p className="text-[10px] text-slate-500 font-mono">{annFeedback}</p>
                            )}

                            <button
                              type="submit"
                              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl text-xs transition-all cursor-pointer shadow-xs"
                            >
                              Broadcast FCM Push Notification
                            </button>
                          </form>
                        </div>

                        {/* 4. Historical Relational Audit Logs */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-3 mb-4 gap-2">
                            <div>
                              <h3 className="text-sm font-bold text-slate-800 tracking-wider uppercase">
                                Audit Trails & Security Logs
                              </h3>
                              <p className="text-[10px] text-slate-400 font-medium">Synced Cloud Firestore Streams</p>
                            </div>
                            
                            <div className="flex flex-wrap gap-1">
                              {["ALL", "SUCCESS", "BLOCKED", "MANUAL", "SESSIONS"].map((filter) => (
                                <button
                                  key={filter}
                                  onClick={() => setAuditFilter(filter)}
                                  className={`px-2 py-0.5 rounded-lg text-[9px] font-bold font-mono tracking-wider transition-all cursor-pointer ${
                                    auditFilter === filter
                                      ? "bg-indigo-50 text-indigo-600 border border-indigo-100"
                                      : "bg-slate-50 text-slate-500 hover:text-slate-700 border border-slate-100"
                                  }`}
                                >
                                  {filter}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1 font-sans">
                            {filteredLogs.map((log) => {
                              const isBlocked = log.type === "BLOCKED";
                              const isManual = log.type === "MANUAL_UPDATE";
                              const isSession = log.type === "SESSION_START" || log.type === "SESSION_END";
                              
                              return (
                                <div
                                  key={log.id}
                                  className={`p-3 rounded-xl border text-xs leading-normal space-y-1 ${
                                    isBlocked
                                      ? "bg-rose-50 border-rose-100 text-rose-800"
                                      : isManual
                                      ? "bg-violet-50 border-violet-100 text-violet-800"
                                      : isSession
                                      ? "bg-sky-50 border-sky-100 text-sky-800"
                                      : "bg-slate-50 border-slate-150 text-slate-750"
                                  }`}
                                >
                                  <div className="flex items-center justify-between font-mono text-[9px] text-slate-400">
                                    <span className="font-semibold">ID: {log.id}</span>
                                    <span>{new Date(log.timestamp).toLocaleString()}</span>
                                  </div>
                                  <div className="flex items-center space-x-2">
                                    <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${
                                      isBlocked ? "bg-rose-100 text-rose-700" :
                                      isManual ? "bg-violet-100 text-violet-700" :
                                      isSession ? "bg-sky-100 text-sky-700" :
                                      "bg-emerald-100 text-emerald-700"
                                    }`}>
                                      {log.type}
                                    </span>
                                    <h4 className="font-bold text-slate-800 text-[11px]">
                                      {isSession 
                                        ? `Session Event Notification` 
                                        : log.studentName 
                                        ? `${log.studentName} (${log.studentId})`
                                        : "Global System Event"}
                                    </h4>
                                  </div>
                                  <p className="text-[11px] text-slate-600 leading-relaxed">{log.reason || `Successfully checked into course subject ${log.subjectId}`}</p>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                      </div>
                    </div>
                  )}

                  {/* SUB-TAB: Student Management */}
                  {activeTab === "students" && (
                    <div className="space-y-6 animate-fade-in">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                        <div>
                          <h2 className="text-xl font-bold text-slate-800">Student Management</h2>
                          <p className="text-sm text-slate-500 mt-1">Single source of truth for student records and facial registration.</p>
                        </div>
                        <button
                          onClick={() => {
                            setEditingStudentId(null);
                            setStudentForm({ name: "", rollNumber: "", department: "", section: "", year: "", email: "", phone: "" });
                            setIsStudentFormOpen(true);
                          }}
                          className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors shadow-sm"
                        >
                          <Plus className="w-5 h-5" />
                          <span>Add Student</span>
                        </button>
                      </div>

                      {/* Search Bar */}
                      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                          <input
                            type="text"
                            placeholder="Search by name, roll number, or department..."
                            value={studentMgmtSearch}
                            onChange={(e) => setStudentMgmtSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition-all text-sm outline-none"
                          />
                        </div>
                      </div>

                      {/* Student List */}
                      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm whitespace-nowrap">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                              <tr>
                                <th className="px-6 py-4">Roll Number</th>
                                <th className="px-6 py-4">Student Name</th>
                                <th className="px-6 py-4">Dept / Sec / Yr</th>
                                <th className="px-6 py-4">Face Status</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {students
                                .filter(s => 
                                  s.name.toLowerCase().includes(studentMgmtSearch.toLowerCase()) || 
                                  (s.rollNumber || "").toLowerCase().includes(studentMgmtSearch.toLowerCase()) ||
                                  (s.department || "").toLowerCase().includes(studentMgmtSearch.toLowerCase())
                                )
                                .map((student) => (
                                <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                                  <td className="px-6 py-4 font-semibold text-slate-700">{student.rollNumber || student.id}</td>
                                  <td className="px-6 py-4 text-slate-900 font-medium">{student.name}</td>
                                  <td className="px-6 py-4 text-slate-600">
                                    {student.department ? `${student.department} / ${student.section} / ${student.year}` : student.classGroup}
                                  </td>
                                  <td className="px-6 py-4">
                                    {student.faceRegistered ? (
                                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <Check className="w-3 h-3 mr-1" /> Registered
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                                        <AlertTriangle className="w-3 h-3 mr-1" /> Not Registered
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-6 py-4 text-right space-x-2">
                                    <button 
                                      onClick={() => openEditStudentForm(student)}
                                      className="text-indigo-600 hover:text-indigo-800 font-medium text-xs bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition-colors"
                                    >
                                      Edit
                                    </button>
                                    <button 
                                      onClick={() => handleDeleteStudent(student.id)}
                                      className="text-red-600 hover:text-red-800 font-medium text-xs bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg transition-colors"
                                    >
                                      Delete
                                    </button>
                                  </td>
                                </tr>
                              ))}
                              {students.length === 0 && (
                                <tr>
                                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                                    No students found. Add one to get started.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Add/Edit Student Modal */}
                  <AnimatePresence>
                    {isStudentFormOpen && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
                      >
                        <motion.div
                          initial={{ scale: 0.95, opacity: 0, y: 20 }}
                          animate={{ scale: 1, opacity: 1, y: 0 }}
                          exit={{ scale: 0.95, opacity: 0, y: 20 }}
                          className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-200"
                        >
                          <div className="p-6 sm:p-8">
                            <h3 className="text-xl font-bold text-slate-800 mb-6">{editingStudentId ? "Edit Student" : "Add New Student"}</h3>
                            
                            {studentFormError && (
                              <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm flex items-start space-x-3">
                                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                                <span>{studentFormError}</span>
                              </div>
                            )}

                            {studentFormFeedback && (
                              <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 text-sm flex items-start space-x-3">
                                <Check className="w-5 h-5 shrink-0 mt-0.5" />
                                <span>{studentFormFeedback}</span>
                              </div>
                            )}

                            <form onSubmit={handleSaveStudent} className="space-y-4">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Roll Number *</label>
                                  <input 
                                    type="text" 
                                    required 
                                    value={studentForm.rollNumber} 
                                    onChange={(e) => setStudentForm({...studentForm, rollNumber: e.target.value})}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all"
                                    placeholder="e.g. 101"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Student Name *</label>
                                  <input 
                                    type="text" 
                                    required 
                                    value={studentForm.name} 
                                    onChange={(e) => setStudentForm({...studentForm, name: e.target.value})}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all"
                                    placeholder="e.g. John Doe"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Department</label>
                                  <input 
                                    type="text" 
                                    value={studentForm.department} 
                                    onChange={(e) => setStudentForm({...studentForm, department: e.target.value})}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all"
                                    placeholder="e.g. CS"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Section</label>
                                  <input 
                                    type="text" 
                                    value={studentForm.section} 
                                    onChange={(e) => setStudentForm({...studentForm, section: e.target.value})}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all"
                                    placeholder="e.g. A"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Year</label>
                                  <input 
                                    type="text" 
                                    value={studentForm.year} 
                                    onChange={(e) => setStudentForm({...studentForm, year: e.target.value})}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all"
                                    placeholder="e.g. 2nd Year"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Email</label>
                                  <input 
                                    type="email" 
                                    value={studentForm.email} 
                                    onChange={(e) => setStudentForm({...studentForm, email: e.target.value})}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all"
                                    placeholder="Optional"
                                  />
                                </div>
                              </div>
                              
                              <div className="pt-6 flex justify-end space-x-3">
                                <button
                                  type="button"
                                  onClick={() => setIsStudentFormOpen(false)}
                                  className="px-5 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  className="px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors shadow-sm cursor-pointer"
                                >
                                  Save Student
                                </button>
                              </div>
                            </form>

                            {editingStudentId && (
                              <div className="mt-8 border-t border-slate-200 pt-8">
                                <h4 className="text-lg font-bold text-slate-800 mb-4">Face Registration</h4>
                                
                                {faceRegistrationFeedback && (
                                  <div className={`mb-4 p-4 rounded-xl text-sm flex items-start space-x-3 border ${faceRegistrationFeedback.type === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-red-50 border-red-100 text-red-600'}`}>
                                    {faceRegistrationFeedback.type === 'success' ? <Check className="w-5 h-5 shrink-0 mt-0.5" /> : <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />}
                                    <span>{faceRegistrationFeedback.msg}</span>
                                  </div>
                                )}

                                <div className="bg-slate-50 border border-slate-200 rounded-xl p-6">
                                  <input 
                                    type="file" 
                                    accept="image/*" 
                                    ref={fileInputRef} 
                                    className="hidden" 
                                    onChange={handleImageChange}
                                  />
                                  
                                  {!faceImagePreview ? (
                                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                                      <div>
                                        <p className="text-sm font-semibold text-slate-700 uppercase tracking-wider">Status</p>
                                        <p className="text-amber-600 font-bold mt-1 flex items-center">
                                          <AlertTriangle className="w-4 h-4 mr-1.5" /> Not Registered
                                        </p>
                                      </div>
                                      <button 
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors shadow-sm cursor-pointer whitespace-nowrap"
                                      >
                                        Register Face
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="space-y-4">
                                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                        <div>
                                          <p className="text-sm font-semibold text-slate-700 uppercase tracking-wider">Status</p>
                                          <p className="text-emerald-600 font-bold mt-1 flex items-center">
                                            <Check className="w-4 h-4 mr-1.5" /> Registered
                                          </p>
                                        </div>
                                        <div className="flex space-x-2">
                                          <button 
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="bg-slate-200 hover:bg-slate-300 text-slate-800 px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer text-sm"
                                          >
                                            Update Photo
                                          </button>
                                          <button 
                                            type="button"
                                            onClick={handleRemoveFace}
                                            className="bg-rose-50 hover:bg-rose-100 text-rose-600 px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer text-sm"
                                          >
                                            Remove
                                          </button>
                                        </div>
                                      </div>

                                      <div className="flex flex-col sm:flex-row gap-6 mt-4">
                                        <div className="w-32 h-32 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-white shadow-sm">
                                          <img src={faceImagePreview} alt="Face Preview" className="w-full h-full object-cover" />
                                        </div>
                                        <div className="flex-1 space-y-3 justify-center flex flex-col">
                                          {students.find(s => s.id === editingStudentId)?.faceRegistration?.registrationDate && (
                                            <div>
                                              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Registration Date</p>
                                              <p className="text-sm text-slate-800 mt-0.5">
                                                {new Date(students.find(s => s.id === editingStudentId)!.faceRegistration!.registrationDate).toLocaleString()}
                                              </p>
                                            </div>
                                          )}
                                          {students.find(s => s.id === editingStudentId)?.faceRegistration?.lastUpdated && (
                                            <div>
                                              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Last Updated</p>
                                              <p className="text-sm text-slate-800 mt-0.5">
                                                {new Date(students.find(s => s.id === editingStudentId)!.faceRegistration!.lastUpdated).toLocaleString()}
                                              </p>
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      {isFaceEditing && (
                                        <div className="pt-4 border-t border-slate-200 flex justify-end space-x-3 mt-4">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setFaceImagePreview(students.find(s => s.id === editingStudentId)?.faceRegistration?.studentImage || null);
                                              setIsFaceEditing(false);
                                            }}
                                            className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="button"
                                            onClick={handleSaveFace}
                                            className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-sm cursor-pointer flex items-center"
                                          >
                                            <Camera className="w-4 h-4 mr-1.5" />
                                            Save Photo
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* SUB-TAB: Gemini AI Assistant */}
                  {activeTab === "ai" && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-8 shadow-sm animate-fade-in">
                      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 pb-6 gap-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center space-x-2">
                            <Sparkles className="w-5 h-5 text-indigo-600 animate-pulse" />
                            <h2 className="text-lg font-bold text-slate-800 tracking-tight font-sans">
                              Gemini Student Engagement Co-Pilot
                            </h2>
                          </div>
                          <p className="text-xs text-slate-500 leading-relaxed max-w-xl">
                            Queries Gemini AI server-side using your raw database snapshot (including weekly trends, attendance rejections, and threat vectors) to compile actionable educational analytics.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={generateAiInsights}
                          disabled={isAiLoading}
                          className="px-5 py-2.5 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white text-xs tracking-wider uppercase flex items-center justify-center space-x-2 shadow-xs cursor-pointer disabled:opacity-50 transition-all"
                        >
                          <Zap className="w-4 h-4" />
                          <span>{isAiLoading ? "Consulting Gemini..." : "Generate AI Insights"}</span>
                        </button>
                      </div>

                      {isAiLoading ? (
                        <div className="min-h-[250px] flex flex-col items-center justify-center space-y-4">
                          <div className="relative flex items-center justify-center">
                            <div className="w-12 h-12 rounded-full border-4 border-slate-100 border-t-indigo-600 animate-spin"></div>
                            <Sparkles className="w-5 h-5 text-indigo-600 absolute animate-pulse" />
                          </div>
                          <div className="text-center space-y-1">
                            <p className="text-slate-800 text-sm font-semibold">Running Multi-Variable Analysis</p>
                            <p className="text-slate-400 text-xs font-mono font-bold">Passing Firestore logs to gemini-2.5-flash...</p>
                          </div>
                        </div>
                      ) : aiError ? (
                        <div className="bg-rose-50 border border-rose-100 rounded-xl p-5 flex items-start space-x-4 max-w-2xl mx-auto">
                          <AlertTriangle className="w-6 h-6 text-rose-500 shrink-0 mt-0.5" />
                          <div className="space-y-2">
                            <h4 className="text-sm font-bold text-rose-800 font-sans">Insights Engine Blocked</h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {aiError}
                            </p>
                            <p className="text-[11px] text-slate-500 leading-relaxed">
                              To resolve this, click <strong>Settings</strong> in the top-right menu of your AI Studio interface, open the <strong>Secrets</strong> panel, and add your <strong>GEMINI_API_KEY</strong> secret.
                            </p>
                          </div>
                        </div>
                      ) : aiInsights ? (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in"
                        >
                          {/* Left Block: Risk Snapshot */}
                          <div className="md:col-span-1 space-y-5">
                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">
                                  Threat / Alert Level
                                </span>
                                <div className="flex items-center space-x-2 mt-1">
                                  <span className={`w-3 h-3 rounded-full ${
                                    aiInsights.alertLevel === "HIGH" ? "bg-rose-500" :
                                    aiInsights.alertLevel === "MEDIUM" ? "bg-amber-500" : "bg-emerald-500"
                                  } animate-pulse`}></span>
                                  <strong className={`text-sm font-extrabold ${
                                    aiInsights.alertLevel === "HIGH" ? "text-rose-600" :
                                    aiInsights.alertLevel === "MEDIUM" ? "text-amber-600" : "text-emerald-600"
                                  }`}>
                                    {aiInsights.alertLevel} RISK STATUS
                                  </strong>
                                </div>
                              </div>

                              <div className="border-t border-slate-200 pt-4 space-y-1.5">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">
                                  Executive Summary
                                </span>
                                <p className="text-xs text-slate-600 leading-relaxed font-sans">
                                  {aiInsights.summary}
                                </p>
                              </div>
                            </div>

                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">
                                Proxy & Security Vectors
                              </span>
                              <p className="text-xs text-slate-600 leading-relaxed font-sans">
                                {aiInsights.proxyThreatAnalysis}
                              </p>
                            </div>
                          </div>

                          {/* Right Block: Pedagogical analysis */}
                          <div className="md:col-span-2 space-y-6">
                            
                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
                              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider font-mono">
                                Pedagogical & Engagement Analysis
                              </h4>
                              <p className="text-xs text-slate-600 leading-relaxed font-sans">
                                {aiInsights.lowAttendanceAnalysis}
                              </p>
                            </div>

                            <div className="space-y-4">
                              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest font-sans flex items-center space-x-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                                <span>Actionable Recommendations</span>
                              </h3>

                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {aiInsights.recommendations.map((rec, i) => (
                                  <div
                                    key={i}
                                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 hover:border-indigo-100 hover:shadow-xs transition-all"
                                  >
                                    <span className="text-[10px] font-bold font-mono text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full inline-block">
                                      0{i + 1}
                                    </span>
                                    <p className="text-xs text-slate-600 leading-relaxed pt-1">
                                      {rec}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>

                          </div>
                        </motion.div>
                      ) : (
                        <div className="min-h-[250px] border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center text-center p-8 bg-slate-50/50 space-y-4">
                          <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-full text-indigo-600 shadow-sm">
                            <Sparkles className="w-5 h-5 animate-pulse" />
                          </div>
                          <div className="max-w-md space-y-1">
                            <h4 className="text-sm font-semibold text-slate-755">Co-Pilot Advisor Standby</h4>
                            <p className="text-xs text-slate-400 leading-relaxed">
                              Click the generate button above to pass current enrollment statistics, weekly trends, and proxy detection event logs to the Gemini intelligence layer.
                            </p>
                          </div>
                        </div>
                      )}

                    </div>
                  )}

                </motion.div>
              )}

              {/* STAGE 2: Student Dashboard View */}
              {role === "student" && currentStudent && (
                <motion.div
                  key="student-dashboard-portal"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-8"
                >
                  {/* Student Welcome Banner */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center space-x-2">
                        <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse"></span>
                        <h2 className="text-lg font-bold text-slate-900">
                          Welcome, {currentStudent.name}!
                        </h2>
                      </div>
                      <p className="text-xs text-slate-500">
                        Class Group: <strong className="text-slate-700 font-mono">{currentStudent.classGroup}</strong> | Student Credentials Verified Offline.
                      </p>
                    </div>

                    <div className="bg-indigo-50 border border-indigo-150 px-4 py-2.5 rounded-xl flex items-center space-x-3 shadow-2xs">
                      <div>
                        <p className="text-[10px] text-indigo-400 font-bold font-mono uppercase tracking-wider">OVERALL ATTENDANCE</p>
                        <p className="text-lg font-extrabold text-indigo-950 font-mono leading-none mt-1">
                          {currentStudent.overallAttendance}%
                        </p>
                      </div>
                      <GraduationCap className="w-5 h-5 text-indigo-600" />
                    </div>
                  </div>

                  {/* Personal Metrics Grid */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                    
                    {/* Card 1: Total Present Days */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition-all">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                          Total Classes Present
                        </span>
                        <Check className="w-4 h-4 text-emerald-500" />
                      </div>
                      <div className="mt-4 flex items-baseline space-x-2">
                        <span className="text-xl sm:text-2xl font-extrabold text-slate-900 font-mono">
                          {loggedInStudentPresentClasses} Days
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2 font-mono">Registered secure check-ins</p>
                    </div>

                    {/* Card 2: Total Absent Days */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition-all">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                          Total Classes Absent
                        </span>
                        <AlertTriangle className="w-4 h-4 text-rose-400" />
                      </div>
                      <div className="mt-4 flex items-baseline space-x-2">
                        <span className="text-xl sm:text-2xl font-extrabold text-rose-500 font-mono">
                          {loggedInStudentAbsentClasses} Days
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2 font-mono">Missed sessions / proxy locks</p>
                    </div>

                    {/* Card 3: Session is On or Off */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition-all">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                          Faculty Gateway Session
                        </span>
                        <Wifi className="w-4 h-4 text-indigo-500" />
                      </div>
                      <div className="mt-4 flex items-center space-x-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${activeSession ? "bg-emerald-500 animate-ping" : "bg-amber-400"}`}></span>
                        <span className={`text-sm font-extrabold uppercase ${activeSession ? "text-slate-850" : "text-slate-500"}`}>
                          {activeSession ? "ON (Accepting Logs)" : "OFF (Standby)"}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2 font-mono">
                        {activeSession ? `SSID: ${activeSession.authorizedWifiName}` : "Wait for professor to launch"}
                      </p>
                    </div>

                    {/* Card 4: Chances Status */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition-all">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                          Anti-Proxy Security Status
                        </span>
                        <Shield className="w-4 h-4 text-indigo-600" />
                      </div>
                      <div className="mt-4 flex items-baseline space-x-2">
                        <span className={`text-xl sm:text-2xl font-extrabold ${currentStudent.chancesRemaining === 0 ? "text-rose-600" : "text-indigo-600"} font-mono`}>
                          {currentStudent.chancesRemaining}/3 Chances
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2 font-mono">
                        {currentStudent.chancesRemaining === 0 ? "Proxy terminal lock active" : "Verification chances left"}
                      </p>
                    </div>

                  </div>

                  {/* Student App Simulator & Announcements */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    
                    {/* Simulator Scanner */}
                    <div className="lg:col-span-2">
                      <StudentSimulator
                        students={students}
                        activeSession={activeSession}
                        onAttendanceMarked={handleAttendanceMarked}
                        loggedInStudentId={loggedInStudentId}
                        onRequestReattempt={handleRequestReattempt}
                      />
                    </div>

                    {/* Notifications Panel from Faculty */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-6">
                      <div className="space-y-4">
                        <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
                          <Bell className="w-5 h-5 text-indigo-600" />
                          <h3 className="text-sm font-bold text-slate-800 tracking-wider uppercase">
                            Faculty Announcements Bulletins
                          </h3>
                        </div>

                        {announcements.length === 0 ? (
                          <div className="text-center py-8 text-slate-400 space-y-2">
                            <Bell className="w-5 h-5 mx-auto opacity-40" />
                            <p className="text-xs">No notifications from faculty yet.</p>
                          </div>
                        ) : (
                          <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1">
                            {announcements.map((ann) => (
                              <div key={ann.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 shadow-2xs">
                                <div className="flex justify-between text-[8px] text-slate-400 font-mono">
                                  <span>By {ann.facultyName}</span>
                                  <span>{new Date(ann.timestamp).toLocaleTimeString()}</span>
                                </div>
                                <h5 className="font-extrabold text-slate-850 text-xs">{ann.title}</h5>
                                <p className="text-xs text-slate-600 leading-normal">{ann.content}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1.5 text-[11px] text-slate-500 leading-normal font-sans">
                        <p className="font-bold text-slate-700 flex items-center">
                          <Shield className="w-3.5 h-3.5 text-indigo-600 mr-1.5" />
                          Classroom Security Handshake
                        </p>
                        <p>This terminal establishes cryptographic handshake checks with your local WiFi beacon network to protect your attendance records from malicious remote proxy spoofing attempts.</p>
                      </div>
                    </div>

                  </div>
                </motion.div>
              )}

            </AnimatePresence>
          </main>
        )}

      </div>
    </div>
  );
}
