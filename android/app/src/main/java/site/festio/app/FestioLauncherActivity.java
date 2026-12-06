package site.festio.app;

import android.os.Bundle;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.browser.customtabs.CustomTabsCallback;

import com.google.androidbrowserhelper.trusted.LauncherActivity;

/**
 * FESTIO launcher for sideloaded test APKs.
 *
 * Android Browser Helper's default QualityEnforcer may intentionally throw an
 * uncaught RuntimeException when the browser reports a quality enforcement
 * failure. Such failures can occur until Digital Asset Links is configured for
 * the APK's signing certificate. They must not crash the APK during diagnosis.
 *
 * A plain CustomTabsCallback does not bypass Android's origin verification:
 * the browser may show a normal Custom Tab (with URL bar) when unverified.
 */
public final class FestioLauncherActivity extends LauncherActivity {
    private static final String TAG = "FestioTwa";

    @Override
    protected CustomTabsCallback getCustomTabsCallback() {
        return new CustomTabsCallback() {
            @Override
            public void extraCallback(@NonNull String callbackName, Bundle args) {
                if (callbackName.startsWith("quality_enforcement.")) {
                    Log.w(TAG, "TWA browser quality event: " + callbackName);
                }
                super.extraCallback(callbackName, args);
            }
        };
    }
}
