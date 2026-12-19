package com.ghostkit.app;

import android.content.ContentValues;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends BridgeActivity {
    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        View rootView = findViewById(android.R.id.content);
        rootView.setBackgroundColor(Color.parseColor("#06070D"));
        ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, windowInsets) -> {
            Insets sys = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
            int bottom = Math.max(sys.bottom, ime.bottom);
            v.setPadding(sys.left, sys.top, sys.right, bottom);
            return WindowInsetsCompat.CONSUMED;
        });

        boolean isDebuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        if (isDebuggable) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setBackgroundColor(Color.parseColor("#06070D"));
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.setLongClickable(false);

            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setCacheMode(WebSettings.LOAD_DEFAULT);
            settings.setMediaPlaybackRequiresUserGesture(true);
            settings.setGeolocationEnabled(false);
            settings.setSupportZoom(false);
            settings.setBuiltInZoomControls(false);
            settings.setDisplayZoomControls(false);
            settings.setTextZoom(100);
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);
            settings.setJavaScriptCanOpenWindowsAutomatically(false);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                settings.setOffscreenPreRaster(true);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                settings.setAlgorithmicDarkeningAllowed(false);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                @SuppressWarnings("deprecation")
                int forceDarkOff = WebSettings.FORCE_DARK_OFF;
                settings.setForceDark(forceDarkOff);
            }
            webView.addJavascriptInterface(new GhostkitBridge(), "GhostkitAndroid");
        }
    }

    private void applyNativeTheme(boolean isLight) {
        int bgColor = Color.parseColor(isLight ? "#EEF2F7" : "#06070D");
        View rootView = findViewById(android.R.id.content);
        if (rootView != null) {
            rootView.setBackgroundColor(bgColor);
        }
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().setBackgroundColor(bgColor);
        }
        if (getWindow() != null) {
            getWindow().setStatusBarColor(bgColor);
            getWindow().setNavigationBarColor(bgColor);
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(
                getWindow(),
                getWindow().getDecorView()
            );
            if (controller != null) {
                controller.setAppearanceLightStatusBars(isLight);
                controller.setAppearanceLightNavigationBars(isLight);
            }
        }
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level >= TRIM_MEMORY_MODERATE && this.bridge != null && this.bridge.getWebView() != null) {
            runOnUiThread(() -> {
                if (this.bridge != null && this.bridge.getWebView() != null) {
                    this.bridge.getWebView().clearCache(false);
                }
            });
        }
    }

    @Override
    public void onDestroy() {
        ioExecutor.shutdown();
        super.onDestroy();
    }

    private class GhostkitBridge {
        @JavascriptInterface
        public boolean isPowerSaveMode() {
            try {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                return pm != null && pm.isPowerSaveMode();
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public void setTheme(String theme) {
            final boolean isLight = "light".equalsIgnoreCase(theme);
            runOnUiThread(() -> applyNativeTheme(isLight));
        }

        @JavascriptInterface
        public void vibrateType(String type) {
            try {
                Vibrator vibrator;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                    vibrator = vm != null ? vm.getDefaultVibrator() : null;
                } else {
                    vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                }
                if (vibrator == null || !vibrator.hasVibrator()) return;
                String kind = type == null ? "tick" : type.toLowerCase();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    int effect = VibrationEffect.EFFECT_TICK;
                    if ("heavy".equals(kind)) {
                        effect = VibrationEffect.EFFECT_HEAVY_CLICK;
                    } else if ("click".equals(kind)) {
                        effect = VibrationEffect.EFFECT_CLICK;
                    }
                    vibrator.vibrate(VibrationEffect.createPredefined(effect));
                } else {
                    int ms = "heavy".equals(kind) ? 24 : "click".equals(kind) ? 14 : 9;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
                    } else {
                        vibrator.vibrate(ms);
                    }
                }
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            vibrateType(ms >= 18 ? "heavy" : ms >= 14 ? "click" : "tick");
        }

        @JavascriptInterface
        public void saveFile(String fileName, String mimeType, String base64Data) {
            if (base64Data == null || base64Data.length() > 70_000_000) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "File too large to save (max 50 MB)", Toast.LENGTH_LONG).show());
                return;
            }
            ioExecutor.execute(() -> {
                try {
                    byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                    String rawName = (fileName == null || fileName.trim().isEmpty())
                            ? ("ghostkit-" + System.currentTimeMillis() + ".bin")
                            : fileName.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").replace("..", "_");
                    if (rawName.length() > 120) {
                        rawName = rawName.substring(rawName.length() - 120);
                    }
                    final String safeName = rawName;
                    String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                            ? "application/octet-stream"
                            : mimeType;

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
                        values.put(MediaStore.MediaColumns.MIME_TYPE, safeMime);
                        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/GHOSTKIT");

                        Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                        if (uri != null) {
                            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                                if (out != null) {
                                    out.write(bytes);
                                    out.flush();
                                }
                            }
                        }
                    } else {
                        File dir = new File(
                                Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                                "GHOSTKIT"
                        );
                        if (!dir.exists()) dir.mkdirs();
                        File outFile = new File(dir, safeName);
                        try (FileOutputStream fos = new FileOutputStream(outFile)) {
                            fos.write(bytes);
                            fos.flush();
                        }
                    }

                    vibrateType("heavy");
                    runOnUiThread(() ->
                            Toast.makeText(
                                    MainActivity.this,
                                    "Saved to Downloads/GHOSTKIT/" + safeName,
                                    Toast.LENGTH_LONG
                            ).show()
                    );
                } catch (Exception e) {
                    runOnUiThread(() ->
                            Toast.makeText(
                                    MainActivity.this,
                                    "Save failed: " + e.getMessage(),
                                    Toast.LENGTH_LONG
                            ).show()
                    );
                }
            });
        }
    }
}
