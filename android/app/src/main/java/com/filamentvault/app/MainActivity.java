package com.filamentvault.app;
//
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.Ndef;
import android.os.Bundle;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.content.ComponentName;
import android.content.pm.PackageManager;

import com.getcapacitor.BridgeActivity;

import java.nio.charset.StandardCharsets;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends BridgeActivity implements NfcAdapter.ReaderCallback {
    private static final String TAG = "FilamentVaultNFC";
    private NfcAdapter nfcAdapter;
    private String pendingWritePayload = null;
    private final ExecutorService printerExecutor = Executors.newFixedThreadPool(8);

    private void setLauncherThemeIcon(String mode, String preset) {
        if (mode == null) mode = "light";
        if (preset == null) preset = "navy-burgundy";

        String[] allowedPresets = {
            "navy-burgundy",
            "ocean-teal",
            "harbor-amber",
            "violet-horizon"
        };
        boolean knownPreset = false;
        for (String allowedPreset : allowedPresets) {
            if (allowedPreset.equals(preset)) {
                knownPreset = true;
                break;
            }
        }
        if (!knownPreset) preset = "navy-burgundy";

        String modeSuffix = "dark".equals(mode) ? "dark" : "light";
        String activeAlias = "Launcher_" +
            preset.replace("-", "_") + "_" + modeSuffix;

        PackageManager packageManager = getPackageManager();
        String[] aliasNames = {
            "Launcher_navy_burgundy_light",
            "Launcher_navy_burgundy_dark",
            "Launcher_ocean_teal_light",
            "Launcher_ocean_teal_dark",
            "Launcher_harbor_amber_light",
            "Launcher_harbor_amber_dark",
            "Launcher_violet_horizon_light",
            "Launcher_violet_horizon_dark"
        };

        for (String aliasName : aliasNames) {
            ComponentName alias = new ComponentName(this, getPackageName() + "." + aliasName);
            int newState = aliasName.equals(activeAlias)
                ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
            packageManager.setComponentEnabledSetting(
                alias,
                newState,
                PackageManager.DONT_KILL_APP
            );
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        nfcAdapter = NfcAdapter.getDefaultAdapter(this);

        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public void setPendingWritePayload(String payload) {
                    pendingWritePayload = payload;
                    Log.d(TAG, "Pending write payload set: " + payload);
                }

                @JavascriptInterface
                public void clearPendingWritePayload() {
                    pendingWritePayload = null;
                }

                @JavascriptInterface
                public boolean isNfcAvailable() {
                    return nfcAdapter != null;
                }

                @JavascriptInterface
                public boolean isNfcEnabled() {
                    return nfcAdapter != null && nfcAdapter.isEnabled();
                }

                @JavascriptInterface
                public void startNfcScanning() {
                    runOnUiThread(() -> {
                        if (nfcAdapter != null && nfcAdapter.isEnabled()) {
                            int readerFlags = NfcAdapter.FLAG_READER_NFC_A |
                                              NfcAdapter.FLAG_READER_NFC_B |
                                              NfcAdapter.FLAG_READER_NFC_F |
                                              NfcAdapter.FLAG_READER_NFC_V;
                            nfcAdapter.enableReaderMode(MainActivity.this, MainActivity.this, readerFlags, null);
                        }
                    });
                }

                @JavascriptInterface
                public void stopNfcScanning() {
                    runOnUiThread(() -> {
                        if (nfcAdapter != null) {
                            nfcAdapter.disableReaderMode(MainActivity.this);
                        }
                    });
                }

                @JavascriptInterface
                public void setThemeIcon(String mode, String preset) {
                    setLauncherThemeIcon(mode, preset);
                }
            }, "NativeNfcBridge");
            bridge.getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public void setThemeIcon(String mode, String preset) {
                    setLauncherThemeIcon(mode, preset);
                }
            }, "NativeThemeIconBridge");
            bridge.getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public String getJson(String urlString) {
                    HttpURLConnection connection = null;
                    try {
                        URL url = new URL(urlString);
                        connection = (HttpURLConnection) url.openConnection();
                        connection.setRequestMethod("GET");
                        connection.setRequestProperty("Accept", "application/json");
                        connection.setConnectTimeout(3500);
                        connection.setReadTimeout(3500);
                        int status = connection.getResponseCode();
                        BufferedReader reader = new BufferedReader(new InputStreamReader(
                            status >= 400
                                ? connection.getErrorStream()
                                : connection.getInputStream(),
                            StandardCharsets.UTF_8
                        ));
                        StringBuilder body = new StringBuilder();
                        String line;
                        while ((line = reader.readLine()) != null) {
                            body.append(line);
                        }
                        reader.close();
                        return "__HTTP_STATUS:" + status + "\n" + body.toString();
                    } catch (Exception error) {
                        return "__NETWORK_ERROR:" + error.getMessage();
                    } finally {
                        if (connection != null) connection.disconnect();
                    }
                }

                @JavascriptInterface
                public void getJsonAsync(String urlString) {
                    printerExecutor.execute(() -> {
                        String result = getJson(urlString);
                        if (getBridge() == null || getBridge().getWebView() == null) return;
                        String escapedUrl = jsonEscape(urlString);
                        String escapedResult = jsonEscape(result);
                        String js = "window.dispatchEvent(new CustomEvent('printerBridgeResult',{detail:{url:" +
                            escapedUrl + ",result:" + escapedResult + "}}));";
                        runOnUiThread(() -> getBridge().getWebView().evaluateJavascript(js, null));
                    });
                }
            }, "PrinterBridge");
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (nfcAdapter != null && nfcAdapter.isEnabled()) {
            int readerFlags = NfcAdapter.FLAG_READER_NFC_A |
                              NfcAdapter.FLAG_READER_NFC_B |
                              NfcAdapter.FLAG_READER_NFC_F |
                              NfcAdapter.FLAG_READER_NFC_V;
            nfcAdapter.enableReaderMode(this, this, readerFlags, null);
        }
    }

    @Override
    public void onPause() {
        super.onPause();
        if (nfcAdapter != null) {
            nfcAdapter.disableReaderMode(this);
        }
    }

    @Override
    public void onTagDiscovered(Tag tag) {
        byte[] id = tag.getId();
        StringBuilder sb = new StringBuilder();
        if (id != null) {
            for (int i = 0; i < id.length; i++) {
                if (i > 0) sb.append(":");
                sb.append(String.format("%02X", id[i]));
            }
        }
        String uid = sb.toString();

        boolean writeSuccess = false;
        String writeError = null;

        // Handle tag writing if a payload is queued
        if (pendingWritePayload != null && !pendingWritePayload.isEmpty()) {
            Ndef ndef = Ndef.get(tag);
            if (ndef != null) {
                try {
                    ndef.connect();
                    if (!ndef.isWritable()) {
                        writeError = "Tag is read-only";
                    } else {
                        byte[] textBytes = pendingWritePayload.getBytes(StandardCharsets.UTF_8);
                        byte[] langBytes = "en".getBytes(StandardCharsets.US_ASCII);
                        int langLength = langBytes.length;
                        int textLength = textBytes.length;
                        byte[] payload = new byte[1 + langLength + textLength];

                        payload[0] = (byte) langLength;
                        System.arraycopy(langBytes, 0, payload, 1, langLength);
                        System.arraycopy(textBytes, 0, payload, 1 + langLength, textLength);

                        NdefRecord record = new NdefRecord(
                            NdefRecord.TNF_WELL_KNOWN,
                            NdefRecord.RTD_TEXT,
                            new byte[0],
                            payload
                        );
                        NdefMessage message = new NdefMessage(new NdefRecord[]{record});

                        if (ndef.getMaxSize() < message.toByteArray().length) {
                            writeError = "Tag capacity too small";
                        } else {
                            ndef.writeNdefMessage(message);
                            writeSuccess = true;
                            pendingWritePayload = null;
                        }
                    }
                    ndef.close();
                } catch (Exception e) {
                    writeError = "Failed to write: " + e.getMessage();
                }
            } else {
                writeError = "Tag does not support NDEF format";
            }
        }

        // Read NDEF payload if available
        String payloadText = "";
        Ndef ndef = Ndef.get(tag);
        if (ndef != null) {
            try {
                if (!ndef.isConnected()) {
                    ndef.connect();
                }
                NdefMessage msg = ndef.getNdefMessage();
                if (msg != null) {
                    for (NdefRecord record : msg.getRecords()) {
                        byte[] payload = record.getPayload();
                        if (payload != null && payload.length > 0) {
                            int status = payload[0] & 0xff;
                            int langCodeLen = status & 0x3f;
                            String textEncoding = ((status & 0x80) == 0) ? "UTF-8" : "UTF-16";
                            if (payload.length > langCodeLen + 1) {
                                payloadText = new String(payload, langCodeLen + 1, payload.length - langCodeLen - 1, textEncoding);
                                break;
                            }
                        }
                    }
                }
                ndef.close();
            } catch (Exception e) {
                Log.e(TAG, "Error reading NDEF", e);
            }
        }

        final String finalUid = uid;
        final String finalPayload = payloadText;
        final boolean finalWriteSuccess = writeSuccess;
        final String finalWriteError = writeError;

        runOnUiThread(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                if (finalWriteSuccess) {
                    String js = String.format(
                        "window.dispatchEvent(new CustomEvent('nativeNfcWritten', { detail: { uid: '%s' } }));",
                        finalUid
                    );
                    getBridge().getWebView().evaluateJavascript(js, null);
                } else if (finalWriteError != null) {
                    String js = String.format(
                        "window.dispatchEvent(new CustomEvent('nativeNfcWriteError', { detail: { uid: '%s', error: '%s' } }));",
                        finalUid,
                        finalWriteError.replace("'", "\\'")
                    );
                    getBridge().getWebView().evaluateJavascript(js, null);
                }

                String js = String.format(
                    "window.dispatchEvent(new CustomEvent('nativeNfcScanned', { detail: { uid: '%s', payload: %s } }));",
                    finalUid,
                    jsonEscape(finalPayload)
                );
                getBridge().getWebView().evaluateJavascript(js, null);
            }
        });
    }

    private String jsonEscape(String str) {
        if (str == null || str.isEmpty()) return "null";
        StringBuilder sb = new StringBuilder("\"");
        for (char c : str.toCharArray()) {
            switch (c) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\b': sb.append("\\b"); break;
                case '\f': sb.append("\\f"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (c < ' ') {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
            }
        }
        sb.append("\"");
        return sb.toString();
    }
}
