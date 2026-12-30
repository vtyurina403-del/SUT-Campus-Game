package io.github.vtyurina403.sutrevisit;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

public final class GameActivity extends Activity {
    private static final String HOME = "file:///android_asset/game.html";
    private WebView game;
    private boolean resumed;
    private boolean rideRequested;
    private boolean listening;
    private SensorManager sensors;
    private final RideShake shake = new RideShake();
    private final SensorEventListener rideListener = new SensorEventListener() {
        @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}

        @Override public void onSensorChanged(SensorEvent event) {
            if (!listening || !resumed || isFinishing()) return;
            float[] v = event.values;
            if (shake.sample(event.timestamp / 1000000L, v[0], v[1], v[2]) && HOME.equals(game.getUrl())) {
                // Send one discrete game action. No raw sensor stream enters the page.
                game.evaluateJavascript("window.dispatchEvent(new Event('sutrideshake'))", null);
            }
        }
    };

    private void syncSensor() {
        if (!(resumed && rideRequested)) {
            if (listening) sensors.unregisterListener(rideListener);
            listening = false;
        } else if (!listening) {
            if (sensors == null) sensors = getSystemService(SensorManager.class);
            if (sensors == null) return;
            Sensor sensor = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            if (sensor == null) return; // The in-game button is always available.
            shake.reset();
            try {
                listening = sensors.registerListener(rideListener, sensor, 20000); // 50 Hz
            } catch (SecurityException restricted) {
                listening = false; // A device policy can restrict access.
            }
        }
    }

    // Match two opposing impulses, in any screen orientation, against a moving
    // gravity baseline. Keep this equivalent to the web fallback in run-motion.js.
    static final class RideShake {
        private float gx, gy, gz, bx, by, bz, px, py, pz;
        private long previous, peak, until;

        void reset() { previous = peak = until = -1; }

        boolean sample(long ms, float x, float y, float z) {
            if (!Float.isFinite(x) || !Float.isFinite(y) || !Float.isFinite(z)) return false;
            if (ms <= previous) return false;
            if (previous < 0 || ms - previous > 340) {
                gx = x; gy = y; gz = z;
                peak = -1;
            }
            // The return stroke must reverse against the same gravity baseline.
            // A single tap can otherwise look like two opposing impulses.
            if (ms - peak > 340) peak = -1;
            if (peak < 0) { bx = gx; by = gy; bz = gz; }
            float dt = ms - previous, blend = dt / (240f + dt);
            gx += (x - gx) * blend; gy += (y - gy) * blend; gz += (z - gz) * blend;
            previous = ms;
            if (ms < until) return false;
            x -= bx; y -= by; z -= bz;
            float power = x*x + y*y + z*z;
            if (peak < 0) {
                if (power < 2.25f * 2.25f) return false;
                peak = ms;
                px = x; py = y; pz = z;
            } else if (ms - peak >= 35 && power >= 1.8f * 1.8f
                    && x*px + y*py + z*pz < -0.5 * Math.sqrt(power * (px*px + py*py + pz*pz))) {
                peak = -1;
                until = ms + 750;
                return true;
            }
            return false;
        }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xff152438);
        game = new WebView(this);
        game.setBackgroundColor(0xff152438);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setVerticalScrollBarEnabled(false);
        game.setHorizontalScrollBarEnabled(false);
        frame.addView(game, new FrameLayout.LayoutParams(-1, -1));
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 28) {
            frame.setOnApplyWindowInsetsListener((v, insets) -> {
                DisplayCutout notch = insets.getDisplayCutout();
                int keyboard = Build.VERSION.SDK_INT >= 30
                        ? insets.getInsets(WindowInsets.Type.ime()).bottom : 0;
                v.setPadding(notch == null ? 0 : notch.getSafeInsetLeft(),
                        notch == null ? 0 : notch.getSafeInsetTop(),
                        notch == null ? 0 : notch.getSafeInsetRight(),
                        Math.max(keyboard, notch == null ? 0 : notch.getSafeInsetBottom()));
                return insets;
            });
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        WebSettings s = game.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowContentAccess(false);
        // Packaged android_asset resources stay readable without filesystem access.
        s.setAllowFileAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setBlockNetworkLoads(true);
        s.setSupportMultipleWindows(false);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (HOME.equals(uri.toString())) return false;
                if ("sutgame://motion/on".equals(uri.toString()) || "sutgame://motion/off".equals(uri.toString())) {
                    if (request.isForMainFrame() && HOME.equals(web.getUrl()) && !isFinishing()) {
                        rideRequested = "/on".equals(uri.getPath());
                        syncSensor();
                    }
                    return true;
                }
                // Private navigation from the bundled game's exit confirmation.
                // Do not expose a native JavaScript object or forward the URI to Android.
                if ("sutgame://exit".equals(uri.toString())) {
                    if (request.isForMainFrame() && HOME.equals(web.getUrl()) && !isFinishing()) {
                        if (isTaskRoot()) finishAndRemoveTask();
                        else finish();
                    }
                    return true;
                }
                if (request.isForMainFrame() && request.hasGesture() && allowed(uri.toString())) {
                    String action = "mailto".equals(uri.getScheme()) ? Intent.ACTION_SENDTO : Intent.ACTION_VIEW;
                    try {
                        startActivity(new Intent(action, uri));
                    } catch (ActivityNotFoundException e) {
                        Toast.makeText(GameActivity.this, "未找到可打开此链接的应用", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }
        });
        game.loadUrl(HOME);
    }

    private static boolean allowed(String url) {
        switch (url) {
            case "https://github.com/vtyurina403-del/SUT-Digital-Twin":
            case "https://github.com/vtyurina403-del/SUT-Digital-Twin/releases":
            case "https://github.com/arecibo-sys/voxel-robot-arena":
            case "https://github.com/cktang88/voxel-castle-defense":
            case "https://creativecommons.org/licenses/by-nc/4.0/":
            case "mailto:Zsir8311251@foxmail.com":
                return true;
            default:
                return false;
        }
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller == null) return;
            controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        }
    }

    private void back() {
        if (isFinishing()) return;
        game.evaluateJavascript("(()=>{"
                + "if(typeof window.sutBack==='function' && window.sutBack()===true)return true;"
                + "if(!document.getElementById('boot')?.hidden)return false;"
                + "if(campusMap.active){ui.atlasExit.click();return true;}"
                + "if(!paused){setPause(true);return true;}"
                + "return false;})()", consumed -> {
            if (!isFinishing() && !isDestroyed() && !"true".equals(consumed)) moveTaskToBack(true);
        });
    }

    @Override public void onBackPressed() { back(); }

    @Override protected void onPause() {
        resumed = false;
        syncSensor();
        if (!isFinishing()) {
            game.evaluateJavascript("if(document.getElementById('boot')?.hidden&&!paused"
                    + "&&!document.getElementById('welcome')?.getClientRects().length)setPause(true)", null);
        }
        game.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        game.onResume();
        resumed = true;
        syncSensor();
    }

    @Override protected void onDestroy() {
        rideRequested = false;
        syncSensor();
        ((ViewGroup) game.getParent()).removeView(game);
        game.destroy();
        super.onDestroy();
    }
}
