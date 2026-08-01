import { registerPlugin } from '@capacitor/core';

export interface WifiInfo {
  connected: boolean;
  ssid: string;
  bssid: string;
}

export interface WifiVerifierPlugin {
  getCurrentWifi(): Promise<WifiInfo>;
}

const WifiVerifier = registerPlugin<WifiVerifierPlugin>('WifiVerifier');

export default WifiVerifier;
