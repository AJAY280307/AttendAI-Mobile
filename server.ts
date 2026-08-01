import express from "express";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini SDK securely on the server-side
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  } catch (err) {
    console.error("Failed to initialize Gemini SDK:", err);
  }
}

// ----------------- Mock Database / In-Memory State -----------------

import { initialStudents, initialSubjects, initialAuditLogs, initialEngagementMetrics, initialAnnouncements, initialAuthorizedWifis } from "./src/mockData.js";

// Registered students
interface Student {
  id: string;
  name: string;
  classGroup: string;
  overallAttendance: number; // Percentage
  checkedInSession: boolean;
  attendanceRecords: { [subjectId: string]: number }; // Subject: PresentCount
  totalClasses: number;
  chancesRemaining: number;
  requestingReattempt: boolean;
}

let students: Student[] = [...initialStudents];

// Subjects list
let subjects = [...initialSubjects];

// Active sessions
interface Session {
  id: string;
  subjectId: string;
  facultyId: string;
  startTime: string;
  endTime: string | null;
  status: "active" | "ended";
  authorizedWifiName: string;
  activeStudentsPresent: string[]; // IDs
}

let activeSession: Session | null = null;

// Audit and Attendance Logs
interface AuditLog {
  id: string;
  timestamp: string;
  type: "SUCCESS" | "BLOCKED" | "MANUAL_UPDATE" | "SESSION_START" | "SESSION_END";
  studentId?: string;
  studentName?: string;
  subjectId?: string;
  facultyId?: string;
  reason?: string;
  verificationLayer?: string; // Wifi, Face, Blink, etc.
}

let auditLogs: AuditLog[] = [...initialAuditLogs as AuditLog[]];

// Seeded analytics data for charts over last 7 days
const engagementMetrics = { ...initialEngagementMetrics };

// Simulated announcements
interface Announcement {
  id: string;
  timestamp: string;
  facultyName: string;
  title: string;
  content: string;
}

let announcements: Announcement[] = [...initialAnnouncements];

interface AuthorizedWifi {
  id: string;
  friendlyName: string;
  ssid: string;
  bssid: string;
  createdAt: string;
}
let authorizedWifis: AuthorizedWifi[] = [...initialAuthorizedWifis];

// ----------------- API Endpoints -----------------

// Retrieve all system state
app.get("/api/data", (req, res) => {
  res.json({
    students,
    subjects,
    activeSession,
    auditLogs,
    engagementMetrics,
    announcements,
    authorizedWifis
  });
});

// ----------------- WiFi API Endpoints -----------------

app.post("/api/wifis/add", (req, res) => {
  const { friendlyName, ssid, bssid } = req.body;
  if (!friendlyName || !ssid || !bssid) {
    return res.status(400).json({ error: "Missing required fields." });
  }

  const isDuplicate = authorizedWifis.some(w => w.ssid === ssid && w.bssid === bssid);
  if (isDuplicate) {
    return res.status(400).json({ error: "This WiFi network has already been authorized." });
  }

  const newWifi: AuthorizedWifi = {
    id: "WIFI" + Math.floor(1000 + Math.random() * 9000),
    friendlyName,
    ssid,
    bssid,
    createdAt: new Date().toISOString()
  };

  authorizedWifis.push(newWifi);
  res.json({ authorizedWifis });
});

app.post("/api/wifis/update", (req, res) => {
  const { id, friendlyName } = req.body;
  const wifi = authorizedWifis.find(w => w.id === id);
  if (!wifi) return res.status(404).json({ error: "WiFi not found." });

  wifi.friendlyName = friendlyName;
  res.json({ authorizedWifis });
});

app.post("/api/wifis/delete", (req, res) => {
  const { id } = req.body;
  authorizedWifis = authorizedWifis.filter(w => w.id !== id);
  res.json({ authorizedWifis });
});

// Start an attendance session
app.post("/api/sessions/start", (req, res) => {
  const { subjectId, wifiName } = req.body;
  if (!subjectId) {
    return res.status(400).json({ error: "Subject ID is required" });
  }

  // If there's an active session, end it first
  if (activeSession) {
    activeSession.status = "ended";
    activeSession.endTime = new Date().toISOString();
  }

  // Create new session
  activeSession = {
    id: "SESS" + Math.floor(1000 + Math.random() * 9000),
    subjectId,
    facultyId: "F101", // Representing current faculty
    startTime: new Date().toISOString(),
    endTime: null,
    status: "active",
    authorizedWifiName: wifiName || "College-Academic-Secure",
    activeStudentsPresent: []
  };

  // Reset checkedInSession flag for all students
  students.forEach(s => s.checkedInSession = false);

  // Log session start
  const log: AuditLog = {
    id: "L" + Math.floor(1000 + Math.random() * 9000),
    timestamp: new Date().toISOString(),
    type: "SESSION_START",
    subjectId,
    facultyId: "F101",
    reason: `New session started for subject ${subjectId} under WiFi: ${activeSession.authorizedWifiName}`
  };
  auditLogs.unshift(log);

  res.json({ activeSession, log });
});

