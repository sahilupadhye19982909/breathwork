package app.breathwork;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.view.Gravity;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import androidx.webkit.WebViewAssetLoader;
import java.util.Locale;

/** Shows the bundled web app, and lends it a voice, vibration and an always-on screen. */
public class MainActivity extends Activity {
    private static final String HOME = "https://" + WebViewAssetLoader.DEFAULT_DOMAIN + "/assets/www/index.html";
    private FrameLayout frame;
    private WebView web;
    private int crashes;
    private TextToSpeech voice;
    private volatile boolean voiceReady;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(19, 12, 16));
        // Keep the page clear of the status bar, camera cut-out and gesture bar.
        frame.setOnApplyWindowInsetsListener((v, all) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = all.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(all.getSystemWindowInsetLeft(), all.getSystemWindowInsetTop(), all.getSystemWindowInsetRight(), all.getSystemWindowInsetBottom());
            return all.consumeSystemWindowInsets();
        });
        setContentView(frame);

        voice = new TextToSpeech(this, status -> {
            if (status != TextToSpeech.SUCCESS) return;
            int found = voice.setLanguage(Locale.getDefault().getLanguage().equals("en") ? Locale.getDefault() : Locale.UK);
            if (found < TextToSpeech.LANG_AVAILABLE) voice.setLanguage(Locale.ENGLISH);
            voice.setSpeechRate(0.88f);
            voice.setPitch(0.95f);
            voiceReady = true;
        });
        openPage();
    }

    private void openPage() {
        frame.removeAllViews();
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        frame.addView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);

        WebViewAssetLoader files = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return files.shouldInterceptRequest(r.getUrl()); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { pageDied(v); return true; }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !WebViewAssetLoader.DEFAULT_DOMAIN.equals(r.getUrl().getHost()); }
        });
        web.addJavascriptInterface(new Bridge(), "BreathworkNative");

        web.loadUrl(HOME);
    }

    // Android runs the page in its own process. If that dies, open a fresh one
    // instead of letting it close the app. After repeated failures, let the person choose.
    private void pageDied(WebView dead) {
        if (dead != web) return;
        web = null;
        frame.removeAllViews();
        dead.destroy();
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (voiceReady) voice.stop();
        if (++crashes <= 2) { openPage(); return; }
        Button again = new Button(this);
        again.setAllCaps(false);
        again.setText("The page stopped. Tap to reopen.\nIf this keeps happening, update Android System WebView in the Play Store.");
        again.setOnClickListener(v -> openPage());
        frame.addView(again, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
    }

    /** Called from the page, on a background thread. */
    private class Bridge {
        @JavascriptInterface public void speak(String text, float volume) {
            if (!voiceReady) return;
            Bundle b = new Bundle();
            b.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, volume);
            voice.speak(text, TextToSpeech.QUEUE_FLUSH, b, "cue");
        }
        @JavascriptInterface public void stopSpeech() { if (voiceReady) voice.stop(); }
        @JavascriptInterface public void vibrate(String pattern) {
            String[] p = pattern.split(",");
            long[] t = new long[p.length + 1];
            for (int i = 0; i < p.length; i++) t[i + 1] = Math.min(500, Long.parseLong(p[i].trim()));
            Vibrator v = getSystemService(Vibrator.class);
            if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createWaveform(t, -1));
        }
        @JavascriptInterface public void keepAwake(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
    }

    // Back pauses a session or closes a dialog first, then leaves the app.
    @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("!!(window.breathworkBack && window.breathworkBack())", handled -> { if (!"true".equals(handled)) finish(); });
    }
    @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { if (voice != null) voice.shutdown(); frame.removeAllViews(); if (web != null) web.destroy(); super.onDestroy(); }
}
