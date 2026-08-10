import { registerPlugin, PluginListenerHandle } from '@capacitor/core';

export interface CameraPreviewOptions {
  position?: 'front' | 'rear';
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  disableAudio?: boolean;
  enableOpacity?: boolean;
}

export interface CameraPreviewPictureOptions {
  quality?: number;
}

export interface FrameAnalyzedResult {
  value: string; // Base64 JPEG string
}

export interface AttendAICameraPlugin {
  requestPermissions(): Promise<{ camera: 'granted' | 'denied' | 'prompt' }>;
  checkPermissions(): Promise<{ camera: 'granted' | 'denied' | 'prompt' }>;
  start(options: CameraPreviewOptions): Promise<void>;
  stop(): Promise<void>;
  capture(options: CameraPreviewPictureOptions): Promise<{ value: string }>;
  addListener(
    eventName: 'onFrameAnalyzed',
    listenerFunc: (result: FrameAnalyzedResult) => void
  ): Promise<PluginListenerHandle> & PluginListenerHandle;
}

const AttendAICamera = registerPlugin<AttendAICameraPlugin>('AttendAICamera');

export class CameraService {
  static async requestPermissions() {
    return AttendAICamera.requestPermissions();
  }

  static async checkPermissions() {
    return AttendAICamera.checkPermissions();
  }

  static async start(options: CameraPreviewOptions) {
    try {
      await AttendAICamera.start(options);
    } catch (e: any) {
      throw e;
    }
  }

  static async stop() {
    try {
      await AttendAICamera.stop();
    } catch (e: any) {
      throw e;
    }
  }

  static async capture(options: CameraPreviewPictureOptions) {
    try {
      const result = await AttendAICamera.capture(options);
      console.log("[CAPTURE-7] Native -> React Bridge (CameraService received)");
      return result;
    } catch (e: any) {
      if (e.message === 'PHASE_2_NOT_IMPLEMENTED') {
        throw new Error('Camera Phase 2: Capture Not Implemented');
      }
      throw e;
    }
  }

  static addListener(
    eventName: 'onFrameAnalyzed',
    listenerFunc: (result: FrameAnalyzedResult) => void
  ) {
    return AttendAICamera.addListener(eventName, (result) => {
      console.log("[VERIFY-5] Event received in CameraService");
      listenerFunc(result);
    });
  }
}
