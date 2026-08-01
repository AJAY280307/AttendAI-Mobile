// src/mockData.ts

export const initialStudents = [
  { id: "S001", name: "Ajay Frank", classGroup: "CS-A", overallAttendance: 82, checkedInSession: false, attendanceRecords: { "CS301": 15, "CS302": 16, "CS303": 14, "CS304": 15 }, totalClasses: 18, chancesRemaining: 3, requestingReattempt: false },
  { id: "S002", name: "Priya Sharma", classGroup: "CS-A", overallAttendance: 91, checkedInSession: false, attendanceRecords: { "CS301": 17, "CS302": 18, "CS303": 16, "CS304": 17 }, totalClasses: 18, chancesRemaining: 3, requestingReattempt: false },
  { id: "S003", name: "Rohan Das", classGroup: "CS-A", overallAttendance: 58, checkedInSession: false, attendanceRecords: { "CS301": 10, "CS302": 11, "CS303": 9, "CS304": 10 }, totalClasses: 18, chancesRemaining: 3, requestingReattempt: false },
  { id: "S004", name: "Sarah Alvi", classGroup: "CS-B", overallAttendance: 78, checkedInSession: false, attendanceRecords: { "CS301": 14, "CS302": 15, "CS303": 13, "CS304": 14 }, totalClasses: 18, chancesRemaining: 3, requestingReattempt: false },
  { id: "S005", name: "John Doe", classGroup: "CS-B", overallAttendance: 45, checkedInSession: false, attendanceRecords: { "CS301": 8, "CS302": 9, "CS303": 7, "CS304": 8 }, totalClasses: 18, chancesRemaining: 3, requestingReattempt: false },
  { id: "S006", name: "Michael Chang", classGroup: "CS-A", overallAttendance: 88, checkedInSession: false, attendanceRecords: { "CS301": 16, "CS302": 17, "CS303": 15, "CS304": 15 }, totalClasses: 18, chancesRemaining: 3, requestingReattempt: false }
];

export const initialSubjects = [
  { id: "CS301", name: "Artificial Intelligence", code: "CS-301", faculty: "Dr. Alok Mishra" },
  { id: "CS302", name: "Software Engineering", code: "CS-302", faculty: "Prof. Sarah Jenkins" },
  { id: "CS303", name: "Cloud Computing", code: "CS-303", faculty: "Dr. Rachel Green" },
  { id: "CS304", name: "Database Systems", code: "CS-304", faculty: "Prof. Alan Turing" }
];

export const initialAuditLogs = [
  { id: "L001", timestamp: new Date(Date.now() - 3600000 * 3).toISOString(), type: "SESSION_START", subjectId: "CS301", facultyId: "F101", reason: "AI session initiated by Dr. Alok Mishra" },
  { id: "L002", timestamp: new Date(Date.now() - 3600000 * 2.8).toISOString(), type: "SUCCESS", studentId: "S002", studentName: "Priya Sharma", subjectId: "CS301", verificationLayer: "All layers passed" },
  { id: "L003", timestamp: new Date(Date.now() - 3600000 * 2.5).toISOString(), type: "BLOCKED", studentId: "S003", studentName: "Rohan Das", subjectId: "CS301", verificationLayer: "College WiFi check failed", reason: "Connected to cellular network/mobile data" },
  { id: "L004", timestamp: new Date(Date.now() - 3600000 * 2.2).toISOString(), type: "BLOCKED", studentId: "S005", studentName: "John Doe", subjectId: "CS301", verificationLayer: "Blink (Liveness) check failed", reason: "No blink detected (possible static photo spoof attempt)" },
  { id: "L005", timestamp: new Date(Date.now() - 3600000 * 2.1).toISOString(), type: "SUCCESS", studentId: "S001", studentName: "Ajay Frank", subjectId: "CS301", verificationLayer: "All layers passed" },
  { id: "L006", timestamp: new Date(Date.now() - 3600000 * 2).toISOString(), type: "SESSION_END", subjectId: "CS301", facultyId: "F101", reason: "Session closed by system timer (1 hour)" },
  { id: "L007", timestamp: new Date(Date.now() - 3600000 * 1.5).toISOString(), type: "MANUAL_UPDATE", studentId: "S003", studentName: "Rohan Das", subjectId: "CS301", facultyId: "F101", reason: "Student proved physical presence later (Manual medical leave verification)" }
];

export const initialEngagementMetrics = {
  dailyTrends: [
    { day: "Mon", attendanceRate: 85, expected: 150, actual: 128, proxiesBlocked: 14 },
    { day: "Tue", attendanceRate: 92, expected: 150, actual: 138, proxiesBlocked: 8 },
    { day: "Wed", attendanceRate: 88, expected: 150, actual: 132, proxiesBlocked: 11 },
    { day: "Thu", attendanceRate: 74, expected: 150, actual: 111, proxiesBlocked: 23 },
    { day: "Fri", attendanceRate: 90, expected: 150, actual: 135, proxiesBlocked: 9 },
    { day: "Sat", attendanceRate: 65, expected: 100, actual: 65, proxiesBlocked: 4 },
    { day: "Sun", attendanceRate: 0, expected: 0, actual: 0, proxiesBlocked: 0 }
  ],
  proxyByLayer: [
    { name: "WiFi Mismatch", value: 38, color: "#3B82F6" },
    { name: "Face Detection Failure", value: 12, color: "#F59E0B" },
    { name: "Blink Liveness Failed", value: 19, color: "#EF4444" }
  ],
  subjectComparison: [
    { subject: "AI", rate: 88, activeStudents: 45 },
    { subject: "SE", rate: 76, activeStudents: 38 },
    { subject: "Cloud", rate: 82, activeStudents: 41 },
    { subject: "DBMS", rate: 68, activeStudents: 34 }
  ]
};

export const initialAnnouncements = [
  { id: "A1", timestamp: new Date().toISOString(), facultyName: "Dr. Alok Mishra", title: "Liveness Check Protocol", content: "Please make sure your front camera is clean for the blink detection algorithm during tomorrow's Artificial Intelligence attendance session." }
];

export const initialAuthorizedWifis = [];
