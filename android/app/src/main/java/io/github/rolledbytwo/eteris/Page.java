package io.github.rolledbytwo.eteris;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.MutableContextWrapper;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.DisplayMetrics;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;
import org.json.JSONException;
import org.json.JSONObject;

/** The live site and the talk with it (src/scripts/phone.js there). There is one, and it outlives the window. */
class Page {
  private static final String HOST = "rolledbytwo.github.io", SITE = "https://" + HOST + "/Eteris/";
  private static final int OLDEST = 104; // the browser part of Android this site can run on
  static final long TRY = 40_000L; // a start from the widget that has not played by then is given up
  private static final long STALE = 6 * 3600_000L; // a page left silent this long is loaded anew when opened
  @SuppressLint("StaticFieldLeak") private static Page one; // holds the window only while that is there

  static Page of(Context c) { if (one == null) one = new Page(c.getApplicationContext()); return one; }
  static Page now() { return one; }

  final Context app;
  final Handler later = new Handler(Looper.getMainLooper());
  final MutableContextWrapper around;
  boolean ready, fresh = true, playing, trying; // fresh: nothing was asked to load yet, trying: started from the widget and not heard yet
  String name = "", title = "", artist = "", art = "";
  private WebView web;
  private JavaScriptReplyProxy reply;
  private Home home;
  private Runnable away;
  private WebChromeClient.CustomViewCallback filmed;
  private long asked;
  private boolean broken, talks; // talks: the page itself has started
  private String wanted; // a key pressed before that
  private final Runnable give = this::giveUp;
  private String address = SITE;
  private int up, down;

  private Page(Context c) { app = c; around = new MutableContextWrapper(c); up = down = c.getColor(R.color.start); make(); }

