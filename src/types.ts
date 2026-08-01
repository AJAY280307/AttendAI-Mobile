export interface FaceRegistration {
  studentImage: string;
  faceRegistered: boolean;
  registrationDate: string;
  lastUpdated: string;
}

export interface Student {
  id: string;
  name: string;
  classGroup: string;
  overallAttendance: number;
  checkedInSession: boolean;
  attendanceRecords: { [subjectId: string]: number };
  totalClasses: number;
  chancesRemaining: number;
  requestingReattempt: boolean;
  
  // Student Management Extension
  rollNumber?: string;
  department?: string;
  section?: string;
  year?: string;
  email?: string;
  phone?: string;
  faceRegistered?: boolean;
  faceRegistration?: FaceRegistration;
  createdAt?: string;
  updatedAt?: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  faculty: string;
}

export interface Session {
  id: string;
  subjectId: string;
  facultyId: string;
  startTime: string;
  endTime: string | null;
  status: "active" | "ended";
  authorizedWifiName: string;
  activeStudentsPresent: string[];
}

export interface AuditLog {
  id: string;
  timestamp: string;
  type: "SUCCESS" | "BLOCKED" | "MANUAL_UPDATE" | "SESSION_START" | "SESSION_END";
  studentId?: string;
  studentName?: string;
  subjectId?: string;
  facultyId?: string;
  reason?: string;
  verificationLayer?: string;
}

export interface Announcement {
  id: string;
  timestamp: string;
  facultyName: string;
  title: string;
  content: string;
}

export interface DailyTrend {
  day: string;
  attendanceRate: number;
  expected: number;
  actual: number;
  proxiesBlocked: number;
}

export interface ProxyByLayer {
  name: string;
  value: number;
  color: string;
}

export interface SubjectComparison {
  subject: string;
  rate: number;
  activeStudents: number;
}

export interface EngagementMetrics {
  dailyTrends: DailyTrend[];
  proxyByLayer: ProxyByLayer[];
  subjectComparison: SubjectComparison[];
}

export interface AiInsights {
  summary: string;
  alertLevel: "LOW" | "MEDIUM" | "HIGH";
  lowAttendanceAnalysis: string;
  proxyThreatAnalysis: string;
  recommendations: string[];
}

export interface AuthorizedWifi {
  id: string;
  friendlyName: string;
  ssid: string;
  bssid: string;
  createdAt: string;
}
