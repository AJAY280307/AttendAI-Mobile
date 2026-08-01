import React, { useState, useEffect, useRef } from "react";
import { Student, Session, AuditLog } from "../types";
import { Wifi, Camera, Eye, AlertTriangle, CheckCircle, RefreshCw, Smartphone, UserCheck, ShieldCheck } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { CameraPreview, CameraPreviewOptions, CameraPreviewPictureOptions } from '@capacitor-community/camera-preview';
import { FaceDetection } from '@capacitor-mlkit/face-detection';
import { Filesystem, Directory } from '@capacitor/filesystem';
import WifiVerifier from "../plugins/WifiVerifier";
import { DataService } from "../DataService";
interface StudentSimulatorProps {
  students: Student[];
  activeSession: Session | null;
  onAttendanceMarked: (updatedStudent: Student, log: AuditLog) => void;
  loggedInStudentId?: string | null;
  onRequestReattempt?: (studentId: string) => Promise<void>;
}

export const StudentSimulator: React.FC<StudentSimulatorProps> = ({
  students,
  activeSession,
  onAttendanceMarked,
  loggedInStudentId = null,
  onRequestReattempt,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [wifiConnected, setWifiConnected] = useState<boolean>(true);
  const [faceDetected, setFaceDetected] = useState<boolean>(false);
  const [faceStatus, setFaceStatus] = useState<string>("Waiting...");
  const [isDetecting, setIsDetecting] = useState<boolean>(false);
  const [blinkDetected, setBlinkDetected] = useState<boolean>(false);
  const [bypassChecks, setBypassChecks] = useState<boolean>(false);

  // Blink sequence simulation state
  const [blinkSequenceState, setBlinkSequenceState] = useState<"idle" | "ready" | "prompt-blink" | "verified">("idle");
  const [blinkStatusText, setBlinkStatusText] = useState<string>("Ready for liveness check");

  // Camera capture state for Phase 3.1
  const [cameraPhase, setCameraPhase] = useState<"idle" | "preparing" | "preview" | "done">("idle");
  const [liveImage, setLiveImage] = useState<string | null>(null);

  // General execution states
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRequesting, setIsRequesting] = useState<boolean>(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Sync selected student ID
  useEffect(() => {
    if (loggedInStudentId) {
      setSelectedStudentId(loggedInStudentId);
    } else if (students.length > 0 && !selectedStudentId) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId, loggedInStudentId]);

  useEffect(() => {
    return () => {
      if (detectionIntervalRef.current) clearInterval(detectionIntervalRef.current);
      if (Capacitor.isNativePlatform()) {
        CameraPreview.stop().catch(() => {});
      }
    };
  }, []);

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  // Trigger the ML Kit Blink Detection sequence
  const startBlinkSequence = () => {
    setBlinkSequenceState("ready");
    setBlinkStatusText("Initializing Google ML Kit liveness model...");
    setBlinkDetected(false);

    // Step 1: Initialize
    setTimeout(() => {
      setBlinkSequenceState("prompt-blink");
      setBlinkStatusText("● DETECTING LIVENESS: Please BLINK now!");
    }, 1200);

    // Step 2: User blinks (simulated after 2.8s)
    setTimeout(() => {
      setBlinkSequenceState("verified");
      setBlinkDetected(true);
      setBlinkStatusText("✓ Liveness Verified! Eye blink signature recorded successfully.");
    }, 2800);
  };

  const getCompletedStepsCount = () => {
    let count = 0;
    if (wifiConnected) count++;
    if (liveImage) count++;
    if (faceDetected) count++;
    if (blinkSequenceState === "verified") count++;
    if (selectedStudent?.checkedInSession) count++;
    return count;
  };

  const renderBadge = (status: string) => {
    let colorClass = "bg-blue-100 text-blue-700";
    if (status.includes("Verified") || status.includes("Captured") || status.includes("Matched") || status.includes("Successful") || status.includes("Marked")) {
      colorClass = "bg-emerald-100 text-emerald-700";
    } else if (status.includes("Processing") || status.includes("Ready") || status.includes("Opening")) {
      colorClass = "bg-amber-100 text-amber-700";
    } else if (status.includes("Failed") || status.includes("Not") || status.includes("Cancelled")) {
      colorClass = "bg-rose-100 text-rose-700";
    }

    return (
      <span className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded text-center ${colorClass}`}>
        {status}
      </span>
    );
  };

  const handleMarkAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) return;

    setIsLoading(true);
    setMessage(null);

    try {
      let finalWifiConnected = wifiConnected;

      if (activeSession && Capacitor.isNativePlatform()) {
        try {
          const wifi = await WifiVerifier.getCurrentWifi();
          if (!wifi.connected) {
            setMessage({ type: "error", text: "Please connect to an authorized college WiFi network." });
            setIsLoading(false);
            return;
          }

          // Array of Authorized WiFi objects, supports dynamic loading later
          const authorizedWifis = [
            { ssid: activeSession.authorizedWifiName || "Campus_Secure_WiFi", bssid: "00:14:22:01:23:45" },
            { ssid: "Campus_WiFi_2", bssid: "00:14:22:01:23:46" }
          ];

          const isAuthorized = authorizedWifis.some(w => w.ssid === wifi.ssid);

          if (!isAuthorized) {
            setMessage({ type: "error", text: "Please connect to an authorized college WiFi network." });
            setIsLoading(false);
            return;
          }
          finalWifiConnected = true;
        } catch (err) {
          console.warn("Native WiFi verification error", err);
          setMessage({ type: "error", text: "Failed to verify WiFi natively. Please ensure Location permission is granted." });
          setIsLoading(false);
          return;
        }
      }

      const data = await DataService.markAttendance(
        selectedStudentId,
        finalWifiConnected,
        faceDetected,
        blinkDetected,
        bypassChecks
      );

      setMessage({
        type: "success",
        text: `Attendance recorded! ${selectedStudent?.name} successfully checked into session.`,
      });

      // Notify parent to refresh metrics
      onAttendanceMarked(data.student, data.log);
      
      // Reset simulator liveness flags
      setBlinkDetected(false);
      setBlinkSequenceState("idle");
      setBlinkStatusText("Ready for liveness check");
    } catch (err: any) {
      if (err.student && err.log) {
        onAttendanceMarked(err.student, err.log);
      }
      setMessage({
        type: "error",
        text: err.message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const detectionIntervalRef = useRef<any>(null);

  const startFaceDetectionLoop = async () => {
    setFaceStatus("Searching for Face...");
    setFaceDetected(false);
    
    detectionIntervalRef.current = setInterval(async () => {
      try {
        const pictureOpts: CameraPreviewPictureOptions = { quality: 30 };
        const result = await CameraPreview.captureSample(pictureOpts);
        
        const fileName = 'temp_frame.jpg';
        const savedFile = await Filesystem.writeFile({
          path: fileName,
          data: result.value,
          directory: Directory.Cache
        });

        const uri = savedFile.uri;
        
        const detectResult = await FaceDetection.processImage({
          path: uri,
          performanceMode: 1, // FAST
        });

        const faces = detectResult.faces;
        
        if (faces.length === 0) {
          setFaceStatus("No Face Detected");
          setFaceDetected(false);
        } else if (faces.length > 1) {
          setFaceStatus("Multiple Faces Detected");
          setFaceDetected(false);
        } else {
          const face = faces[0];
          // Extremely basic out of bounds check
          if (face.bounds && (face.bounds.left < -20 || face.bounds.top < -20)) {
            setFaceStatus("Center Your Face");
            setFaceDetected(false);
          } else {
            setFaceStatus("Face Detected");
            setFaceDetected(true);
          }
        }
      } catch (err) {
        // Frame analysis error (ignored for continuous loop)
      }
    }, 800); // Analyze every 800ms
  };

  const handleLiveImageCapture = async () => {
    setCameraPhase("preparing");
    try {
      if (Capacitor.isNativePlatform()) {
        const cameraPreviewOptions: CameraPreviewOptions = {
          position: 'front',
          parent: 'cameraPreviewBox',
          className: 'cameraPreviewBox',
          toBack: true,
          width: window.screen.width,
          height: 300
        };
        await CameraPreview.start(cameraPreviewOptions);
        setCameraPhase("preview");
        setIsDetecting(true);
        startFaceDetectionLoop();
      } else {
        // Web mock
        setCameraPhase("preview");
        setFaceStatus("Face Detected");
        setFaceDetected(true);
      }
    } catch (err: any) {
      console.warn("Camera start failed", err);
      setCameraPhase("idle");
      setMessage({ type: "error", text: "Camera failed to start." });
    }
  };

  const captureImageFromPreview = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        const result = await CameraPreview.capture({ quality: 90 });
        await CameraPreview.stop();
        if (detectionIntervalRef.current) {
           clearInterval(detectionIntervalRef.current);
           detectionIntervalRef.current = null;
        }
        setIsDetecting(false);
        setLiveImage(`data:image/jpeg;base64,${result.value}`);
      } else {
        // Web mock
        setLiveImage("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200");
      }
      setCameraPhase("preview");
      setMessage(null);
    } catch(err) {
      console.error(err);
      setMessage({ type: "error", text: "Capture failed." });
    }
  };

  const handleRetake = async () => {
    setLiveImage(null);
    setFaceDetected(false);
    setFaceStatus("Waiting...");
    handleLiveImageCapture();
  };

  const handleRequestClick = async () => {
    if (!selectedStudent || !onRequestReattempt) return;
    setIsRequesting(true);
    try {
      await onRequestReattempt(selectedStudent.id);
      setMessage({
        type: "success",
        text: "Your re-attempt approval request has been transmitted to the faculty dashboard.",
      });
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err.message || "Failed to send request.",
      });
    } finally {
      setIsRequesting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 relative overflow-hidden h-full flex flex-col justify-between shadow-sm hover:border-slate-300 transition-all duration-300">
      
      {/* Decorative mobile scanner grids */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 blur-3xl pointer-events-none rounded-full"></div>
      
      <div className="space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <Smartphone className="w-5 h-5 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-800 tracking-tight font-sans">
              Student Mobile App Simulator
            </h2>
          </div>
          <span className="bg-indigo-50 text-indigo-600 border border-indigo-100 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono">
            Flutter Build v1.5
          </span>
        </div>

        {/* 1. Selection and Session Indicator */}
        <div className="space-y-4">
          {loggedInStudentId ? (
            <div className="bg-slate-50 border border-slate-150 rounded-xl p-4 flex justify-between items-center text-xs">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Authenticated Profile</p>
                <p className="font-bold text-slate-800 text-sm mt-0.5">{selectedStudent?.name}</p>
              </div>
              <span className="bg-indigo-50 text-indigo-600 font-mono text-xs font-bold border border-indigo-150 px-2.5 py-1 rounded-lg">
                {selectedStudent?.id}
              </span>
            </div>
          ) : (
            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Select Student Profile
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => {
                  setSelectedStudentId(e.target.value);
                  setMessage(null);
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-700 outline-none focus:border-indigo-500 transition-all"
              >
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name} ({student.id}) — Current: {student.overallAttendance}%
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeSession ? (
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 flex items-start space-x-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
                  Active Attendance Session Detected
                </h4>
                <p className="text-xs text-slate-600 mt-1">
                  Faculty has initiated attendance for Subject:{" "}
                  <strong className="text-slate-800 font-mono">{activeSession.subjectId}</strong>.
                </p>
                <div className="flex items-center space-x-3 mt-2 text-[10px] text-slate-500 font-mono">
                  <span>Secured WiFi SSID: <strong>{activeSession.authorizedWifiName}</strong></span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 flex items-start space-x-3">
              <AlertTriangle className="text-amber-600 w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-amber-800 uppercase tracking-wide">
                  No Active Session
                </h4>
                <p className="text-xs text-slate-600 mt-1">
                  Students cannot log attendance unless a Faculty Session is running. Start a session in the Faculty tab first!
                </p>
              </div>
            </div>
          )}
        </div>

        {/* 2. Verification Pipeline */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-6 shadow-sm">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Verification Pipeline</h3>
              <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
                Step {getCompletedStepsCount()} of 5
              </span>
            </div>

            <div className="space-y-5">
               {/* Step 1: Authorized WiFi */}
               <div className="flex items-start space-x-4">
                 <div className="mt-1">
                   <Wifi className={`w-5 h-5 ${wifiConnected ? 'text-emerald-500' : 'text-slate-400'}`} />
                 </div>
                 <div className="flex-1 pb-4 border-b border-slate-100">
                   <div className="flex items-center justify-between">
                     <h4 className="text-sm font-bold text-slate-700">1. Authorized WiFi</h4>
                     {renderBadge(wifiConnected ? "Verified" : "Waiting...")}
                   </div>
                 </div>
               </div>
               
               {/* Step 2: Live Face Capture */}
               <div className="flex items-start space-x-4">
                 <div className="mt-1">
                   <Camera className={`w-5 h-5 ${liveImage ? 'text-emerald-500' : 'text-slate-400'}`} />
                 </div>
                 <div className="flex-1 space-y-3 pb-4 border-b border-slate-100">
                   <div className="flex items-center justify-between">
                     <h4 className="text-sm font-bold text-slate-700">2. Live Face Capture</h4>
                     {renderBadge(
                       liveImage ? "Image Captured" : 
                       cameraPhase === "preparing" ? "Camera Ready" : 
                       "Waiting..."
                     )}
                   </div>
                   
                   <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      {!liveImage ? (
                        cameraPhase === 'preview' ? (
                          <div className="flex flex-col space-y-3">
                            <div id="cameraPreviewBox" className="w-full h-64 bg-transparent rounded-lg overflow-hidden border border-slate-200"></div>
                            <button
                              type="button"
                              onClick={captureImageFromPreview}
                              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center space-x-2 cursor-pointer"
                            >
                              <Camera className="w-4 h-4" />
                              <span>Capture Face</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center space-y-2 py-2">
                            <button
                              type="button"
                              onClick={handleLiveImageCapture}
                              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center space-x-2 cursor-pointer"
                            >
                              <Camera className="w-4 h-4" />
                              <span>Open Camera</span>
                            </button>
                            <p className="text-[10px] text-slate-500 uppercase tracking-wide font-semibold">Capture Live Student Image</p>
                          </div>
                        )
                      ) : (
                       <div className="space-y-3">
                         <div className="flex items-center justify-center space-x-2 text-emerald-600 font-bold text-xs pb-1">
                           <CheckCircle className="w-4 h-4" />
                           <span>Image Captured</span>
                         </div>
                         <div className="w-full h-40 bg-black rounded-lg overflow-hidden flex items-center justify-center">
                           <img src={liveImage} alt="Live Face" className="h-full w-full object-cover" />
                         </div>
                         <div className="flex space-x-2">
                           <button
                             type="button"
                             onClick={handleRetake}
                             className="flex-1 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                           >
                             Retake
                           </button>
                           <button
                             type="button"
                             onClick={() => {
                               setCameraPhase("done");
                               setMessage({ type: "success", text: "Face Image Captured Successfully. Proceeding to verification." });
                             }}
                             className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
                           >
                             Continue
                           </button>
                         </div>
                       </div>
                     )}
                   </div>
                 </div>
               </div>

               {/* Step 3: Face Verification */}
               <div className="flex items-start space-x-4">
                 <div className="mt-1">
                   <UserCheck className={`w-5 h-5 ${faceDetected ? 'text-emerald-500' : 'text-slate-400'}`} />
                 </div>
                 <div className="flex-1 pb-4 border-b border-slate-100">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-slate-700">3. Face Verification</h4>
                      {renderBadge(faceStatus)}
                    </div>
                 </div>
               </div>

               {/* Step 4: Blink Detection */}
               <div className="flex items-start space-x-4">
                 <div className="mt-1">
                   <Eye className={`w-5 h-5 ${blinkSequenceState === 'verified' ? 'text-emerald-500' : 'text-slate-400'}`} />
                 </div>
                 <div className="flex-1 space-y-3 pb-4 border-b border-slate-100">
                   <div className="flex items-center justify-between">
                     <h4 className="text-sm font-bold text-slate-700">4. Blink Detection</h4>
                     {renderBadge(
                       blinkSequenceState === "verified" ? "Blink Successful" :
                       (blinkSequenceState === "ready" || blinkSequenceState === "prompt-blink") ? "Processing..." :
                       "Waiting..."
                     )}
                   </div>
                   
                   <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between items-center text-center relative overflow-hidden shadow-inner">
                     {blinkSequenceState === "prompt-blink" && (
                       <div className="absolute left-0 right-0 h-0.5 bg-red-500 shadow-lg shadow-red-500/80 animate-bounce top-0 pointer-events-none"></div>
                     )}
                     {blinkSequenceState === "ready" && (
                       <div className="absolute left-0 right-0 h-0.5 bg-indigo-500 shadow-lg shadow-indigo-500/80 animate-pulse top-1/2 pointer-events-none"></div>
                     )}
                     <div className="flex flex-col items-center justify-center space-y-2">
                       {blinkSequenceState === "verified" ? (
                         <CheckCircle className="w-8 h-8 text-emerald-400 animate-scale-in" />
                       ) : (
                         <div className="relative">
                           <Eye className={`w-8 h-8 ${blinkSequenceState === "prompt-blink" ? "text-red-400 scale-95" : "text-slate-400"}`} />
                         </div>
                       )}
                       <p className={`text-[11px] leading-relaxed max-w-[150px] font-mono ${
                         blinkSequenceState === "prompt-blink" ? "text-red-500 font-bold" :
                         blinkSequenceState === "verified" ? "text-emerald-600 font-bold" : "text-slate-500"
                       }`}>
                         {blinkStatusText}
                       </p>
                     </div>
                     <button
                       type="button"
                       onClick={startBlinkSequence}
                       disabled={blinkSequenceState === "ready" || blinkSequenceState === "prompt-blink" || selectedStudent?.chancesRemaining === 0 || selectedStudent?.checkedInSession}
                       className="w-full mt-3 bg-white border border-slate-200 text-slate-700 font-bold hover:border-indigo-500 hover:text-indigo-600 py-2 rounded-lg text-xs flex items-center justify-center space-x-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:pointer-events-none shadow-sm"
                     >
                       <RefreshCw className="w-3.5 h-3.5" />
                       <span>Perform Blink Test</span>
                     </button>
                   </div>
                 </div>
               </div>

               {/* Step 5: Attendance */}
               <div className="flex items-start space-x-4">
                 <div className="mt-1">
                   <ShieldCheck className={`w-5 h-5 ${selectedStudent?.checkedInSession ? 'text-emerald-500' : 'text-slate-400'}`} />
                 </div>
                 <div className="flex-1">
                   <div className="flex items-center justify-between">
                     <h4 className="text-sm font-bold text-slate-700">5. Attendance</h4>
                     {renderBadge(
                       selectedStudent?.checkedInSession ? "Attendance Marked" :
                       isLoading ? "Processing..." :
                       message?.type === "error" ? "Attendance Failed" :
                       "Waiting..."
                     )}
                   </div>
                 </div>
               </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Feedback and Submit button */}
      <div className="mt-6 border-t border-slate-150 pt-4 space-y-4">
        
        {/* Remaining Chances Roster */}
        {selectedStudent && (
          <div className="flex items-center justify-between text-xs border border-slate-150 bg-slate-50 p-3 rounded-xl font-mono text-slate-600">
            <span>Anti-Proxy Security Chances:</span>
            <span className={`font-extrabold px-2.5 py-0.5 rounded-full text-[10px] ${
              selectedStudent.chancesRemaining === 0
                ? "bg-rose-100 text-rose-700 animate-pulse border border-rose-200"
                : selectedStudent.chancesRemaining === 1
                ? "bg-amber-100 text-amber-700 border border-amber-200"
                : "bg-emerald-100 text-emerald-700 border border-emerald-200"
            }`}>
              {selectedStudent.chancesRemaining} / 3 Chances Left
            </span>
          </div>
        )}

        {/* Messages */}
        {message && (
          <div className={`p-3 rounded-xl border text-xs flex items-start space-x-2.5 ${
            message.type === "success" 
              ? "bg-emerald-50 border-emerald-100 text-emerald-800"
              : "bg-rose-50 border-rose-100 text-rose-800"
          }`}>
            {message.type === "success" ? (
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <span className="leading-relaxed">{message.text}</span>
          </div>
        )}

        {/* Student actions depending on their chances status */}
        {/* Hidden Camera Input Removed - Using Capacitor Native Camera */}

        {/* Verification Pipeline manages its own camera UI states */}
        {selectedStudent && selectedStudent.chancesRemaining === 0 && !selectedStudent.checkedInSession ? (
          <div className="space-y-3 pt-1">
            <div className="bg-rose-50 border border-rose-150 rounded-xl p-4 text-xs text-rose-800 space-y-1">
              <p className="font-bold flex items-center">
                <AlertTriangle className="w-4 h-4 text-rose-600 mr-1.5 shrink-0" />
                Attendance Engine Locked
              </p>
              <p>You have exhausted all 3 registration attempts. Your terminal is locked to prevent unauthorized off-site attendance.</p>
            </div>
            {selectedStudent.requestingReattempt ? (
              <div className="w-full bg-amber-50 border border-amber-100 p-3.5 rounded-xl text-xs text-amber-800 font-bold flex items-center justify-center space-x-2 animate-pulse">
                <RefreshCw className="w-4 h-4 animate-spin-slow text-amber-600" />
                <span>Re-attempt request sent. Awaiting Faculty unlock...</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRequestClick}
                disabled={isRequesting}
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-md shadow-indigo-100"
              >
                <span>{isRequesting ? "Transmitting override..." : "Request Faculty Overwrite"}</span>
              </button>
            )}
          </div>
        ) : selectedStudent && selectedStudent.checkedInSession ? (
          <div className="bg-emerald-50 border border-emerald-150 rounded-xl p-4 text-xs text-emerald-800 flex items-center space-x-2">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-extrabold">Attendance Checked In</p>
              <p className="text-emerald-700 mt-0.5">Your physical presence has been verified. You may close this app.</p>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleMarkAttendance}
            disabled={isLoading || !activeSession}
            className={`w-full py-3.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center space-x-2.5 tracking-wide cursor-pointer transition-all ${
              activeSession 
                ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-150"
                : "bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200"
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>{isLoading ? "Verifying anti-proxy layers..." : "Submit Campus Attendance"}</span>
          </button>
        )}
      </div>

    </div>
  );
};
