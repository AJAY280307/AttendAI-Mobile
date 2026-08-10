package com.attendai.app;

import android.Manifest;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.util.Base64;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageCapture;
import androidx.camera.core.ImageCaptureException;
import androidx.camera.core.ImageProxy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.common.util.concurrent.ListenableFuture;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "AttendAICamera",
    permissions = {
        @Permission(
            strings = { Manifest.permission.CAMERA },
            alias = "camera"
        )
    }
)
public class CameraPlugin extends Plugin {

    private ProcessCameraProvider cameraProvider;
    private ImageCapture imageCapture;
    private ImageAnalysis imageAnalysis;
    private ExecutorService cameraExecutor;
    private Bitmap latestFrame = null;
    private final Object frameLock = new Object();

    @Override
    public void load() {
        super.load();
        cameraExecutor = Executors.newSingleThreadExecutor();

        // TEMPORARY DEBUG HOOK - EXECUTING EMBEDDING ENGINE TESTS
        new Thread(() -> {
            new EmbeddingTestHelper(getContext()).runFullTest();
        }).start();
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            call.reject("Permission not granted");
            return;
        }

        getActivity().runOnUiThread(() -> {
            try {
                ListenableFuture<ProcessCameraProvider> cameraProviderFuture = ProcessCameraProvider.getInstance(getContext());
                cameraProviderFuture.addListener(() -> {
                    try {
                        cameraProvider = cameraProviderFuture.get();
                        cameraProvider.unbindAll();

                        imageCapture = new ImageCapture.Builder()
                                .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                                .build();

                        imageAnalysis = new ImageAnalysis.Builder()
                                .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                                .build();

                        imageAnalysis.setAnalyzer(cameraExecutor, new ImageAnalysis.Analyzer() {
                            private long lastAnalyzedTimestamp = 0L;

                            @Override
                            public void analyze(@NonNull ImageProxy imageProxy) {
                                long currentTime = System.currentTimeMillis();
                                if (currentTime - lastAnalyzedTimestamp < 500) { 
                                    imageProxy.close();
                                    return;
                                }
                                lastAnalyzedTimestamp = currentTime;

                                try {
                                    Log.d("AttendAICamera", "[VERIFY-1] Frame received from CameraX");
                                    ImageProxy.PlaneProxy plane = imageProxy.getPlanes()[0];
                                    ByteBuffer buffer = plane.getBuffer();
                                    buffer.rewind();
                                    int pixelStride = plane.getPixelStride();
                                    int rowStride = plane.getRowStride();
                                    int width = imageProxy.getWidth();
                                    int height = imageProxy.getHeight();

                                    Bitmap bitmap;
                                    if (rowStride == width * pixelStride) {
                                        bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
                                        bitmap.copyPixelsFromBuffer(buffer);
                                    } else {
                                        // Hardware row padding detected; adjust width to match stride, then crop
                                        int paddedWidth = rowStride / pixelStride;
                                        Bitmap paddedBitmap = Bitmap.createBitmap(paddedWidth, height, Bitmap.Config.ARGB_8888);
                                        paddedBitmap.copyPixelsFromBuffer(buffer);
                                        bitmap = Bitmap.createBitmap(paddedBitmap, 0, 0, width, height);
                                        paddedBitmap.recycle();
                                    }
                                    Log.d("AttendAICamera", "[VERIFY-2] Bitmap conversion successful\nWidth: " + bitmap.getWidth() + "\nHeight: " + bitmap.getHeight() + "\nRotation: " + imageProxy.getImageInfo().getRotationDegrees());

                                    int rotationDegrees = imageProxy.getImageInfo().getRotationDegrees();
                                    Bitmap rotatedBitmap = bitmap;
                                    if (rotationDegrees != 0) {
                                        Matrix matrix = new Matrix();
                                        matrix.postRotate(rotationDegrees);
                                        rotatedBitmap = Bitmap.createBitmap(bitmap, 0, 0, bitmap.getWidth(), bitmap.getHeight(), matrix, true);
                                        bitmap.recycle();
                                    }
                                    
                                    synchronized (frameLock) {
                                        if (latestFrame != null) {
                                            latestFrame.recycle();
                                        }
                                        latestFrame = Bitmap.createBitmap(rotatedBitmap);
                                        Log.d("AttendAICamera", "[FRAME-1] latestFrame Updated\nWidth: " + latestFrame.getWidth() + "\nHeight: " + latestFrame.getHeight());
                                    }

                                    ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
                                    // Compress to JPEG with moderate quality for continuous processing
                                    rotatedBitmap.compress(Bitmap.CompressFormat.JPEG, 60, outputStream);
                                    byte[] jpegBytes = outputStream.toByteArray();
                                    String base64Image = Base64.encodeToString(jpegBytes, Base64.NO_WRAP);
                                    Log.d("AttendAICamera", "[VERIFY-3] Base64 generated\nBase64 length: " + base64Image.length() + "\nJPEG size: " + jpegBytes.length);

                                    JSObject ret = new JSObject();
                                    ret.put("value", base64Image);
                                    notifyListeners("onFrameAnalyzed", ret);
                                    Log.d("AttendAICamera", "[VERIFY-4] Event emitted");

                                    rotatedBitmap.recycle();
                                } catch (Exception e) {
                                    e.printStackTrace();
                                } finally {
                                    imageProxy.close();
                                }
                            }
                        });

                        CameraSelector cameraSelector = CameraSelector.DEFAULT_FRONT_CAMERA;
                        cameraProvider.bindToLifecycle(getActivity(), cameraSelector, imageCapture, imageAnalysis);
                        Log.d("AttendAICamera", "Camera Started");
                        Log.d("AttendAICamera", "ImageAnalysis Started");

                        call.resolve();
                    } catch (Exception e) {
                        call.reject("Camera setup failed: " + e.getMessage());
                    }
                }, ContextCompat.getMainExecutor(getContext()));

            } catch (Exception e) {
                call.reject("Error starting camera: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                if (cameraProvider != null) {
                    cameraProvider.unbindAll();
                    cameraProvider = null;
                }
                if (imageAnalysis != null) {
                    imageAnalysis.clearAnalyzer();
                    imageAnalysis = null;
                }
                imageCapture = null;
                synchronized (frameLock) {
                    if (latestFrame != null) {
                        latestFrame.recycle();
                        latestFrame = null;
                    }
                }
                Log.d("AttendAICamera", "Camera Closed");
                call.resolve();
            } catch (Exception e) {
                call.reject("Error stopping camera: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void capture(PluginCall call) {

        Log.e(
            "AttendAICamera",
            "==================== CAPTURE METHOD EXECUTED ===================="
        );

        takePicture(call);
    }

    @PluginMethod
    public void captureSample(PluginCall call) {
        takePicture(call);
    }

    private void takePicture(PluginCall call) {
        Bitmap capturedFrame = null;
        synchronized (frameLock) {
            if (latestFrame != null) {
                capturedFrame = Bitmap.createBitmap(latestFrame);
                Log.d("AttendAICamera", "[FRAME-2] Capture Requested\nlatestFrame Available: YES");
            } else {
                Log.d("AttendAICamera", "[FRAME-2] Capture Requested\nlatestFrame Available: NO");
            }
        }
        
        if (capturedFrame == null) {
            call.reject("NO_FRAME_AVAILABLE");
            return;
        }

        try {
            Log.d("AttendAICamera", "[FRAME-3] Compressing latestFrame");
            ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
            capturedFrame.compress(Bitmap.CompressFormat.JPEG, 80, outputStream);
            byte[] jpegBytes = outputStream.toByteArray();
            
            Log.d("AttendAICamera", "[FRAME-4] JPEG Size: " + jpegBytes.length);
            
            String base64Image = Base64.encodeToString(jpegBytes, Base64.NO_WRAP);
            
            Log.d("AttendAICamera", "[FRAME-5] Base64 Length: " + base64Image.length());
            
            JSObject ret = new JSObject();
            ret.put("value", base64Image);
            
            Log.d("AttendAICamera", "[FRAME-6] Returned to React");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Capture processing failed: " + e.getMessage());
        } finally {
            if (capturedFrame != null) {
                capturedFrame.recycle();
            }
        }
    }

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        JSObject ret = new JSObject();
        PermissionState state = getPermissionState("camera");
        if (state == PermissionState.GRANTED) {
            ret.put("camera", "granted");
        } else if (state == PermissionState.DENIED) {
            ret.put("camera", "denied");
        } else {
            ret.put("camera", "prompt");
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("camera", "granted");
            call.resolve(ret);
        } else {
            requestPermissionForAlias("camera", call, "cameraPermsCallback");
        }
    }

    @PermissionCallback
    private void cameraPermsCallback(PluginCall call) {
        checkPermissions(call);
    }
}
