package com.medlex.study;
import android.app.Activity;import android.os.Bundle;import android.content.Intent;import android.net.Uri;import android.webkit.*;import android.speech.tts.TextToSpeech;import android.widget.Toast;import java.util.Locale;import java.io.OutputStream;import java.nio.charset.StandardCharsets;
import android.util.Base64;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.os.Build;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
public class MainActivity extends Activity {
 private static final String PROGRESS_FILE = "medlex";
 private static final String PROGRESS_KEY = "progress";
 private static final String RELEASE_API = "https://api.github.com/repos/19192207757-max/medlex/releases?per_page=10";
 private WebView web; private TextToSpeech tts; private boolean ready=false; private ValueCallback<Uri[]> chooser; private String pending;
 private boolean voiceInitialized;
 private String pendingSpeech;
 private boolean pendingSpeechAutomatic;
 @Override public void onCreate(Bundle savedInstanceState) {
  super.onCreate(savedInstanceState);
  web = new WebView(this);
  setContentView(web);
  WebSettings settings = web.getSettings();
  settings.setJavaScriptEnabled(true);
  settings.setDomStorageEnabled(true);
  settings.setAllowFileAccess(true);
  settings.setAllowContentAccess(true);
  settings.setAllowFileAccessFromFileURLs(false);
  settings.setAllowUniversalAccessFromFileURLs(false);
  web.addJavascriptInterface(new Bridge(), "MedlexNative");
  web.setWebViewClient(new WebViewClient() {
   @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
    return !request.getUrl().toString().startsWith("file:///android_asset/");
   }
  });
  web.setWebChromeClient(new WebChromeClient() {
   @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
    if (chooser != null) chooser.onReceiveValue(null);
    chooser = callback;
    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
    intent.addCategory(Intent.CATEGORY_OPENABLE);
    // File providers may label JSON as generic data. The page validates its contents.
    intent.setType("*/*");
    try {
     startActivityForResult(intent, 41);
    } catch (android.content.ActivityNotFoundException | SecurityException error) {
     chooser.onReceiveValue(null);
     chooser = null;
    }
    return true;
   }
  });
  tts = new TextToSpeech(this, status -> web.post(() -> {
   if (isDestroyed() || tts == null) return;
   voiceInitialized = true;
   if (status == TextToSpeech.SUCCESS) {
    ready = tts.setLanguage(Locale.US) >= 0;
    tts.setSpeechRate(.85f);
   }
   if (pendingSpeech != null) {
    String text = pendingSpeech;
    pendingSpeech = null;
    playSpeech(text, pendingSpeechAutomatic);
   }
  }));
  web.loadUrl("file:///android_asset/index.html");
 }

 @Override protected void onNewIntent(Intent intent) {
  super.onNewIntent(intent);
  if (StudyWidget.OPEN_TODAY.equals(intent.getAction())) {
   web.evaluateJavascript("if (window.medlexOpenToday) window.medlexOpenToday()", null);
  }
 }

 private void playSpeech(String text, boolean automatic) {
  if (!voiceInitialized) {
   pendingSpeech = text;
   pendingSpeechAutomatic = automatic;
  } else if (ready) {
   tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "medlex");
  } else if (!automatic) {
   Toast.makeText(this, "请安装或启用系统英语语音", Toast.LENGTH_SHORT).show();
  }
 }

 private String fetchReleases() {
  HttpsURLConnection connection = null;
  try {
   connection = (HttpsURLConnection) new URL(RELEASE_API).openConnection();
   connection.setConnectTimeout(8000);
   connection.setReadTimeout(8000);
   connection.setInstanceFollowRedirects(false);
   connection.setRequestProperty("Accept", "application/vnd.github+json");
   if (connection.getResponseCode() != 200) return "";
   try (InputStream input = connection.getInputStream(); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
    byte[] buffer = new byte[4096];
    int size;
    while ((size = input.read(buffer)) != -1) {
     if (bytes.size() + size > 1048576) return "";
     bytes.write(buffer, 0, size);
    }
    return Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP);
   }
  } catch (java.io.IOException error) {
   return "";
  } finally {
   if (connection != null) connection.disconnect();
  }
 }

 public class Bridge {
  @JavascriptInterface public void updateStudyWidget(String day, String status, int learned, int reviewed) {
   StudyWidget.saveToday(getApplicationContext(), day, status, learned, reviewed);
  }

  @JavascriptInterface public void addStudyWidget() {
   runOnUiThread(() -> {
    if (isDestroyed() || isFinishing()) return;
    AppWidgetManager manager = AppWidgetManager.getInstance(MainActivity.this);
    if (Build.VERSION.SDK_INT >= 26 && manager.isRequestPinAppWidgetSupported()) {
     try {
      if (manager.requestPinAppWidget(new ComponentName(MainActivity.this, StudyWidget.class), null, null)) return;
     } catch (IllegalStateException | SecurityException error) {
      // Some launchers decline direct pinning. The widget is still available in their picker.
     }
    }
    Toast.makeText(MainActivity.this, R.string.study_widget_pin_help, Toast.LENGTH_LONG).show();
   });
  }

  @JavascriptInterface public void checkForUpdates() {
   new Thread(() -> {
    String encoded = fetchReleases();
    runOnUiThread(() -> {
     if (!isDestroyed()) web.evaluateJavascript("window.medlexReleaseResponse('" + encoded + "')", null);
    });
   }).start();
  }

  @JavascriptInterface public void openCourse(String url) {
   if (!url.startsWith("https://19192207757-max.github.io/histology-embryology-review/")) return;
   runOnUiThread(() -> {
    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
    catch (android.content.ActivityNotFoundException e) { Toast.makeText(MainActivity.this, "请启用浏览器打开课程", Toast.LENGTH_SHORT).show(); }
   });
  }

  @JavascriptInterface public void openUpdate(String url) {
   Uri uri = Uri.parse(url);
   if (!"https".equals(uri.getScheme()) || !"github.com".equals(uri.getEncodedAuthority()) ||
       uri.getEncodedQuery() != null || uri.getEncodedFragment() != null ||
       uri.getEncodedPath() == null || !uri.getEncodedPath().matches(
        "/19192207757-max/medlex/releases/download/v[0-9]+\\.[0-9]+\\.[0-9]+/Medlex(-Specimens)?\\.apk")) return;
   runOnUiThread(() -> {
    try {
     startActivity(new Intent(Intent.ACTION_VIEW, uri));
    } catch (android.content.ActivityNotFoundException error) {
     Toast.makeText(MainActivity.this, "找不到可下载更新的浏览器", Toast.LENGTH_SHORT).show();
    }
   });
  }
  @JavascriptInterface
  public String loadProgress() {
   return getSharedPreferences(PROGRESS_FILE, MODE_PRIVATE).getString(PROGRESS_KEY, null);
  }

  @JavascriptInterface
  public boolean saveProgress(String json) {
   return getSharedPreferences(PROGRESS_FILE, MODE_PRIVATE).edit().putString(PROGRESS_KEY, json).commit();
  }

  @JavascriptInterface public void speak(String text) {
   runOnUiThread(() -> playSpeech(text, false));
  }

  @JavascriptInterface public void speakAutomatically(String text) {
   runOnUiThread(() -> playSpeech(text, true));
  }

  @JavascriptInterface public void stopSpeaking() {
   runOnUiThread(() -> {
    pendingSpeech = null;
    if (ready) tts.stop();
   });
  }
  @JavascriptInterface public void exportProgress(String data){runOnUiThread(()->{pending=data;Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("application/json");i.putExtra(Intent.EXTRA_TITLE,data.startsWith("{\"atlasBackup\":")?"medlex-atlas.json":"medlex-progress.json");try{startActivityForResult(i,42);}catch(Exception e){pending=null;Toast.makeText(MainActivity.this,"无法打开保存位置",Toast.LENGTH_SHORT).show();}});}
 }
 @Override protected void onActivityResult(int req,int result,Intent data){super.onActivityResult(req,result,data);if(req==41&&chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));chooser=null;}if(req==42){if(result==RESULT_OK&&data!=null&&data.getData()!=null&&pending!=null){try(OutputStream out=getContentResolver().openOutputStream(data.getData())){if(out==null)throw new Exception();out.write(pending.getBytes(StandardCharsets.UTF_8));Toast.makeText(this,"已导出",Toast.LENGTH_SHORT).show();}catch(Exception e){Toast.makeText(this,"导出失败",Toast.LENGTH_SHORT).show();}}pending=null;}}
 @Override protected void onDestroy(){if(tts!=null){tts.stop();tts.shutdown();}if(web!=null)web.destroy();super.onDestroy();}
 @Override public void onBackPressed() {
  if (web != null && web.canGoBack()) {
   web.goBack();
   return;
  }
  super.onBackPressed();
 }
}