// End an attendance session
app.post("/api/sessions/end", (req, res) => {
  if (!activeSession) {
    return res.status(400).json({ error: "No active session to end" });
  }

  activeSession.status = "ended";
  activeSession.endTime = new Date().toISOString();

  // Log session end
  const log: AuditLog = {
    id: "L" + Math.floor(1000 + Math.random() * 9000),
    timestamp: new Date().toISOString(),
    type: "SESSION_END",
    subjectId: activeSession.subjectId,
    facultyId: "F101",
    reason: `Session ${activeSession.id} ended manually by faculty`
  };
  auditLogs.unshift(log);

  const closedSession = activeSession;
  activeSession = null;

  res.json({ closedSession, log });
});

// Student marks attendance
app.post("/api/attendance/mark", (req, res) => {
  const { studentId, wifiConnected, faceDetected, blinkDetected, bypassChecks } = req.body;

  if (!studentId) {
    return res.status(400).json({ error: "Student ID is required" });
  }

  if (!activeSession) {
    return res.status(400).json({ error: "No active attendance session is running." });
  }

  const student = students.find(s => s.id === studentId);
  if (!student) {
    return res.status(404).json({ error: "Student not found" });
  }

  // Check if already checked in
  if (student.checkedInSession || activeSession.activeStudentsPresent.includes(studentId)) {
    return res.status(400).json({ error: "Attendance has already been recorded for this session." });
  }

  // Check if student has remaining chances
  if (student.chancesRemaining !== undefined && student.chancesRemaining <= 0) {
    return res.status(400).json({ 
      error: "You have used all 3 chances to mark attendance. Please request re-attempt approval from your faculty.",
      chancesRemaining: 0,
      student
    });
  }

  // Standard verification checks unless explicitly bypassed for simulation demo
  if (!bypassChecks) {
    // 1. Wifi check
    if (!wifiConnected) {
      student.chancesRemaining = Math.max(0, student.chancesRemaining - 1);
      const log: AuditLog = {
        id: "L" + Math.floor(1000 + Math.random() * 9000),
        timestamp: new Date().toISOString(),
        type: "BLOCKED",
        studentId,
        studentName: student.name,
        subjectId: activeSession.subjectId,
        verificationLayer: "College WiFi",
        reason: `WiFi verification failed (Not connected to authorized WiFi '${activeSession.authorizedWifiName}'). Remaining chances: ${student.chancesRemaining}/3`
      };
      auditLogs.unshift(log);
      return res.status(400).json({ 
        error: `WiFi Verification Failed. Please connect to authorized campus WiFi. Remaining chances: ${student.chancesRemaining}/3`, 
        chancesRemaining: student.chancesRemaining,
        student,
        log 
      });
    }

    // 2. Face Detection check
    if (!faceDetected) {
      student.chancesRemaining = Math.max(0, student.chancesRemaining - 1);
      const log: AuditLog = {
        id: "L" + Math.floor(1000 + Math.random() * 9000),
        timestamp: new Date().toISOString(),
        type: "BLOCKED",
        studentId,
        studentName: student.name,
        subjectId: activeSession.subjectId,
        verificationLayer: "Google ML Kit Face Detection",
        reason: `Face detection failed or multiple faces detected inside camera frame. Remaining chances: ${student.chancesRemaining}/3`
      };
      auditLogs.unshift(log);
      return res.status(400).json({ 
        error: `Face Detection Failed. Ensure a single face is clearly visible. Remaining chances: ${student.chancesRemaining}/3`, 
        chancesRemaining: student.chancesRemaining,
        student,
        log 
      });
    }

    // 3. Blink Liveness check
    if (!blinkDetected) {
      student.chancesRemaining = Math.max(0, student.chancesRemaining - 1);
      const log: AuditLog = {
        id: "L" + Math.floor(1000 + Math.random() * 9000),
        timestamp: new Date().toISOString(),
        type: "BLOCKED",
        studentId,
        studentName: student.name,
        subjectId: activeSession.subjectId,
        verificationLayer: "Google ML Kit Blink Detection",
        reason: `Liveness verification failed: Blink signature was not captured. Remaining chances: ${student.chancesRemaining}/3`
      };
      auditLogs.unshift(log);
      return res.status(400).json({ 
        error: `Liveness verification failed. Blink when prompted by the app. Remaining chances: ${student.chancesRemaining}/3`, 
        chancesRemaining: student.chancesRemaining,
        student,
        log 
      });
    }
  }

  // Record successful attendance
  student.checkedInSession = true;
  student.chancesRemaining = 3; // Reset for next session/subject
  student.requestingReattempt = false;
  activeSession.activeStudentsPresent.push(studentId);

  // Update overall attendance metrics
  student.totalClasses += 1;
  if (!student.attendanceRecords[activeSession.subjectId]) {
    student.attendanceRecords[activeSession.subjectId] = 0;
  }
  student.attendanceRecords[activeSession.subjectId] += 1;

  // Recalculate student overall percentage
  let presentSum = 0;
  Object.values(student.attendanceRecords).forEach(val => {
    presentSum += val;
  });
  student.overallAttendance = Math.round((presentSum / student.totalClasses) * 100);

  // Log successful attendance
  const log: AuditLog = {
    id: "L" + Math.floor(1000 + Math.random() * 9000),
    timestamp: new Date().toISOString(),
    type: "SUCCESS",
    studentId,
    studentName: student.name,
    subjectId: activeSession.subjectId,
    verificationLayer: bypassChecks ? "All checks bypassed (Simulated Admin)" : "WiFi, Face, & Blink Verification Passed"
  };
  auditLogs.unshift(log);

  // Dynamic live metric update
  const index = engagementMetrics.dailyTrends.length - 1;
  if (index >= 0) {
    engagementMetrics.dailyTrends[index].actual += 1;
    const totalExp = engagementMetrics.dailyTrends[index].expected || 6;
    engagementMetrics.dailyTrends[index].attendanceRate = Math.round((engagementMetrics.dailyTrends[index].actual / totalExp) * 100);
  }

  res.json({ student, activeSession, log });
});

