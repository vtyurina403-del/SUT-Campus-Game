package io.github.vtyurina403.sutrevisit;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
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
        game.evaluateJavascript("(()=>{"
                + "if(!document.getElementById('boot')?.hidden)return false;"
                + "if(campusMap.active){ui.atlasExit.click();return true;}"
                + "if(!paused){setPause(true);return true;}"
                + "return false;})()", consumed -> {
            if (!"true".equals(consumed)) moveTaskToBack(true);
        });
    }

    @Override public void onBackPressed() { back(); }

    @Override protected void onPause() {
        game.evaluateJavascript("if(document.getElementById('boot')?.hidden&&!paused)setPause(true)", null);
        game.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        game.onResume();
    }

    @Override protected void onDestroy() {
        ((ViewGroup) game.getParent()).removeView(game);
        game.destroy();
        super.onDestroy();
    }
}