  @SuppressLint({"SetJavaScriptEnabled", "RequiresFeature"}) private void make() {
    web = new WebView(around); reply = null; ready = talks = false;
    web.setBackgroundColor(app.getColor(R.color.start));
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100);
    s.setUserAgentString(s.getUserAgentString() + " EterisAndroid/" + BuildConfig.VERSION_CODE);
    web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false); // the sound is made there, also when nothing is seen
    if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
      WebViewCompat.addWebMessageListener(web, "EterisApp", Collections.singleton("https://" + HOST), (v, m, from, main, r) -> { if (main) { reply = r; hear(m.getData()); } });
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) { if (!q.isForMainFrame() || ours(q.getUrl())) return false; outside(q.getUrl()); return true; }
      @Override public void onReceivedError(WebView v, WebResourceRequest q, WebResourceError e) { if (q.isForMainFrame()) { broken = true; offline(); if (trying) Widget.draw(app); } }
      @Override public void onPageFinished(WebView v, String url) { if (!broken) later.postDelayed(Page.this::uncover, 1500); } // in case the page itself says nothing
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { again(); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onShowCustomView(View v, CustomViewCallback c) { filmed = c; if (home != null) home.film(v); else c.onCustomViewHidden(); }
      @Override public void onHideCustomView() { filmed = null; if (home != null) home.film(null); }
    });
  }

  /* The window comes and goes */

  void show(Home h, FrameLayout in) {
    home = h; around.setBaseContext(h);
    if (web.getParent() != null) ((ViewGroup) web.getParent()).removeView(web);
    in.addView(web, new FrameLayout.LayoutParams(-1, -1)); h.paint(up, down);
  }
  void leave(Home h, boolean done) {
    if (home != h) return; // a newer window has it already
    unfilm(); home = null; around.setBaseContext(app); ((ViewGroup) web.getParent()).removeView(web);
    if (done && !playing) end();
  }
  boolean seen() { return home != null; }
  /** Nothing plays and nobody looks: let go of it all. */
  void end() { if (home != null) return; later.removeCallbacksAndMessages(null); web.destroy(); one = null; app.stopService(new Intent(app, Radio.class)); Widget.draw(app); }
  /** Swiped away, whether it plays or not. Android tells the service and the window of it in no set order. */
  void close() { playing = trying = false; wanted = null; if (home != null) leave(home, true); else end(); }
  /** From the widget, with no window: the page gets the size of the screen, as if it was there. */
  void start(String button) {
    DisplayMetrics d = app.getResources().getDisplayMetrics(); web.measure(View.MeasureSpec.makeMeasureSpec(d.widthPixels, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(d.heightPixels, View.MeasureSpec.EXACTLY)); web.layout(0, 0, d.widthPixels, d.heightPixels);
    trying = true; wanted = button; Widget.draw(app); later.postDelayed(give, TRY); load(SITE);
  }
  private void giveUp() { trying = false; wanted = null; if (playing) return; if (home == null) end(); else Widget.draw(app); }
  boolean lost() { return broken; }
  void unfilm() { if (filmed != null) filmed.onCustomViewHidden(); }
  private void uncover() { ready = true; if (home != null) home.uncover(); }

  /** Opened by its icon, by a shared station or by the car shortcut. */
  void open(Uri to, boolean first) {
    boolean link = to != null && ours(to);
    if (first || broken || (!playing && SystemClock.elapsedRealtime() - asked > STALE)) load(link ? to.toString() : SITE);
    else if (link) say("open", to.toString());
  }
  private void load(String url) {
    String part = old(); if (part == null) { go(url); return; }
    fresh = false; words(app.getString(R.string.old) + "<a href='https://play.google.com/store/apps/details?id=" + part + "'>" + app.getString(R.string.renew) + "</a>");
  }
  /** Android's own browser part, when it is too old. A phone gets a new one from the Play Store. */
  private String old() {
    PackageInfo p = WebViewCompat.getCurrentWebViewPackage(app); if (p == null || p.versionName == null) return null;
    try { return Integer.parseInt(p.versionName.split("\\.")[0]) < OLDEST ? p.packageName : null; } catch (NumberFormatException e) { return null; }
  }
  private void go(String url) { fresh = broken = talks = false; address = url; asked = SystemClock.elapsedRealtime(); web.loadUrl(url); }
  /** The site, a station's own address (/Eteris/lietus/) or a language's (/Eteris/lt/). Not the download page: that one belongs in a browser. */
  private static boolean ours(Uri u) { return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().matches("/Eteris(/(?!app/?$)[a-z0-9-]+)?/?"); }
  private void outside(Uri u) {
    if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) return;
    try { app.startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (RuntimeException e) { /* nothing on this phone opens it */ }
  }
  /** No internet at the very first start. Later the page opens from what it kept by itself. */
  private void offline() {
    words(app.getString(R.string.offline)); later.postDelayed(() -> { if (broken) load(address); }, 5000);
  }
  private void words(String html) {
    web.loadDataWithBaseURL(null, "<!doctype html><meta name=viewport content='width=device-width'><style>body{margin:0;height:100vh;display:grid;place-content:center;background:#a63a33;color:#fbeadd;font:700 20px sans-serif;text-align:center;padding:0 24px}a{display:block;margin-top:24px;padding:14px;border:2px solid;color:inherit;text-decoration:none}</style><p>" + html, "text/html", "utf-8", null);
    uncover();
  }
  /** Android took the page's memory back. */
  private void again() {
    ViewGroup in = (ViewGroup) web.getParent(); boolean was = playing; if (in != null) in.removeView(web);
    web.destroy(); playing = false; Radio.tell(this); make();
    if (in != null) in.addView(web, new FrameLayout.LayoutParams(-1, -1));
    if (home != null || was) load(SITE); else end();
  }

  /* The talk */

  private void say(String key, Object value) { if (reply != null) try { reply.postMessage(new JSONObject().put(key, value).toString()); } catch (JSONException e) { throw new IllegalStateException(e); } }
  /** play, pause, nexttrack, previoustrack */
  void press(String button) { if (talks) say("press", button); else wanted = button; }
  void back(Runnable nothing) { later.removeCallbacks(away == null ? nothing : away); away = nothing; if (reply == null || broken) nothing.run(); else { say("back", true); later.postDelayed(away, 700); } }

  private void hear(String text) {
    try {
      JSONObject m = new JSONObject(text);
      if (m.has("ready")) {
        uncover(); talks = true; if (Widget.offered(app)) say("can", "pin");
        if (wanted != null) { String b = wanted; wanted = null; say("press", "pause".equals(b) ? b : "play"); if (b.endsWith("track")) later.postDelayed(() -> say("press", b), 400); }
      }
      if (m.has("pin")) Widget.offer(app);
      if (m.has("back")) { later.removeCallbacks(away); if (!m.getBoolean("back") && away != null) away.run(); }
      if (m.has("up")) { up = Color.parseColor(m.getString("up")); down = Color.parseColor(m.getString("down")); web.setBackgroundColor(up); if (home != null) home.paint(up, down); }
      if (m.has("awake") && home != null) home.awake(m.getBoolean("awake"));
      if (m.has("copy")) app.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Eteris", m.getString("copy")));
      if (m.has("share") && home != null) home.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, m.getString("share")).putExtra(Intent.EXTRA_TITLE, m.optString("title")), null));
      if (m.has("name")) { name = m.getString("name"); title = m.getString("title"); artist = m.getString("artist"); }
      if (m.has("art")) art = m.getString("art");
      if (m.has("playing")) playing = m.getBoolean("playing");
      if (playing) { trying = false; later.removeCallbacks(give); }
      if (m.has("name") || m.has("playing")) { Radio.tell(this); Widget.draw(app); }
    } catch (JSONException | IllegalArgumentException e) { /* a word this version does not know */ }
  }
}
