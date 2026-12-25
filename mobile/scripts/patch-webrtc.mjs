// react-native-webrtc 124 calls CompletableFuture.orTimeout() when screen sharing starts.
// Android 11 and older do not have it, so the app crashed. This swaps in a plain timer.
// Runs after every npm install.
import fs from 'node:fs';

const file = new URL('../node_modules/react-native-webrtc/android/src/main/java/com/oney/WebRTCModule/GetUserMediaImpl.java', import.meta.url);
const source = fs.readFileSync(file, 'utf8');
const broken = /MediaProjectionService\.launch\(activity\)\s*\.orTimeout\(10, TimeUnit\.SECONDS\)\s*\.whenCompleteAsync\(/;

if (broken.test(source)) {
  fs.writeFileSync(file, source.replace(broken, `java.util.concurrent.CompletableFuture<Void> started = MediaProjectionService.launch(activity);
                    new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(
                        () -> started.completeExceptionally(new java.util.concurrent.TimeoutException()),
                        TimeUnit.SECONDS.toMillis(10));
                    started.whenCompleteAsync(`));
  console.log('react-native-webrtc: screen sharing fixed for Android 11 and older');
} else if (source.includes('.orTimeout(')) {
  throw new Error('react-native-webrtc changed: update scripts/patch-webrtc.mjs');
}
