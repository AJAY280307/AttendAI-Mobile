package com.attendai.app

import android.Manifest
import android.content.Context
import android.net.wifi.WifiManager
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

@CapacitorPlugin(
    name = "WifiVerifier",
    permissions = [
        Permission(
            strings = [
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            ],
            alias = "location"
        )
    ]
)
class WifiVerifierPlugin : Plugin() {

    @PluginMethod
    fun getCurrentWifi(call: PluginCall) {
        if (getPermissionState("location") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("location", call, "permissionCallback")
            return
        }
        getWifiInfo(call)
    }

    @PermissionCallback
    fun permissionCallback(call: PluginCall) {
        if (getPermissionState("location") == com.getcapacitor.PermissionState.GRANTED) {
            getWifiInfo(call)
        } else {
            call.reject("Permissions denied for location, which is required for WiFi info.")
        }
    }

    private fun getWifiInfo(call: PluginCall) {
        try {
            val wifiManager = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
            val wifiInfo = wifiManager.connectionInfo
            
            val js = JSObject()
            if (wifiInfo != null && wifiInfo.networkId != -1) {
                var ssid = wifiInfo.ssid ?: ""
                // Android adds quotes around SSID sometimes
                if (ssid.startsWith("\"") && ssid.endsWith("\"")) {
                    ssid = ssid.substring(1, ssid.length - 1)
                }
                
                js.put("connected", true)
                js.put("ssid", ssid)
                js.put("bssid", wifiInfo.bssid ?: "")
            } else {
                js.put("connected", false)
                js.put("ssid", "")
                js.put("bssid", "")
            }
            call.resolve(js)
        } catch (e: Exception) {
            call.reject("Error reading WiFi: " + e.message)
        }
    }
}
