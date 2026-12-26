package io.github.rolledbytwo.eteris;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.os.Bundle;
import android.provider.Settings;
import android.text.TextPaint;
import android.text.TextUtils;
import android.util.Base64;
import android.view.View;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** The small player for the home screen. It keeps the last station by itself, so it looks right also when nothing else of the app runs. */
public class Widget extends AppWidgetProvider {
  private static final int TILE = 17, TURN = 36; // threads across the cloth, and along it until it repeats
  private static Typeface letters;
  private static String drawn = "", told = "";

  @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) one(c, m, id); }
  @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { one(c, m, id); }

  static boolean offered(Context c) { return AppWidgetManager.getInstance(c).isRequestPinAppWidgetSupported(); }
  static void offer(Context c) { if (offered(c)) AppWidgetManager.getInstance(c).requestPinAppWidget(new ComponentName(c, Widget.class), null, null); }

  /** Something about the radio changed. */
  static void draw(Context c) {
    Page p = Page.now(); SharedPreferences kept = kept(c);
    if (p != null && !p.name.isEmpty()) {
      SharedPreferences.Editor e = kept.edit().putString("name", p.name);
      if (p.title.equals(p.name)) e.putString("about", p.artist); else if (!p.name.equals(kept.getString("name", ""))) e.remove("about");
      e.putString("song", p.title.equals(p.name) ? p.artist : p.title + " \u00b7 " + p.artist);
      if (!p.art.equals(drawn)) { drawn = p.art; look(p.art, e); }
      e.apply();
    }
    AppWidgetManager m = AppWidgetManager.getInstance(c); int[] ids = m.getAppWidgetIds(new ComponentName(c, Widget.class));
    // Drawn anew the cloth would start its way from the beginning, so not when nothing is different.
    String now = Arrays.toString(ids) + kept.getAll() + (p == null ? "" : p.playing + " " + p.trying + " " + p.lost()); if (now.equals(told)) return;
    told = now; for (int id : ids) one(c, m, id);
  }
  private static SharedPreferences kept(Context c) { return c.getSharedPreferences("widget", Context.MODE_PRIVATE); }

  /** The colours and the cloth, read off the poster the site makes (cover() in app.js): 8 dots a thread, the cloth from 376 on, a line before it. */
  private static void look(String art, SharedPreferences.Editor e) {
    Bitmap b = null; try { byte[] raw = Base64.decode(art.substring(art.indexOf(',') + 1), Base64.DEFAULT); b = BitmapFactory.decodeByteArray(raw, 0, raw.length); } catch (IllegalArgumentException x) { /* no picture */ }
    if (b == null || b.getWidth() != 512 || b.getHeight() != 512) return;
    int back = b.getPixel(4, 4), ink = b.getPixel(371, 256); StringBuilder s = new StringBuilder();
    for (int y = 0; y < TURN; y++) for (int x = 0; x < TILE; x++) { int p = b.getPixel(376 + x * 8 + 4, y * 8 + 4); s.append(far(p, ink) < far(p, back) ? '1' : '0'); }
    e.putInt("back", back).putInt("ink", ink).putString("cloth", s.toString());
  }
  private static int far(int a, int b) { return Math.abs(Color.red(a) - Color.red(b)) + Math.abs(Color.green(a) - Color.green(b)) + Math.abs(Color.blue(a) - Color.blue(b)); }

  private static void one(Context c, AppWidgetManager m, int id) {
    Bundle o = m.getAppWidgetOptions(id);
    int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT), w2 = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH), h2 = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT);
    if (w <= 0 || h <= 0) { w = 300; h = 170; }
    RemoteViews up = views(c, w, h);
    try { m.updateAppWidget(id, w2 <= 0 || h2 <= 0 || (w2 == w && h2 == h) ? up : new RemoteViews(views(c, w2, h2), up)); } // on its side the same place is wider and lower
    catch (RuntimeException e) { /* the home screen has no such widget any more */ }
  }

  /** For a place of this many dp: a line of keys when low, a small poster when tall. */
  static RemoteViews views(Context c, int w, int h) {
    SharedPreferences s = kept(c); Page p = Page.now(); boolean on = p != null && (p.playing || p.trying), tall = h >= 116;
    int back = s.getInt("back", c.getColor(R.color.start)), ink = s.getInt("ink", 0xfffbeadd); float dp = c.getResources().getDisplayMetrics().density;
    String name = s.getString("name", "Eteris"), song = p != null && p.trying ? c.getString(p.lost() ? R.string.offline : R.string.load) : s.getString(on ? "song" : "about", ""); // silent, it tells no song
    // Both arrows or none: with one alone a station skipped by mistake could not be found again. Narrow places get smaller keys.
    boolean both = w >= (tall ? 164 : 250), narrow = tall && both && w < 240;
    RemoteViews v = new RemoteViews(c.getPackageName(), narrow ? R.layout.widget_narrow : tall ? R.layout.widget_tall : R.layout.widget_low);
    v.setInt(R.id.back, "setColorFilter", back); v.setInt(R.id.plate, "setColorFilter", ink);
    v.setInt(R.id.sign, "setColorFilter", back); v.setImageViewResource(R.id.sign, on ? R.drawable.key_pause : R.drawable.key_play);
    v.setContentDescription(R.id.play, c.getString(on ? R.string.pause : R.string.play));

    // What there is no room for is left out, the words last.
    int belt = tall ? (h >= 150 ? 34 : 17) : h >= 84 ? 17 : 0, line = belt > 0 ? 3 : 0;
    for (int id : new int[] {R.id.prev, R.id.next}) v.setViewVisibility(id, both ? View.VISIBLE : View.GONE);
    v.setViewVisibility(R.id.belt, belt == 17 ? View.VISIBLE : View.GONE); v.setViewVisibility(R.id.line, line > 0 ? View.VISIBLE : View.GONE); if (tall) v.setViewVisibility(R.id.belt2, belt == 34 ? View.VISIBLE : View.GONE);
    if (belt > 0) { cloth(c, v, belt == 34 ? R.id.belt2 : R.id.belt, belt(s.getString("cloth", ""), w + 80, belt, dp, ink), Math.max(1, Math.round(belt * dp / TILE)), p != null && p.playing); v.setInt(R.id.line, "setColorFilter", ink); }
    int arrow = narrow ? (w - 28 - 52 - 20) / 2 : tall ? (w - 28 - 84 - 28) / 2 : w >= 330 ? 48 : 34, pad = w >= 330 ? 5 : 4;
    int wide = tall ? w - 28 : w - 22 - 56 - (both ? 2 * (arrow + 2 * pad) + 6 : 0) - 10, high = tall ? h - belt - line - 12 - 10 - 52 - 14 : h - belt - line - 16;
    v.setImageViewBitmap(R.id.words, wide < 56 ? belt(s.getString("cloth", ""), Math.min(Math.max(17, wide), Math.max(17, Math.min(high, 34))), Math.max(17, Math.min(high, 34)), dp, ink) : words(c, name, song, wide, Math.max(24, high), dp, ink, tall)); // a piece of cloth where a name could not be read
    v.setContentDescription(R.id.words, song.isEmpty() ? name : name + ", " + song);
    if (both) {
      if (!tall) for (int id : new int[] {R.id.prev, R.id.next}) v.setViewPadding(id, Math.round(pad * dp), 0, Math.round((id == R.id.next ? pad + 6 : pad) * dp), 0);
      v.setImageViewBitmap(R.id.prev, arrow(arrow, dp, ink, true)); v.setOnClickPendingIntent(R.id.prev, key(c, "previoustrack", 21));
      v.setImageViewBitmap(R.id.next, arrow(arrow, dp, ink, false)); v.setOnClickPendingIntent(R.id.next, key(c, "nexttrack", 22));
    }
    v.setOnClickPendingIntent(R.id.play, key(c, on ? "pause" : "play", on ? 23 : 24));
    v.setOnClickPendingIntent(android.R.id.background, PendingIntent.getActivity(c, 0, new Intent(c, Home.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE));
    return v;
  }
  private static PendingIntent key(Context c, String b, int n) { return PendingIntent.getForegroundService(c, n, Radio.pressed(c, b), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }

  /** While the radio plays the cloth goes by thread by thread, like on the site. The home screen turns the steps by itself, only while it is looked at. */
  private static void cloth(Context c, RemoteViews v, int id, Bitmap b, int thread, boolean on) {
    boolean still = !on || Settings.Global.getFloat(c.getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1) == 0; // somebody asked their phone not to move things
    v.removeAllViews(id);
    for (int i = TURN; i >= (still ? TURN : 1); i--) { RemoteViews s = new RemoteViews(c.getPackageName(), R.layout.widget_step); s.setImageViewBitmap(R.id.step, b); s.setViewPadding(R.id.step, i % TURN * thread, 0, 0, 0); v.addView(id, s); }
  }
  /** The cloth as a belt, whole threads only, so that it stays sharp. */
  private static Bitmap belt(String cloth, int w, int h, float dp, int ink) {
    int px = Math.max(1, Math.round(h * dp / TILE)), W = Math.round(w * dp); Bitmap b = Bitmap.createBitmap(W, px * TILE, Bitmap.Config.ARGB_8888); Canvas g = new Canvas(b); Paint p = new Paint(); p.setColor(ink);
    for (int i = 0; i * px < W; i++) for (int j = 0; j < TILE; j++) if (thread(cloth, j, i % TURN)) g.drawRect(i * px, j * px, (i + 1) * px, (j + 1) * px, p);
    return b;
  }
  private static boolean thread(String cloth, int x, int y) {
    if (cloth.length() == TILE * TURN) return cloth.charAt(y * TILE + x) == '1';
    int r = y % 18, a = Math.abs(x - 8), d = Math.abs(r - 8), n = a + d; return r == 17 ? x % 2 == 0 : y < 18 ? n == 8 || n == 5 || n <= 2 : n % 4 < 2; // before any station
  }

  /** The woven arrows of the site (chevron in app.js). */
  private static Bitmap arrow(int w, float dp, int ink, boolean left) {
    int px = Math.max(1, Math.round(2 * dp)), across = Math.max(16, Math.min(44, (int) (w * dp / px))); int[][] threads = {{38, 44}, {34, 36}, {31, 32}, {28, 29}, {25, 26}, {21, 22}, {17, 18}, {12, 13}};
    Bitmap b = Bitmap.createBitmap(across * px, 15 * px, Bitmap.Config.ARGB_8888); Canvas g = new Canvas(b); Paint p = new Paint(); p.setColor(ink); int cut = 44 - across;
    for (int[] t : threads) { if (t[0] - 7 < cut) break; for (int y = 0; y < 15; y++) { int x = t[0] - Math.abs(y - 7) - cut, to = x + t[1] - t[0]; if (left) { int k = across - to; to = across - x; x = k; } g.drawRect(x * px, y * px, to * px, (y + 1) * px, p); } }
    return b;
  }

  /* The words, in the letters of the site: the name as large as there is room for, each line drawn out to the full width */

  private static TextPaint pen(Context c, int ink) {
    if (letters == null) letters = new Typeface.Builder(c.getAssets(), "anybody.ttf").setFallback("sans-serif").build();
    TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG); p.setTypeface(letters); p.setColor(ink); return p;
  }
  private static void shape(TextPaint p, float wide, int heavy) { p.setFontVariationSettings("'wdth' " + wide + ", 'wght' " + heavy); }
  private static Rect ink(TextPaint p, String s) { Rect r = new Rect(); p.getTextBounds(s, 0, s.length(), r); return r; }

  private static List<String> split(String name, int most) {
    List<String> out = new ArrayList<>();
    for (String w : name.trim().split("\\s+")) { int n = out.size() - 1; if (n >= 0 && out.get(n).length() + 1 + w.length() <= most) out.set(n, out.get(n) + " " + w); else out.add(w); }
    return out;
  }
  /** Whether the last line reaches below the others, so that the song under it needs more room. */
  private static boolean low(List<String> l) { return l.get(l.size() - 1).matches(".*[gjpqyQ,ųįęą].*"); }
  static Bitmap words(Context c, String name, String song, int w, int h, float dp, int ink, boolean tall) {
    int W = Math.round(w * dp), H = Math.round(h * dp); Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888); Canvas g = new Canvas(b); TextPaint p = pen(c, ink);
    boolean two = !song.isEmpty() && h >= 34; float small = two ? (tall ? 15 : 13) * dp : 0, gap = two ? (tall ? 9 : 6) * dp : 0, room = H - small - gap;
    // As many lines as make the letters largest. Letters are told apart from 11 dp on, below that the name is cut.
    List<String> best = null; float size = 0; p.setTextSize(100); shape(p, 60, 850);
    for (int most : new int[] {40, 20, 14, 9, 4}) {
      List<String> l = split(name, most); float s = Math.min(room / ((l.size() - 1) * 0.92f + 0.95f + (two && low(l) ? 0.14f : 0)), 64 * dp); for (String x : l) s = Math.min(s, 100f * W / Math.max(1, ink(p, x).width()));
      if (s > size * 1.12f) { size = s; best = l; }
    }
    if (best == null) best = split(name, 40);
    size = Math.max(size * 0.98f, Math.min(12 * dp, room / 0.95f)); p.setTextSize(size); shape(p, 50, 850);
    for (int i = 0; i < best.size(); i++) if (ink(p, best.get(i)).width() > W) best.set(i, TextUtils.ellipsize(best.get(i), p, W, TextUtils.TruncateAt.END).toString());
    int cap = Math.max(ink(p, "H").height(), -ink(p, best.get(0)).top); float under = two && low(best) ? size * 0.14f : 0, whole = cap + (best.size() - 1) * 0.92f * size + (two ? gap + small + under : 0), y = Math.max(0, (H - whole) / 2) + cap; if (tall) y = cap;
    for (String x : best) {
      shape(p, 50, 850); float a = ink(p, x).width(); shape(p, 150, 850); float z = ink(p, x).width();
      shape(p, z < a * 1.3f ? 84 : z <= W ? 150 : Math.max(50, Math.min(150, 50 + 100 * (W - a) / (z - a) - 1)), 850); // letters of other alphabets keep their width
      Rect r = ink(p, x); if (r.width() > W) shape(p, 50, 850); g.drawText(x, -ink(p, x).left, y, p); y += 0.92f * size;
    }
    if (two) { shape(p, 84, 650); p.setTextSize(small); String line = TextUtils.ellipsize(song, p, W, TextUtils.TruncateAt.END).toString(); g.drawText(line, -ink(p, line).left, y - 0.92f * size + gap + small * 0.86f + under, p); }
    return b;
  }
}