// Manual attendance update by Faculty
app.post("/api/attendance/manual", (req, res) => {
  const { studentId, subjectId, action, reason } = req.body;

  if (!studentId || !subjectId || !action || !reason) {
    return res.status(400).json({ error: "Missing required fields (studentId, subjectId, action, reason)" });
  }

  const student = students.find(s => s.id === studentId);
  if (!student) {
    return res.status(404).json({ error: "Student not found" });
  }

  if (action === "PRESENT") {
    student.totalClasses += 1;
    if (!student.attendanceRecords[subjectId]) {
      student.attendanceRecords[subjectId] = 0;
    }
    student.attendanceRecords[subjectId] += 1;
  } else if (action === "ABSENT") {
    // Ensure we don't go below 0
    if (student.attendanceRecords[subjectId] && student.attendanceRecords[subjectId] > 0) {
      student.attendanceRecords[subjectId] -= 1;
    }
    if (student.totalClasses > 0) {
      student.totalClasses -= 1;
    }
  }

  // Recalculate percentage
  let presentSum = 0;
  Object.values(student.attendanceRecords).forEach(val => {
    presentSum += val;
  });
  student.overallAttendance = student.totalClasses > 0 ? Math.round((presentSum / student.totalClasses) * 100) : 0;

  // Log manual audit trail
  const log: AuditLog = {
    id: "L" + Math.floor(1000 + Math.random() * 9000),
    timestamp: new Date().toISOString(),
    type: "MANUAL_UPDATE",
    studentId,
    studentName: student.name,
    subjectId,
    facultyId: "F101",
    reason: `Manual change to ${action}: ${reason}`
  };
  auditLogs.unshift(log);

  res.json({ student, log });
});

// Add a new subject (Faculty feature)
app.post("/api/subjects/add", (req, res) => {
  const { name, code, faculty } = req.body;
  if (!name || !code) {
    return res.status(400).json({ error: "Subject Name and Code are required." });
  }

  const newSubject = {
    id: "CS" + Math.floor(300 + Math.random() * 100),
    name,
    code,
    faculty: faculty || "Dr. Alok Mishra"
  };

  subjects.push(newSubject);

  // Log manual audit trail
  const log: AuditLog = {
    id: "L" + Math.floor(1000 + Math.random() * 9000),
    timestamp: new Date().toISOString(),
    type: "MANUAL_UPDATE",
    reason: `Added new Course Subject: ${name} (${code}) by ${newSubject.faculty}`
  };
  auditLogs.unshift(log);

  // Update subjectComparison in metrics to keep it in sync
  engagementMetrics.subjectComparison.push({
    subject: code,
    rate: 100, // Starts fresh with 100% initial comparison
    activeStudents: 0
  });

  res.json({ subjects, newSubject, log });
});

