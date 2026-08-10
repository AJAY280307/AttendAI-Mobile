import React, { useState, useEffect, useRef } from "react";
import { Student, Session, AuditLog } from "../types";
import { Wifi, Camera, Eye, AlertTriangle, CheckCircle, RefreshCw, Smartphone, UserCheck, ShieldCheck } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { CameraService } from '../CameraService';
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
      if (detectionIntervalRef.current) {
        if (typeof detectionIntervalRef.current === 'number') clearInterval(detectionIntervalRef.current);
        else if (detectionIntervalRef.current.remove) detectionIntervalRef.current.remove();
      }
      if (Capacitor.isNativePlatform()) {
        CameraService.stop().catch(() => {});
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
  const autoCaptureTriggeredRef = useRef(false);

  const blinkStateRef = useRef<'WAITING_FOR_OPEN' | 'OPEN' | 'CLOSED' | 'VERIFIED'>('WAITING_FOR_OPEN');
  const blinkVerifiedRef = useRef(false);
  const BLINK_OPEN_THRESHOLD = 0.70;
  const BLINK_CLOSED_THRESHOLD = 0.30;

  const resetBlinkState = () => {
    if (blinkStateRef.current !== 'WAITING_FOR_OPEN') {
      console.log("[BLINK] STATE RESET");
    }
    blinkStateRef.current = 'WAITING_FOR_OPEN';
    blinkVerifiedRef.current = false;
  };

  const handleValidFace = (face: any) => {
    setFaceDetected(true);

    if (blinkVerifiedRef.current) {
      setFaceStatus("Blink Verified");
      return;
    }

    const leftEye = face.leftEyeOpenProbability;
    const rightEye = face.rightEyeOpenProbability;

    console.log(`[BLINK] left=${leftEye} right=${rightEye} state=${blinkStateRef.current}`);

    if (leftEye == null || rightEye == null) {
      setFaceStatus(blinkStateRef.current === 'CLOSED' ? "Opening Eyes..." : "Please Blink");
      return;
    }

    const bothEyesOpen = leftEye >= BLINK_OPEN_THRESHOLD && rightEye >= BLINK_OPEN_THRESHOLD;
    const bothEyesClosed = leftEye <= BLINK_CLOSED_THRESHOLD && rightEye <= BLINK_CLOSED_THRESHOLD;

    if (bothEyesOpen) {
      console.log("[BLINK] BOTH EYES OPEN");
    } else if (bothEyesClosed) {
      console.log("[BLINK] BOTH EYES CLOSED");
    }

    const prevState = blinkStateRef.current;

    if (blinkStateRef.current === 'WAITING_FOR_OPEN') {
      if (bothEyesOpen) {
        blinkStateRef.current = 'OPEN';
      }
    } else if (blinkStateRef.current === 'OPEN') {
      if (bothEyesClosed) {
        blinkStateRef.current = 'CLOSED';
      }
    } else if (blinkStateRef.current === 'CLOSED') {
      if (bothEyesOpen) {
        blinkStateRef.current = 'VERIFIED';
        blinkVerifiedRef.current = true;
      }
    }

    if (prevState !== blinkStateRef.current) {
      console.log(`[BLINK] State changed to ${blinkStateRef.current}`);
    }

    if (blinkStateRef.current === 'VERIFIED') {
      console.log("[BLINK] BLINK VERIFIED");
      setFaceStatus("Blink Verified");

      if (!autoCaptureTriggeredRef.current) {
        autoCaptureTriggeredRef.current = true;
        console.log("[AUTO-CAPTURE-1] Blink verified - automatic capture triggered");

        if (detectionIntervalRef.current) {
          if (typeof detectionIntervalRef.current === 'number') {
            clearInterval(detectionIntervalRef.current);
          } else if (detectionIntervalRef.current.remove) {
            detectionIntervalRef.current.remove();
          }
          detectionIntervalRef.current = null;
        }

        setIsDetecting(false);

        setTimeout(async () => {
          try {
            console.log("[AUTO-CAPTURE-2] Calling captureImageFromPreview()");
            await captureImageFromPreview();
            console.log("[AUTO-CAPTURE-3] Automatic capture completed");
          } catch (captureError) {
            console.error("[AUTO-CAPTURE-ERROR] Automatic capture failed", captureError);
            autoCaptureTriggeredRef.current = false;
            setMessage({
              type: "error",
              text: "Automatic face capture failed. Please try again."
            });
          }
        }, 500);
      }
    } else if (blinkStateRef.current === 'CLOSED') {
      setFaceStatus("Opening Eyes...");
    } else {
      setFaceStatus("Please Blink");
    }
  };

  const startFaceDetectionLoop = async () => {
    autoCaptureTriggeredRef.current = false;
    setFaceStatus("Searching...");
    setFaceDetected(false);
    
    console.log("[LISTENER-1] startFaceDetectionLoop called");

    if (detectionIntervalRef.current) {
      if (typeof detectionIntervalRef.current === 'number') {
        clearInterval(detectionIntervalRef.current);
      } else if (detectionIntervalRef.current.remove) {
        detectionIntervalRef.current.remove();
      }
      detectionIntervalRef.current = null;
    }

    console.log("[LISTENER-2] Registering onFrameAnalyzed listener");

    detectionIntervalRef.current = await CameraService.addListener('onFrameAnalyzed', async (result) => {
      try {
        console.log("[VERIFY-6] Frame received by StudentSimulator");
        const base64Image = result.value;
        if (!base64Image) {
           console.error("❌ Failed Stage 6\nExact file: StudentSimulator.tsx\nExact reason: Received empty base64 string");
           return;
        }

        const fileName = 'temp_frame.jpg';
        let savedFile;
        try {
          savedFile = await Filesystem.writeFile({
            path: fileName,
            data: base64Image,
            directory: Directory.Cache
          });
          const approxSize = Math.round(base64Image.length * 3 / 4);
          console.log(`[VERIFY-7] Image written\nFile path: ${savedFile.uri}\nFile size: ${approxSize}`);
        } catch (fsErr) {
          console.error(`❌ Failed Stage 7\nExact file: StudentSimulator.tsx\nExact reason: Filesystem exception\nExact exception: ${fsErr}`);
          return;
        }

        console.log("[VERIFY-8] ML Kit invoked");
        let detectResult;
        const t0 = performance.now();
        try {
          detectResult = await FaceDetection.processImage({
            path: savedFile.uri,
            performanceMode: 1, // FAST
            enableTracking: true,
            classificationMode: 2, // ALL (for eyes open probability)
          });
          const t1 = performance.now();
          console.log(`[VERIFY-9] ML Kit response\nFaces detected: ${detectResult.faces.length}\nPlugin execution time: ${Math.round(t1 - t0)}ms`);
        } catch (pluginErr) {
          console.error(`❌ Failed Stage 9\nExact file: StudentSimulator.tsx\nExact reason: Plugin exception\nExact exception: ${pluginErr}`);
          return;
        }

        const faces = detectResult.faces;

        const imageMetadata = await new Promise<{width: number, height: number}>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ width: img.width, height: img.height });
          img.onerror = () => resolve({ width: 1000, height: 1000 });
          img.src = `data:image/jpeg;base64,${base64Image}`;
        });
        
        if (faces.length === 0) {
          setFaceStatus("No Face Detected");
          setFaceDetected(false);
          resetBlinkState();
        } else if (faces.length > 1) {
          setFaceStatus("Multiple Faces Detected");
          setFaceDetected(false);
          resetBlinkState();
        } else {
          const face = faces[0];
          console.log("[VERIFY-10]");
          console.log("Face Found = YES");
          console.log("Face Count = " + faces.length);
          console.log("Bounding Box =", face.bounds);
          console.log("Left Eye Probability =", face.leftEyeOpenProbability);
          console.log("Right Eye Probability =", face.rightEyeOpenProbability);
          console.log("Head Rotation X =", face.headEulerAngleX);
          console.log("Head Rotation Y =", face.headEulerAngleY);
          console.log("Head Rotation Z =", face.headEulerAngleZ);
          
          if (face.bounds) {
             const faceWidth = face.bounds.right - face.bounds.left;
             const faceHeight = face.bounds.bottom - face.bounds.top;
             
             // 1. Margins for bounding box bleed (5%)
             const marginX = imageMetadata.width * 0.05;
             const marginY = imageMetadata.height * 0.05;
             
             // 2. Minimum acceptable face size (15% of the shortest image dimension)
             const minFaceSize = Math.min(imageMetadata.width, imageMetadata.height) * 0.15;

             // 3. Center deviations (allow face to be within 35% of the frame's center)
             const faceCenterX = face.bounds.left + (faceWidth / 2);
             const faceCenterY = face.bounds.top + (faceHeight / 2);
             const maxDeviationX = imageMetadata.width * 0.35;
             const maxDeviationY = imageMetadata.height * 0.35;

             if (
               face.bounds.left < -marginX || 
               face.bounds.top < -marginY || 
               face.bounds.right > imageMetadata.width + marginX || 
               face.bounds.bottom > imageMetadata.height + marginY
             ) {
               setFaceStatus("Center Your Face");
               setFaceDetected(false);
               resetBlinkState();
             } else if (Math.abs(faceCenterX - (imageMetadata.width / 2)) > maxDeviationX || 
                        Math.abs(faceCenterY - (imageMetadata.height / 2)) > maxDeviationY) {
               setFaceStatus("Center Your Face");
               setFaceDetected(false);
               resetBlinkState();
             } else if (faceWidth < minFaceSize || faceHeight < minFaceSize) {
               setFaceStatus("Move Closer");
               setFaceDetected(false);
               resetBlinkState();
             } else {
               handleValidFace(face);
             }
          } else {
             handleValidFace(face);
          }
        }
      } catch (err) {
        console.warn("[Verification] ML Kit detection error", err);
      }
    });
    
    console.log("[LISTENER-3] Listener registration completed");
    console.log(`[LISTENER-X] detectionIntervalRef.current is non-null: ${!!detectionIntervalRef.current}`);
  };

  const startNativeCamera = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        const box = document.getElementById('cameraPreviewBox');
        const rect = box?.getBoundingClientRect();
        
        let permStatus = await CameraService.checkPermissions();
        if (permStatus.camera !== 'granted') {
           permStatus = await CameraService.requestPermissions();
           if (permStatus.camera !== 'granted') {
             setCameraPhase("idle");
             setMessage({ type: "error", text: "Camera permission is required." });
             return;
           }
        }

        const cameraPreviewOptions = {
          position: 'front' as const,
          toBack: true,
          x: rect ? Math.round(rect.left) : 0,
          y: rect ? Math.round(rect.top) : 0,
          width: rect ? Math.round(rect.width) : window.screen.width,
          height: rect ? Math.round(rect.height) : 300,
          disableAudio: true,
          enableOpacity: false
        };

        setIsDetecting(true);
        await startFaceDetectionLoop();

        console.log("[LISTENER-4] Camera start requested");
        await CameraService.start(cameraPreviewOptions);
        console.log("[LISTENER-5] Camera start completed");
      } else {
        // Web mock
        setFaceStatus("Face Detected");
        setFaceDetected(true);
      }
    } catch (err: any) {
      console.warn("Camera start failed", err);
      setCameraPhase("idle");
      setMessage({ type: "error", text: err.message || "Camera failed to start." });
    }
  };

  const handleLiveImageCapture = async () => {
    setCameraPhase("preview"); // Update React State first to mount the DOM container
    // Allow React a cycle to mount the cameraPreviewBox so we can extract its dimensions
    setTimeout(() => {
      startNativeCamera();
    }, 150);
  };

  const captureImageFromPreview = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
  
        console.log("[CAPTURE-1] Capture button click received");
  
        const result = await CameraService.capture({ quality: 90 });
  
        console.log("[CAPTURE-7] Native -> React Bridge (StudentSimulator.tsx received)");
  
        let imageData = result.value;
  
        // IMAGE DEBUGGING
        console.log("[IMAGE-DEBUG] Type:", typeof imageData);
        console.log("[IMAGE-DEBUG] Length:", imageData ? imageData.length : 0);
        console.log(
          "[IMAGE-DEBUG] First 50 chars:",
          imageData ? imageData.substring(0, 50) : "EMPTY"
        );
        console.log(
          "[IMAGE-DEBUG] Last 20 chars:",
          imageData ? imageData.substring(imageData.length - 20) : "EMPTY"
        );
  
        if (detectionIntervalRef.current) {
          if (typeof detectionIntervalRef.current === 'number') {
            clearInterval(detectionIntervalRef.current);
          } else if (detectionIntervalRef.current.remove) {
            detectionIntervalRef.current.remove();
          }
  
          detectionIntervalRef.current = null;
        }
  
        setIsDetecting(false);
  
        console.log(
          `[CAPTURE-8] React State\ncapturedImage.length: ${
            imageData ? imageData.length : 0
          }`
        );
  
        const finalSrc = `data:image/jpeg;base64,${imageData}`;
  
        console.log(
          "[CAPTURE-9] Image Rendering\nActual src value:",
          finalSrc.substring(0, 50) + "..."
        );
  
        setLiveImage(finalSrc);
  
      } else {
  
        // Web mock
        setLiveImage(
          "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200"
        );
      }
  
      setCameraPhase("preview");
      setMessage(null);
  
    } catch (err) {
      console.error("[CAPTURE-ERROR]", err);
  
      setMessage({
        type: "error",
        text: "Capture failed."
      });
    }
  };

  const handleRetake = async () => {
    autoCaptureTriggeredRef.current = false;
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
    <div className={`${cameraPhase === 'preview' ? 'bg-transparent border-transparent shadow-none' : 'bg-white border-slate-200 shadow-sm'} border rounded-2xl p-6 relative overflow-hidden h-full flex flex-col justify-between hover:border-slate-300 transition-all duration-300`}>
      {/* 
        CRITICAL FIX FOR CAMERA PREVIEW:
        When the camera is active, it renders natively BEHIND the WebView.
        We must force the app's root backgrounds to be transparent so the camera is visible.
      */}
      {cameraPhase === 'preview' && (
        <style>{`
          body, html, #root { 
            background: transparent !important;
            overflow: hidden !important;
          }
          /* Cleanly target the App.tsx root wrapper and ambient background without relying on Tailwind arbitrary classes */
          #root > div, 
          #root > div > .fixed.inset-0 {
            background-color: transparent !important;
          }
        `}</style>
      )}

      {/* Decorative mobile scanner grids */}
      <div className={`absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 blur-3xl pointer-events-none rounded-full ${cameraPhase === 'preview' ? 'hidden' : ''}`}></div>
      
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
          <div className={`${cameraPhase === 'preview' ? 'bg-transparent' : 'bg-white'} border border-slate-200 rounded-2xl p-5 space-y-6 shadow-sm transition-colors duration-300`}>
            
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
                     {renderBadge(wifiConnected ? "Verified" : "Not Verified")}
                   </div>
                 </div>
               </div>
               
               {/* Step 2: Camera */}
               <div className="flex items-start space-x-4">
                 <div className="mt-1">
                   <Camera className={`w-5 h-5 ${cameraPhase === 'preview' ? 'text-emerald-500' : 'text-slate-400'}`} />
                 </div>
                 <div className="flex-1 space-y-3 pb-4 border-b border-slate-100">
                   <div className="flex items-center justify-between">
                     <h4 className="text-sm font-bold text-slate-700">2. Camera</h4>
                     {renderBadge(
                       cameraPhase === "preview" ? "Camera Running" : "Camera Closed"
                     )}
                   </div>
                   
                   <div className={`${cameraPhase === 'preview' ? 'bg-transparent' : 'bg-slate-50'} border border-slate-200 rounded-xl p-4 transition-colors duration-300`}>
                      {!liveImage ? (
                        cameraPhase === 'preview' ? (
                          <div className="flex flex-col space-y-3">
                            <div id="cameraPreviewBox" className="w-full h-64 bg-transparent rounded-lg overflow-hidden border border-slate-200"></div>
                            <button
                              type="button"
                              onClick={captureImageFromPreview}
                              disabled={!faceDetected}
                              className="w-full bg-indigo-600 border border-transparent text-white font-bold hover:bg-indigo-700 py-2.5 rounded-lg text-sm flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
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
                           <img 
                             src={liveImage} 
                             className="w-full h-full object-cover object-center rounded-xl" 
                             onLoad={() => console.log("[CAPTURE-10] UI\nImage renders successfully.")}
                             onError={(e) => console.error("❌ Failed Stage 10\nExact File: StudentSimulator.tsx\nExact Function: Image.onError\nRoot Cause: Image failed to load or decode in DOM. Likely invalid Base64 or unsupported format.")}
                           />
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

               {/* Step 3: Face Detection */}
               <div className="flex items-start space-x-4">
                 <div className="mt-1">
                   <UserCheck className={`w-5 h-5 ${faceDetected ? 'text-emerald-500' : 'text-slate-400'}`} />
                 </div>
                 <div className="flex-1 pb-4 border-b border-slate-100">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-slate-700">3. Face Detection</h4>
                      {renderBadge(faceStatus)}
                    </div>
                 </div>
               </div>

               {/* Step 4: Blink Detection */}
               <div className="flex items-start space-x-4">
                 <div className="mt-1">
                   <Eye className="w-5 h-5 text-slate-400" />
                 </div>
                 <div className="flex-1 pb-4 border-b border-slate-100">
                   <div className="flex items-center justify-between">
                     <h4 className="text-sm font-bold text-slate-700">4. Blink Detection</h4>
                     {renderBadge("Waiting for Next Phase")}
                   </div>
                 </div>
               </div>

               {/* Step 5: Attendance */}
               <div className="flex items-start space-x-4">
                 <div className="mt-1">
                   <ShieldCheck className="w-5 h-5 text-slate-400" />
                 </div>
                 <div className="flex-1">
                   <div className="flex items-center justify-between">
                     <h4 className="text-sm font-bold text-slate-700">5. Attendance</h4>
                     {renderBadge("Pending Verification")}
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
