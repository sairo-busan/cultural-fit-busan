package com.sairo.app;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Capacitor 는 뒤로 가기를 처리하지 않아 기본 동작(앱 종료)으로 간다.
        // 열린 모달이 있으면 맨 위 모달만 닫고, 없으면 화면 기록을 거슬러 가고, 그것도 없으면 기본 동작을 따른다.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            private boolean pending = false;
            private long startedAt = 0;
            private int seq = 0;

            @Override
            public void handleOnBackPressed() {
                // 1초 안에 답이 없으면(렌더러 재시작 등) 잠금을 풀고, 늦게 온 이전 답은 버린다
                long now = SystemClock.uptimeMillis();
                if (pending && now - startedAt < 1000) return;
                pending = true;
                startedAt = now;
                final int my = ++seq;
                WebView webView = getBridge().getWebView();
                webView.evaluateJavascript("window.__sairoBack ? window.__sairoBack() : false", value -> {
                    if (my != seq) return;
                    pending = false;
                    if ("true".equals(value)) return;
                    if (webView.canGoBack()) {
                        webView.goBack();
                        return;
                    }
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                });
            }
        });
    }
}
