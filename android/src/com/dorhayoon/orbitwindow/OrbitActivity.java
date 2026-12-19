package com.dorhayoon.orbitwindow;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Single WebView, entirely local content, no file access or JavaScript bridge. */
@SuppressWarnings("deprecation")
public final class OrbitActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int CAMERA_REQUEST = 16;
    private static final String VIDEO = PermissionRequest.RESOURCE_VIDEO_CAPTURE;
    private static final String CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; "
            + "connect-src 'self'; worker-src 'self'; img-src 'self' data: blob:; "
            + "style-src 'self' 'unsafe-inline'; font-src 'self'; media-src 'self' blob:; "
            + "frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";
    private WebView web;
    private PermissionRequest pending;
    private boolean resumed;
    private boolean requestingAndroidPermission;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::onBackPressed);
        }
        try {
            WebView.setWebContentsDebuggingEnabled(false);
            web = new WebView(this);
            web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
            web.setBackgroundColor(Color.rgb(3, 9, 21));
            web.setOverScrollMode(View.OVER_SCROLL_NEVER);
            web.setHorizontalScrollBarEnabled(false);
            web.setVerticalScrollBarEnabled(false);
            web.setSaveEnabled(false);
            WebSettings s = web.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setCacheMode(WebSettings.LOAD_NO_CACHE);
            s.setAllowContentAccess(false);
            s.setAllowFileAccess(false);
            s.setAllowFileAccessFromFileURLs(false);
            s.setAllowUniversalAccessFromFileURLs(false);
            s.setBlockNetworkLoads(true);
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            s.setJavaScriptCanOpenWindowsAutomatically(false);
            s.setGeolocationEnabled(false);
            s.setSupportZoom(false);
            s.setUserAgentString(s.getUserAgentString() + " OrbitWindow/1.0");
            CookieManager.getInstance().setAcceptCookie(false);
            web.setWebViewClient(new LocalClient());
            web.setWebChromeClient(new VideoClient());
            setContentView(web);
            web.loadUrl(HOME);
            Log.i("OrbitWindow", "Local viewer started");
        } catch (RuntimeException unavailable) {
            showFailure();
        }
    }

    private static boolean local(Uri uri) {
        return uri != null && "https".equals(uri.getScheme())
                && HOST.equals(uri.getEncodedAuthority());
    }

    private static String mime(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "text/javascript";
        if (path.endsWith(".wasm")) return "application/wasm";
        if (path.endsWith(".task") || path.endsWith(".bin")) return "application/octet-stream";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".ico")) return "image/x-icon";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".jpg")) return "image/jpeg";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".txt") || path.endsWith(".md")) return "text/plain";
        return null;
    }

    private static WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null,
                new ByteArrayInputStream(new byte[0]));
    }

    private final class LocalClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !HOME.equals(request.getUrl().toString());
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!local(url) || !"GET".equals(request.getMethod())) return blocked();
            String path = url.getPath();
            if (path == null || !path.matches("/[A-Za-z0-9_./-]+") || path.contains("..")
                    || path.contains("//") || (request.isForMainFrame() && !"/index.html".equals(path)))
                return blocked();
            String type = mime(path);
            if (type == null) return blocked();
            try {
                InputStream content = getAssets().open("web" + path);
                Map<String,String> headers = new HashMap<>();
                headers.put("Content-Security-Policy", CSP);
                headers.put("X-Content-Type-Options", "nosniff");
                headers.put("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
                headers.put("Referrer-Policy", "no-referrer");
                headers.put("Cache-Control", "no-store");
                return new WebResourceResponse(type, type.startsWith("text/") ? "UTF-8" : null,
                        200, "OK", headers, content);
            } catch (IOException unavailable) {
                Log.e("OrbitWindow", "A bundled resource is unavailable");
                return blocked();
            }
        }
        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (view == web && request.isForMainFrame()) showFailure();
        }
        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail why) {
            if (view == web) showFailure();
            return true;
        }
    }

    private final class VideoClient extends WebChromeClient {
        @Override public boolean onConsoleMessage(ConsoleMessage message) {
            if (message.messageLevel() == ConsoleMessage.MessageLevel.ERROR)
                Log.e("OrbitWindow", "Viewer script error");
            return true;
        }

        @Override public void onPermissionRequest(PermissionRequest request) {
            String[] resources = request.getResources();
            if (!resumed || web == null || !HOME.equals(web.getUrl()) || !local(request.getOrigin())
                    || pending != null || requestingAndroidPermission
                    || resources.length != 1 || !VIDEO.equals(resources[0])) {
                request.deny();
                return;
            }
            pending = request;
            if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                resolveVideo(true);
            } else {
                requestingAndroidPermission = true;
                requestPermissions(new String[] {Manifest.permission.CAMERA}, CAMERA_REQUEST);
            }
        }

        @Override public void onPermissionRequestCanceled(PermissionRequest request) {
            if (pending == request) pending = null;
        }
    }

    private void resolveVideo(boolean allow) {
        PermissionRequest req = pending;
        if (req == null) return;
        pending = null;
        if (allow && resumed && web != null && HOME.equals(web.getUrl())
                && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
            req.grant(new String[]{VIDEO});
        else req.deny();
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] grants) {
        super.onRequestPermissionsResult(code, permissions, grants);
        if (code == CAMERA_REQUEST) {
            requestingAndroidPermission = false;
            if (grants.length != 1 || grants[0] != PackageManager.PERMISSION_GRANTED) resolveVideo(false);
            else if (resumed) resolveVideo(true); // Otherwise defer until onResume.
        }
    }

    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        immersive();
        if (web != null) web.onResume();
        if (!requestingAndroidPermission) resolveVideo(true);
    }

    private void stopCapture() {
        resolveVideo(false);
        if (web != null) web.evaluateJavascript(
                "if(window.orbitNativePause) window.orbitNativePause(); "
                + "else if(window.orbitPause) window.orbitPause();", null);
    }

    @Override protected void onPause() {
        resumed = false;
        // A runtime permission dialog also pauses the activity. At that point
        // there is no stream yet. Keep the pending request for onResume.
        if (!requestingAndroidPermission) stopCapture();
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override protected void onStop() {
        stopCapture();
        super.onStop();
    }

    @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("typeof window.orbitBack === 'function' && window.orbitBack()",
                result -> { if (!"true".equals(result)) finish(); });
    }

    private void showFailure() {
        Log.e("OrbitWindow", "Local viewer unavailable");
        disposeWebView();
        LinearLayout layout = new LinearLayout(this);
        layout.setGravity(Gravity.CENTER);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(52, 52, 52, 52);
        TextView message = new TextView(this);
        message.setText(R.string.webview_failure);
        message.setTextSize(18);
        message.setGravity(Gravity.CENTER);
        Button retry = new Button(this);
        retry.setText(R.string.retry);
        retry.setOnClickListener(v -> recreate());
        layout.addView(message);
        layout.addView(retry);
        setContentView(layout);
    }

    private void disposeWebView() {
        resolveVideo(false);
        WebView old = web;
        web = null;
        if (old != null) {
            if (old.getParent() instanceof ViewGroup) ((ViewGroup)old.getParent()).removeView(old);
            old.destroy();
        }
    }

    @Override protected void onDestroy() {
        disposeWebView();
        super.onDestroy();
    }
}
