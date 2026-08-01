import { Capacitor } from "@capacitor/core";
import { Student, Subject, Session, AuditLog, Announcement, EngagementMetrics, AiInsights, AuthorizedWifi } from "./types";
import { initialStudents, initialSubjects, initialAuditLogs, initialEngagementMetrics, initialAnnouncements, initialAuthorizedWifis } from "./mockData";

const STORAGE_KEY = "attendai_app_data";

// Type definitions for local storage state
interface LocalData {
  students: Student[];
  subjects: Subject[];
  activeSession: Session | null;
  auditLogs: AuditLog[];
  announcements: Announcement[];
  engagementMetrics: EngagementMetrics;
  authorizedWifis: AuthorizedWifi[];
}

export class DataService {
  
  private static getLocalData(): LocalData {
    const localDataString = localStorage.getItem(STORAGE_KEY);
    if (!localDataString) {
      const initialData: LocalData = {
        students: initialStudents as unknown as Student[],
        subjects: initialSubjects as unknown as Subject[],
        activeSession: null,
        auditLogs: initialAuditLogs as unknown as AuditLog[],
        announcements: initialAnnouncements as unknown as Announcement[],
        engagementMetrics: initialEngagementMetrics as unknown as EngagementMetrics,
        authorizedWifis: initialAuthorizedWifis as unknown as AuthorizedWifi[]
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initialData));
      return initialData;
    }
    const parsedData = JSON.parse(localDataString) as LocalData;
    if (!parsedData.authorizedWifis) {
      parsedData.authorizedWifis = [];
    }
    if (parsedData.students) {
      parsedData.students.forEach(s => {
        if (!s.faceRegistration) {
          s.faceRegistration = {
            studentImage: "",
            faceRegistered: false,
            registrationDate: "",
            lastUpdated: ""
          };
          s.faceRegistered = false;
        }
      });
    }
    return parsedData;
  }

  private static setLocalData(data: LocalData) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  static async fetchData(): Promise<LocalData> {
    if (Capacitor.isNativePlatform()) {
      return this.getLocalData();
    } else {
      const res = await fetch("/api/data");
      return res.json();
    }
  }

  static async startSession(subjectId: string, wifiName: string): Promise<{ activeSession: Session; log: AuditLog }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      if (!subjectId) throw new Error("Subject ID is required");

      if (data.activeSession) {
        data.activeSession.status = "ended";
        data.activeSession.endTime = new Date().toISOString();
      }

      const activeSession: Session = {
        id: "SESS" + Math.floor(1000 + Math.random() * 9000),
        subjectId,
        facultyId: "F101",
        startTime: new Date().toISOString(),
        endTime: null,
        status: "active",
        authorizedWifiName: wifiName || "College-Academic-Secure",
        activeStudentsPresent: []
      };
      data.activeSession = activeSession;
      data.students.forEach(s => s.checkedInSession = false);

      const log: AuditLog = {
        id: "L" + Math.floor(1000 + Math.random() * 9000),
        timestamp: new Date().toISOString(),
        type: "SESSION_START",
        subjectId,
        facultyId: "F101",
        reason: `New session started for subject ${subjectId} under WiFi: ${activeSession.authorizedWifiName}`
      };
      data.auditLogs.unshift(log);
      this.setLocalData(data);
      return { activeSession, log };
    } else {
      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjectId, wifiName })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async endSession(): Promise<{ closedSession: Session; log: AuditLog }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      if (!data.activeSession) throw new Error("No active session to end");

      data.activeSession.status = "ended";
      data.activeSession.endTime = new Date().toISOString();

      const log: AuditLog = {
        id: "L" + Math.floor(1000 + Math.random() * 9000),
        timestamp: new Date().toISOString(),
        type: "SESSION_END",
        subjectId: data.activeSession.subjectId,
        facultyId: "F101",
        reason: `Session ${data.activeSession.id} ended manually by faculty`
      };
      data.auditLogs.unshift(log);

      const closedSession = data.activeSession;
      data.activeSession = null;
      this.setLocalData(data);
      return { closedSession, log };
    } else {
      const res = await fetch("/api/sessions/end", { method: "POST" });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async addSubject(name: string, code: string, faculty: string): Promise<{ subjects: Subject[]; newSubject: Subject; log: AuditLog }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      if (!name || !code) throw new Error("Subject Name and Code are required.");

      const newSubject: Subject = {
        id: "CS" + Math.floor(300 + Math.random() * 100),
        name,
        code,
        faculty: faculty || "Dr. Alok Mishra"
      };
      data.subjects.push(newSubject);

      const log: AuditLog = {
        id: "L" + Math.floor(1000 + Math.random() * 9000),
        timestamp: new Date().toISOString(),
        type: "MANUAL_UPDATE",
        reason: `Added new Course Subject: ${name} (${code}) by ${newSubject.faculty}`
      };
      data.auditLogs.unshift(log);

      data.engagementMetrics.subjectComparison.push({
        subject: code,
        rate: 100,
        activeStudents: 0
      });

      this.setLocalData(data);
      return { subjects: data.subjects, newSubject, log };
    } else {
      const res = await fetch("/api/subjects/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, code, faculty })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async requestReattempt(studentId: string): Promise<{ student: Student; log: AuditLog }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      if (!studentId) throw new Error("Student ID is required.");
      const student = data.students.find(s => s.id === studentId);
      if (!student) throw new Error("Student not found.");

      student.requestingReattempt = true;

      const log: AuditLog = {
        id: "L" + Math.floor(1000 + Math.random() * 9000),
        timestamp: new Date().toISOString(),
        type: "BLOCKED",
        studentId,
        studentName: student.name,
        reason: `Student ${student.name} requested re-attempt approval due to proxy lock.`
      };
      data.auditLogs.unshift(log);
      this.setLocalData(data);
      return { student, log };
    } else {
      const res = await fetch("/api/students/request-reattempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async approveReattempt(studentId: string): Promise<{ students: Student[]; student: Student; log: AuditLog }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      if (!studentId) throw new Error("Student ID is required.");
      const student = data.students.find(s => s.id === studentId);
      if (!student) throw new Error("Student not found.");

      student.chancesRemaining = 3;
      student.requestingReattempt = false;

      const log: AuditLog = {
        id: "L" + Math.floor(1000 + Math.random() * 9000),
        timestamp: new Date().toISOString(),
        type: "MANUAL_UPDATE",
        studentId,
        studentName: student.name,
        facultyId: "F101",
        reason: `Faculty approved re-attempt for ${student.name}. Reset to 3 attendance marking chances.`
      };
      data.auditLogs.unshift(log);
      this.setLocalData(data);
      return { students: data.students, student, log };
    } else {
      const res = await fetch("/api/students/approve-reattempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async manualAttendance(studentId: string, subjectId: string, action: string, reason: string): Promise<{ student: Student; log: AuditLog }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      if (!studentId || !subjectId || !action || !reason) throw new Error("Missing required fields");
      const student = data.students.find(s => s.id === studentId);
      if (!student) throw new Error("Student not found");

      if (action === "PRESENT") {
        student.totalClasses += 1;
        if (!student.attendanceRecords[subjectId]) student.attendanceRecords[subjectId] = 0;
        student.attendanceRecords[subjectId] += 1;
      } else if (action === "ABSENT") {
        if (student.attendanceRecords[subjectId] && student.attendanceRecords[subjectId] > 0) {
          student.attendanceRecords[subjectId] -= 1;
        }
        if (student.totalClasses > 0) {
          student.totalClasses -= 1;
        }
      }

      let presentSum = 0;
      Object.values(student.attendanceRecords).forEach(val => { presentSum += val; });
      student.overallAttendance = student.totalClasses > 0 ? Math.round((presentSum / student.totalClasses) * 100) : 0;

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
      data.auditLogs.unshift(log);
      this.setLocalData(data);
      return { student, log };
    } else {
      const res = await fetch("/api/attendance/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, subjectId, action, reason })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async sendNotification(title: string, content: string): Promise<{ announcement: Announcement }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      if (!title || !content) throw new Error("Title and Content are required.");
      const newAnn: Announcement = {
        id: "A" + Math.floor(10 + Math.random() * 90),
        timestamp: new Date().toISOString(),
        facultyName: "Dr. Alok Mishra",
        title,
        content
      };
      data.announcements.unshift(newAnn);
      this.setLocalData(data);
      return { announcement: newAnn };
    } else {
      const res = await fetch("/api/notifications/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async getAiInsights(): Promise<AiInsights> {
    if (Capacitor.isNativePlatform()) {
      return {
        summary: "This is a mocked AI insight for the local Android app. Attendance trends are generally stable but with minor anomalies detected during morning classes.",
        alertLevel: "LOW",
        lowAttendanceAnalysis: "Several students in CS-B are falling below the 75% threshold, primarily due to recent absences in Cloud Computing.",
        proxyThreatAnalysis: "A few Blink Liveness verification failures were recorded today, suggesting potential non-compliance or environmental lighting issues.",
        recommendations: [
          "Review environmental lighting guidelines for facial verification with students.",
          "Check in with CS-B students specifically regarding morning attendance.",
          "Maintain current proxy detection settings as they are performing optimally."
        ]
      };
    } else {
      const res = await fetch("/api/analytics/insights", { method: "POST" });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Failed to generate dynamic insights.");
      return resData;
    }
  }

  static async markAttendance(studentId: string, wifiConnected: boolean, faceDetected: boolean, blinkDetected: boolean, bypassChecks: boolean): Promise<{ student: Student; activeSession: Session; log: AuditLog }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      if (!studentId) throw new Error("Student ID is required");
      if (!data.activeSession) throw new Error("No active attendance session is running.");

      const student = data.students.find(s => s.id === studentId);
      if (!student) throw new Error("Student not found");

      if (student.checkedInSession || data.activeSession.activeStudentsPresent.includes(studentId)) {
        throw new Error("Attendance has already been recorded for this session.");
      }

      if (student.chancesRemaining !== undefined && student.chancesRemaining <= 0) {
        throw Object.assign(new Error("You have used all 3 chances to mark attendance. Please request re-attempt approval from your faculty."), { chancesRemaining: 0, student });
      }

      if (!bypassChecks) {
        if (!wifiConnected) {
          student.chancesRemaining = Math.max(0, student.chancesRemaining - 1);
          const log: AuditLog = {
            id: "L" + Math.floor(1000 + Math.random() * 9000),
            timestamp: new Date().toISOString(),
            type: "BLOCKED",
            studentId,
            studentName: student.name,
            subjectId: data.activeSession.subjectId,
            verificationLayer: "College WiFi",
            reason: `WiFi verification failed (Not connected to authorized WiFi '${data.activeSession.authorizedWifiName}'). Remaining chances: ${student.chancesRemaining}/3`
          };
          data.auditLogs.unshift(log);
          this.setLocalData(data);
          throw Object.assign(new Error(`WiFi Verification Failed. Please connect to authorized campus WiFi. Remaining chances: ${student.chancesRemaining}/3`), { chancesRemaining: student.chancesRemaining, student, log });
        }

        if (!faceDetected) {
          student.chancesRemaining = Math.max(0, student.chancesRemaining - 1);
          const log: AuditLog = {
            id: "L" + Math.floor(1000 + Math.random() * 9000),
            timestamp: new Date().toISOString(),
            type: "BLOCKED",
            studentId,
            studentName: student.name,
            subjectId: data.activeSession.subjectId,
            verificationLayer: "Google ML Kit Face Detection",
            reason: `Face detection failed or multiple faces detected inside camera frame. Remaining chances: ${student.chancesRemaining}/3`
          };
          data.auditLogs.unshift(log);
          this.setLocalData(data);
          throw Object.assign(new Error(`Face Detection Failed. Ensure a single face is clearly visible. Remaining chances: ${student.chancesRemaining}/3`), { chancesRemaining: student.chancesRemaining, student, log });
        }

        if (!blinkDetected) {
          student.chancesRemaining = Math.max(0, student.chancesRemaining - 1);
          const log: AuditLog = {
            id: "L" + Math.floor(1000 + Math.random() * 9000),
            timestamp: new Date().toISOString(),
            type: "BLOCKED",
            studentId,
            studentName: student.name,
            subjectId: data.activeSession.subjectId,
            verificationLayer: "Google ML Kit Blink Detection",
            reason: `Liveness verification failed: Blink signature was not captured. Remaining chances: ${student.chancesRemaining}/3`
          };
          data.auditLogs.unshift(log);
          this.setLocalData(data);
          throw Object.assign(new Error(`Liveness verification failed. Blink when prompted by the app. Remaining chances: ${student.chancesRemaining}/3`), { chancesRemaining: student.chancesRemaining, student, log });
        }
      }

      student.checkedInSession = true;
      student.chancesRemaining = 3;
      student.requestingReattempt = false;
      data.activeSession.activeStudentsPresent.push(studentId);

      student.totalClasses += 1;
      if (!student.attendanceRecords[data.activeSession.subjectId]) {
        student.attendanceRecords[data.activeSession.subjectId] = 0;
      }
      student.attendanceRecords[data.activeSession.subjectId] += 1;

      let presentSum = 0;
      Object.values(student.attendanceRecords).forEach(val => { presentSum += val; });
      student.overallAttendance = Math.round((presentSum / student.totalClasses) * 100);

      const log: AuditLog = {
        id: "L" + Math.floor(1000 + Math.random() * 9000),
        timestamp: new Date().toISOString(),
        type: "SUCCESS",
        studentId,
        studentName: student.name,
        subjectId: data.activeSession.subjectId,
        verificationLayer: bypassChecks ? "All checks bypassed (Simulated Admin)" : "WiFi, Face, & Blink Verification Passed"
      };
      data.auditLogs.unshift(log);

      const index = data.engagementMetrics.dailyTrends.length - 1;
      if (index >= 0) {
        data.engagementMetrics.dailyTrends[index].actual += 1;
        const totalExp = data.engagementMetrics.dailyTrends[index].expected || 6;
        data.engagementMetrics.dailyTrends[index].attendanceRate = Math.round((data.engagementMetrics.dailyTrends[index].actual / totalExp) * 100);
      }

      this.setLocalData(data);
      return { student, activeSession: data.activeSession, log };
    } else {
      const res = await fetch("/api/attendance/mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, wifiConnected, faceDetected, blinkDetected, bypassChecks })
      });
      const resData = await res.json();
      if (!res.ok) throw Object.assign(new Error(resData.error), resData);
      return resData;
    }
  }

  // ----------------- Authorized WiFi -----------------

  static async addAuthorizedWifi(ssid: string, bssid: string, friendlyName: string): Promise<{ authorizedWifis: AuthorizedWifi[] }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      if (!friendlyName || !ssid || !bssid) throw new Error("Missing required fields.");

      const isDuplicate = data.authorizedWifis.some(w => w.ssid === ssid && w.bssid === bssid);
      if (isDuplicate) {
        throw new Error("This WiFi network has already been authorized.");
      }

      const newWifi: AuthorizedWifi = {
        id: "WIFI" + Math.floor(1000 + Math.random() * 9000),
        friendlyName,
        ssid,
        bssid,
        createdAt: new Date().toISOString()
      };

      data.authorizedWifis.push(newWifi);
      this.setLocalData(data);
      return { authorizedWifis: data.authorizedWifis };
    } else {
      const res = await fetch("/api/wifis/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ friendlyName, ssid, bssid })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async updateAuthorizedWifi(id: string, friendlyName: string): Promise<{ authorizedWifis: AuthorizedWifi[] }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      const wifi = data.authorizedWifis.find(w => w.id === id);
      if (!wifi) throw new Error("WiFi not found.");

      wifi.friendlyName = friendlyName;
      this.setLocalData(data);
      return { authorizedWifis: data.authorizedWifis };
    } else {
      const res = await fetch("/api/wifis/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, friendlyName })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async deleteAuthorizedWifi(id: string): Promise<{ authorizedWifis: AuthorizedWifi[] }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      data.authorizedWifis = data.authorizedWifis.filter(w => w.id !== id);
      this.setLocalData(data);
      return { authorizedWifis: data.authorizedWifis };
    } else {
      const res = await fetch("/api/wifis/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }
  // ----------------- Student Management -----------------

  static async addStudent(studentData: Partial<Student>): Promise<{ students: Student[] }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      if (!studentData.name || !studentData.rollNumber) throw new Error("Name and Roll Number are required.");

      const isDuplicate = data.students.some(s => s.rollNumber === studentData.rollNumber);
      if (isDuplicate) {
        throw new Error("A student with this Roll Number already exists.");
      }

      const newStudent: Student = {
        id: "S" + Math.floor(1000 + Math.random() * 9000),
        name: studentData.name,
        rollNumber: studentData.rollNumber,
        department: studentData.department || "",
        section: studentData.section || "",
        year: studentData.year || "",
        email: studentData.email || "",
        phone: studentData.phone || "",
        classGroup: `${studentData.department || ""}-${studentData.section || ""}`,
        overallAttendance: 0,
        checkedInSession: false,
        attendanceRecords: {},
        totalClasses: 0,
        chancesRemaining: 3,
        requestingReattempt: false,
        faceRegistered: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      data.students.push(newStudent);
      this.setLocalData(data);
      return { students: data.students };
    } else {
      const res = await fetch("/api/students/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(studentData)
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async updateStudent(id: string, studentData: Partial<Student>): Promise<{ students: Student[] }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      const student = data.students.find(s => s.id === id);
      if (!student) throw new Error("Student not found.");

      if (studentData.name) student.name = studentData.name;
      
      if (studentData.rollNumber !== undefined && studentData.rollNumber !== student.rollNumber) {
        const isDuplicate = data.students.some(s => s.rollNumber === studentData.rollNumber && s.id !== id);
        if (isDuplicate) {
          throw new Error("A student with this Roll Number already exists.");
        }
        student.rollNumber = studentData.rollNumber;
      }

      if (studentData.department !== undefined) student.department = studentData.department;
      if (studentData.section !== undefined) student.section = studentData.section;
      if (studentData.year !== undefined) student.year = studentData.year;
      if (studentData.email !== undefined) student.email = studentData.email;
      if (studentData.phone !== undefined) student.phone = studentData.phone;
      
      // Keep classGroup in sync
      if (studentData.department !== undefined || studentData.section !== undefined) {
          student.classGroup = `${student.department || ""}-${student.section || ""}`;
      }

      student.updatedAt = new Date().toISOString();

      this.setLocalData(data);
      return { students: data.students };
    } else {
      const res = await fetch("/api/students/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...studentData })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async updateStudentFace(id: string, base64Image: string | null): Promise<{ students: Student[] }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      const student = data.students.find(s => s.id === id);
      if (!student) throw new Error("Student not found.");

      if (!student.faceRegistration) {
        student.faceRegistration = { studentImage: "", faceRegistered: false, registrationDate: "", lastUpdated: "" };
      }

      if (base64Image) {
        student.faceRegistration.studentImage = base64Image;
        student.faceRegistration.faceRegistered = true;
        student.faceRegistration.lastUpdated = new Date().toISOString();
        if (!student.faceRegistration.registrationDate) {
          student.faceRegistration.registrationDate = student.faceRegistration.lastUpdated;
        }
        student.faceRegistered = true;
      } else {
        student.faceRegistration.studentImage = "";
        student.faceRegistration.faceRegistered = false;
        student.faceRegistration.lastUpdated = new Date().toISOString();
        student.faceRegistration.registrationDate = "";
        student.faceRegistered = false;
      }

      this.setLocalData(data);
      return { students: data.students };
    } else {
      const res = await fetch("/api/students/update-face", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, base64Image })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }

  static async deleteStudent(id: string): Promise<{ students: Student[] }> {
    if (Capacitor.isNativePlatform()) {
      const data = this.getLocalData();
      data.students = data.students.filter(s => s.id !== id);
      this.setLocalData(data);
      return { students: data.students };
    } else {
      const res = await fetch("/api/students/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      return resData;
    }
  }
}
