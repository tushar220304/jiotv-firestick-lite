package com.jiotvfiresticklite

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.modules.core.DeviceEventManagerModule

class TVKeyEventModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "TVKeyEvent"

    init {
        sReactContext = reactContext
    }

    companion object {
        private var sReactContext: ReactApplicationContext? = null

        fun emitKeyDown(keyCode: Int) {
            val ctx = sReactContext ?: return
            try {
                if (ctx.hasActiveReactInstance()) {
                    val params = Arguments.createMap().apply {
                        putInt("keyCode", keyCode)
                    }
                    ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                        .emit("onTVKeyDown", params)
                }
            } catch (_: Exception) {
                // Ignore if react context is not ready
            }
        }
    }
}