// Student requests re-attempt approval
app.post("/api/students/request-reattempt", (req, res) => {
  const { studentId } = req.body;
  if (!studentId) {
    return res.status(400).json({ error: "Student ID is required." });
  }

  const student = students.find(s => s.id === studentId);
  if (!student) {
    return res.status(404).json({ error: "Student not found." });
  }

  student.requestingReattempt = true;

  // Log audit trail
  const log: AuditLog = {
    id: "L" + Math.floor(1000 + Math.random() * 9000),
    timestamp: new Date().toISOString(),
    type: "BLOCKED",
    studentId,
    studentName: student.name,
    reason: `Student ${student.name} requested re-attempt approval due to proxy lock.`
  };
  auditLogs.unshift(log);

  res.json({ student, log });
});

// Faculty approves re-attempt (resets chances to 3)
app.post("/api/students/approve-reattempt", (req, res) => {
  const { studentId } = req.body;
  if (!studentId) {
    return res.status(400).json({ error: "Student ID is required." });
  }

  const student = students.find(s => s.id === studentId);
  if (!student) {
    return res.status(404).json({ error: "Student not found." });
  }

  student.chancesRemaining = 3;
  student.requestingReattempt = false;

  // Log audit trail
  const log: AuditLog = {
    id: "L" + Math.floor(1000 + Math.random() * 9000),
    timestamp: new Date().toISOString(),
    type: "MANUAL_UPDATE",
    studentId,
    studentName: student.name,
    facultyId: "F101",
    reason: `Faculty approved re-attempt for ${student.name}. Reset to 3 attendance marking chances.`
  };
  auditLogs.unshift(log);

  res.json({ students, student, log });
});

// Send new announcements
app.post("/api/notifications/send", (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: "Title and Content are required." });
  }

  const newAnn: Announcement = {
    id: "A" + Math.floor(10 + Math.random() * 90),
    timestamp: new Date().toISOString(),
    facultyName: "Dr. Alok Mishra",
    title,
    content
  };
  announcements.unshift(newAnn);

  res.json({ announcement: newAnn });
});

// Gemini AI Insights route - analyzes the metrics list and produces insights
app.post("/api/analytics/insights", async (req, res) => {
  if (!ai) {
    return res.status(503).json({
      error: "AI Services are temporarily unavailable because no GEMINI_API_KEY was provided in the secrets panel.",
    });
  }

  try {
    // Package data to send to Gemini
    const systemSnapshot = {
      studentsSnapshot: students.map(s => ({
        id: s.id,
        name: s.name,
        overallAttendance: s.overallAttendance,
        classesAttended: Object.values(s.attendanceRecords).reduce((a, b) => a + b, 0),
        totalClasses: s.totalClasses
      })),
      weeklyDailyTrends: engagementMetrics.dailyTrends,
      proxyBlockingStats: engagementMetrics.proxyByLayer,
      subjectTrends: engagementMetrics.subjectComparison
    };

    const prompt = `Analyze the classroom engagement, attendance metrics, and proxy detection event logs for AttendAI.
Here is the system's live snapshot:
${JSON.stringify(systemSnapshot, null, 2)}

Provide high-level visual summaries and recommendations for educators. Identify:
1. Low-attendance alerts (high risk students with overall attendance < 75%).
2. Security & proxy threat vectors (which liveness check triggers the most rejections).
3. Trend spikes (e.g. particular days or subjects exhibiting weak student engagement).
4. Provide exactly 3 highly specific, creative, and actionable recommendations.

Respond strictly in the JSON format requested. Do not include markdown blocks or wrappers in the JSON itself.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are AttendAI's Principal Educational Data Architect. Analyze raw attendance patterns, engagement curves, and proxy block logs, then output structured insights and recommendations.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: "A professional executive summary summarizing general engagement, security integrity, and overall trends.",
            },
            alertLevel: {
              type: Type.STRING,
              enum: ["LOW", "MEDIUM", "HIGH"],
              description: "The overall system threat level concerning attendance deficits and proxy activity.",
            },
            lowAttendanceAnalysis: {
              type: Type.STRING,
              description: "Granular breakdown of students with sub-75% attendance and core trends inside classes.",
            },
            proxyThreatAnalysis: {
              type: Type.STRING,
              description: "Breakdown of blocked proxy attempts (WiFi spoofing, Blink failure, etc.) and security anomalies.",
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Exactly 3 actionable, high-quality, professional recommendations for faculty or administrators.",
            },
          },
          required: ["summary", "alertLevel", "lowAttendanceAnalysis", "proxyThreatAnalysis", "recommendations"],
        },
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error("No response text received from Gemini.");
    }

    const parsedJson = JSON.parse(text);
    res.json(parsedJson);
  } catch (error) {
    console.error("Gemini Insights generation failed:", error);
    res.status(500).json({
      error: "Failed to generate dynamic AI Insights. Please try again.",
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

// ----------------- Vite / Static Files Middleware -----------------

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AttendAI Server running on port ${PORT}`);
  });
}

startServer();
