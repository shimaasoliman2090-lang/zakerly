package com.lesson.summary;

import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

// يضيف زر الطباعة الحقيقي (طابعة أو حفظ PDF) داخل التطبيق
public class MainActivity extends BridgeActivity {

  public class PrintBridge {
    @JavascriptInterface
    public void print() {
      runOnUiThread(new Runnable() {
        @Override
        public void run() {
          WebView wv = bridge.getWebView();
          PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
          PrintDocumentAdapter adapter = wv.createPrintDocumentAdapter("lesson");
          pm.print("Lesson", adapter, new PrintAttributes.Builder().build());
        }
      });
    }
  }

  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    bridge.getWebView().addJavascriptInterface(new PrintBridge(), "AndroidPrint");
  }
}
