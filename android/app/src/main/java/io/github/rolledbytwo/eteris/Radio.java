package io.github.rolledbytwo.eteris;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Base64;

/** Tells Android that a radio is on: it is not put to sleep, and the lock screen, headphones, car and watch can work it. */
public class Radio extends Service {
  private static final String PRESS = "press", OWN = "own";
  private static final int ID = 1;
  private static final long PATIENCE = 10 * 60_000L; // after a pause, for a phone call for example
  private static Radio on;

  private final Handler later = new Handler(Looper.getMainLooper());
  private final Runnable rest = () -> { stopForeground(STOP_FOREGROUND_DETACH); front = false; if (Page.now() != null && !Page.now().seen()) Page.now().end(); };
  private MediaSession session;
  private PowerManager.WakeLock awake;
  private WifiManager.WifiLock wifi;
  private boolean front;
  private Notification card;
  private String drawn = "";
  private Bitmap art;
  private final BroadcastReceiver unplugged = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { press("pause"); } };

  /** Something about the page changed. */
  static void tell(Page p) {
    if (on != null) { on.show(p); return; }
    if (!p.playing) return;
    try { p.app.startForegroundService(new Intent(p.app, Radio.class)); } catch (IllegalStateException e) { /* Android allows it only from a window or a button, and there is neither */ }
  }
  /** A key of the widget. It works also when nothing of the app runs yet. */
  static Intent pressed(Context c, String b) { return new Intent(c, Radio.class).setAction("widget." + b).putExtra(PRESS, b).putExtra(OWN, true); }
  private static void press(String b) { if (Page.now() != null) Page.now().press(b); }

  @Override public IBinder onBind(Intent i) { return null; }

  @Override public void onCreate() {
    super.onCreate(); on = this;
    getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("radio", getString(R.string.radio), NotificationManager.IMPORTANCE_LOW));
    session = new MediaSession(this, "Eteris");
    session.setCallback(new MediaSession.Callback() {
      @Override public void onPlay() { press("play"); }
      @Override public void onPause() { press("pause"); }
      @Override public void onStop() { press("pause"); }
      @Override public void onSkipToNext() { press("nexttrack"); }
      @Override public void onSkipToPrevious() { press("previoustrack"); }
    });
    session.setSessionActivity(home()); session.setActive(true);
    awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "eteris:radio"); awake.setReferenceCounted(false);
    wifi = ((WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE)).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "eteris:radio"); wifi.setReferenceCounted(false);
    registerReceiver(unplugged, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)); // headphones pulled out: not aloud on the bus
  }

  @Override public int onStartCommand(Intent i, int flags, int id) {
    Page p = Page.now(); String b = i == null ? null : i.getStringExtra(PRESS);
    if (p == null) {
      front(new Notification.Builder(this, "radio").setSmallIcon(R.drawable.icon_note).setContentTitle("Eteris").setContentText(getString(R.string.load)).setContentIntent(home()).build());
      if (b == null || b.equals("pause") || b.equals("away")) { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); Widget.draw(this); return START_NOT_STICKY; }
      awake.acquire(Page.TRY); Page.of(this).start(b); return START_NOT_STICKY;
    }
    show(p); if (i != null && i.getBooleanExtra(OWN, false)) front(card); // whoever is started this way has to come to the front
    if (b != null) { if (b.equals("away")) away(p); else p.press(b); }
    return START_NOT_STICKY;
  }

  /** Its card was swiped away while silent. */
  private void away(Page p) { if (p.playing) return; if (p.seen()) stopSelf(); else p.end(); }
  /** The window was swiped away: whoever does that is done listening, so it ends, as Spotify does. Home, another app and the lock screen leave it playing. */
  @Override public void onTaskRemoved(Intent i) { Page p = Page.now(); stopForeground(STOP_FOREGROUND_REMOVE); if (p != null) p.close(); stopSelf(); }

  @Override public void onDestroy() {
    on = null; later.removeCallbacks(rest); unregisterReceiver(unplugged); awake.release(); wifi.release(); session.release(); Widget.draw(this);
    getSystemService(NotificationManager.class).cancel(ID); super.onDestroy();
  }

  // The card of something that plays needs no permission to show notifications.
  @android.annotation.SuppressLint({"WakelockTimeout", "NotificationPermission"}) private void show(Page p) {
    if (!p.art.equals(drawn)) { drawn = p.art; try { byte[] b = Base64.decode(drawn.substring(drawn.indexOf(',') + 1), Base64.DEFAULT); art = BitmapFactory.decodeByteArray(b, 0, b.length); } catch (IllegalArgumentException e) { art = null; } }
    MediaMetadata.Builder m = new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, p.title).putString(MediaMetadata.METADATA_KEY_ARTIST, p.artist).putString(MediaMetadata.METADATA_KEY_ALBUM, p.name).putLong(MediaMetadata.METADATA_KEY_DURATION, -1);
    if (art != null) m.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, art);
    session.setMetadata(m.build());
    session.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS)
      .setState(p.playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, p.playing ? 1 : 0).build());
    Notification n = card = new Notification.Builder(this, "radio").setSmallIcon(R.drawable.icon_note).setLargeIcon(art).setContentTitle(p.title).setContentText(p.artist).setContentIntent(home()).setDeleteIntent(button("away", 9))
      .setVisibility(Notification.VISIBILITY_PUBLIC).setShowWhen(false).setOngoing(p.playing).setCategory(Notification.CATEGORY_TRANSPORT)
      .addAction(action(R.drawable.key_prev, R.string.prev, "previoustrack", 1)).addAction(p.playing ? action(R.drawable.key_pause, R.string.pause, "pause", 2) : action(R.drawable.key_play, R.string.play, "play", 3)).addAction(action(R.drawable.key_next, R.string.next, "nexttrack", 4))
      .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2)).build();
    later.removeCallbacks(rest);
    if (p.playing) { if (!front(n)) getSystemService(NotificationManager.class).notify(ID, n); awake.acquire(); wifi.acquire(); }
    else { if (front) getSystemService(NotificationManager.class).notify(ID, n); else front(n); if (!p.trying) awake.release(); wifi.release(); later.postDelayed(rest, PATIENCE); }
  }
  private boolean front(Notification n) {
    try { if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); else startForeground(ID, n); return front = true; }
    catch (IllegalStateException e) { return front = false; }
  }
  private PendingIntent home() { return PendingIntent.getActivity(this, 0, new Intent(this, Home.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE); }
  private PendingIntent button(String b, int n) { return PendingIntent.getService(this, n, new Intent(this, Radio.class).putExtra(PRESS, b), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }
  private Notification.Action action(int icon, int words, String b, int n) { return new Notification.Action.Builder(Icon.createWithResource(this, icon), getString(words), button(b, n)).build(); }
}
