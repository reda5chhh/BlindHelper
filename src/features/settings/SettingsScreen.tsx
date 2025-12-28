import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Slider from '@react-native-community/slider';
import * as Speech from 'expo-speech';

import { getFontSizeScale, useAccessibility } from '@/src/contexts/AccessibilityContext';
import { useBackendConfig } from '@/src/contexts/BackendConfigContext';
import { getPalette } from '@/src/ui/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { backendHealthCheck, getBackendBaseUrl } from '@/src/services/backendService';
import { clearUploadQueue, flushUploadQueue, getUploadQueueCount } from '@/src/services/uploadQueueService';

// Voice language is fixed to English (en-US)

export default function SettingsScreen() {
  const { settings, updateSettings, resetSettings } = useAccessibility();
  const { config, updateConfig, resetConfig } = useBackendConfig();
  const colorScheme = useColorScheme() ?? 'light';
  const palette = getPalette({ colorScheme, highContrast: settings.highContrast });
  const fontScale = getFontSizeScale(settings.fontSize);

  const [queueCount, setQueueCount] = useState(0);
  const [backendOk, setBackendOk] = useState<boolean | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const refreshStatus = useCallback(async () => {
    const [count, ok] = await Promise.all([
      getUploadQueueCount().catch(() => 0),
      backendHealthCheck().catch(() => false),
    ]);

    setQueueCount(count);
    setBackendOk(ok);
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus, config.apiKey, config.baseUrl]);

  const fontSizeOptions = useMemo(
    () => [
      { label: 'Small', value: 'small' as const },
      { label: 'Normal', value: 'normal' as const },
      { label: 'Large', value: 'large' as const },
    ],
    []
  );

  return (
    <LinearGradient
      colors={[palette.gradientStart, palette.gradientMiddle, palette.gradientEnd]}
      style={styles.gradient}
    >
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container}>
          <Text
            accessibilityRole="header"
            style={{
              color: palette.text,
              fontSize: 28 * fontScale,
              fontWeight: '800',
              fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
            }}>
            ⚙️ Settings
          </Text>

          {/* English Only */}
          <View style={[styles.card, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]} >
            <Text
              style={{
                color: palette.text,
                fontSize: 16 * fontScale,
                fontWeight: '700',
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              🔊 Voice: English
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]} >
            <Text
              style={{
                color: palette.text,
                fontSize: 16 * fontScale,
                fontWeight: '700',
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              Reading Speed: {settings.speakRate.toFixed(1)}x
            </Text>
            <Slider
              accessibilityLabel="Reading speed"
              minimumValue={0.5}
              maximumValue={2.0}
              step={0.1}
              value={settings.speakRate}
              minimumTrackTintColor={palette.primary}
              maximumTrackTintColor={palette.border}
              thumbTintColor={palette.primary}
              style={styles.slider}
              onValueChange={(value) => updateSettings({ speakRate: value })}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Test voice"
              onPress={() => {
                Speech.stop();
                Speech.speak('Test', { language: settings.voiceLanguage, rate: settings.speakRate });
              }}
              style={[styles.smallButton, { borderColor: palette.border }]}>
              <Text
                style={{
                  color: palette.text,
                  fontSize: 16 * fontScale,
                  fontWeight: '700',
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                Test
              </Text>
            </Pressable>
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]} >
            <View style={styles.switchRow}>
              <Text
                style={{
                  color: palette.text,
                  fontSize: 16 * fontScale,
                  fontWeight: '700',
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                High Contrast
              </Text>
              <Switch
                accessibilityLabel="Enable high contrast"
                value={settings.highContrast}
                onValueChange={(value) => updateSettings({ highContrast: value })}
              />
            </View>

            <View style={[styles.switchRow, { marginTop: 12 }]} >
              <Text
                style={{
                  color: palette.text,
                  fontSize: 16 * fontScale,
                  fontWeight: '700',
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                Dyslexia Font (Lexend)
              </Text>
              <Switch
                accessibilityLabel="Enable dyslexia font"
                value={settings.dyslexiaFont}
                onValueChange={(value) => updateSettings({ dyslexiaFont: value })}
              />
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]} >
            <Text
              style={{
                color: palette.text,
                fontSize: 16 * fontScale,
                fontWeight: '700',
                marginBottom: 12,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              Text Size
            </Text>

            <View style={styles.segmentRow}>
              {fontSizeOptions.map((opt) => {
                const selected = opt.value === settings.fontSize;
                return (
                  <Pressable
                    key={opt.value}
                    accessibilityRole="button"
                    accessibilityLabel={opt.label}
                    onPress={() => updateSettings({ fontSize: opt.value })}
                    style={[
                      styles.segment,
                      {
                        backgroundColor: selected ? palette.primary : 'transparent',
                        borderColor: selected ? palette.primary : palette.border,
                      },
                    ]}>
                    <Text
                      style={{
                        color: selected ? '#FFFFFF' : palette.text,
                        fontSize: 14 * fontScale,
                        fontWeight: '800',
                        fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                      }}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Image Resize Settings */}
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text
              style={{
                color: palette.text,
                fontSize: 16 * fontScale,
                fontWeight: '700',
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              📷 Image Resize: {settings.imageResizeMax}px
            </Text>
            <Text
              style={{
                color: palette.mutedText,
                fontSize: 12 * fontScale,
                marginTop: 4,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              Smaller = faster, Larger = better quality
            </Text>
            <Slider
              accessibilityLabel="Image resize maximum dimension"
              minimumValue={1000}
              maximumValue={3000}
              step={500}
              value={settings.imageResizeMax}
              minimumTrackTintColor={palette.primary}
              maximumTrackTintColor={palette.border}
              thumbTintColor={palette.primary}
              style={styles.slider}
              onValueChange={(value) => updateSettings({ imageResizeMax: value })}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: palette.mutedText, fontSize: 12 * fontScale }}>1000px</Text>
              <Text style={{ color: palette.mutedText, fontSize: 12 * fontScale }}>3000px</Text>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]} >
            <Text
              style={{
                color: palette.text,
                fontSize: 16 * fontScale,
                fontWeight: '700',
                marginBottom: 10,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              Backend
            </Text>

            <Text
              style={{
                color: palette.mutedText,
                fontSize: 14 * fontScale,
                marginBottom: 10,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              URL in use: {getBackendBaseUrl()}
            </Text>

            <Text
              style={{
                color: palette.text,
                fontSize: 14 * fontScale,
                fontWeight: '700',
                marginBottom: 8,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              URL (optional)
            </Text>

            <TextInput
              accessibilityLabel="Backend URL"
              value={config.baseUrl}
              onChangeText={(value) => updateConfig({ baseUrl: value })}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="http://10.0.2.2:3001"
              placeholderTextColor={palette.mutedText}
              style={{
                minHeight: 48,
                borderWidth: 1,
                borderColor: palette.border,
                borderRadius: 12,
                paddingHorizontal: 12,
                color: palette.text,
                fontSize: 14 * fontScale,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}
            />

            <Text
              style={{
                color: palette.text,
                fontSize: 14 * fontScale,
                fontWeight: '700',
                marginTop: 12,
                marginBottom: 8,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              API key (optional)
            </Text>

            <TextInput
              accessibilityLabel="Backend API key"
              value={config.apiKey}
              onChangeText={(value) => updateConfig({ apiKey: value })}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="x-api-key"
              placeholderTextColor={palette.mutedText}
              secureTextEntry
              style={{
                minHeight: 48,
                borderWidth: 1,
                borderColor: palette.border,
                borderRadius: 12,
                paddingHorizontal: 12,
                color: palette.text,
                fontSize: 14 * fontScale,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Test connection"
                onPress={() => {
                  void refreshStatus();
                }}
                style={[styles.smallButton, { flex: 1, borderColor: palette.border }]} >
                <Text
                  style={{
                    color: palette.text,
                    fontSize: 14 * fontScale,
                    fontWeight: '800',
                    fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                  }}>
                  Connection: {backendOk === null ? '—' : backendOk ? 'OK' : 'Failed'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reset backend settings"
                onPress={() => {
                  resetConfig();
                  void refreshStatus();
                }}
                style={[styles.smallButton, { flex: 1, borderColor: palette.border }]} >
                <Text
                  style={{
                    color: palette.text,
                    fontSize: 14 * fontScale,
                    fontWeight: '800',
                    fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                  }}>
                  Reset
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]} >
            <Text
              style={{
                color: palette.text,
                fontSize: 16 * fontScale,
                fontWeight: '700',
                marginBottom: 10,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              Sync
            </Text>

            <Text
              style={{
                color: palette.text,
                fontSize: 14 * fontScale,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              Pending uploads: {queueCount}
            </Text>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sync now"
                disabled={isSyncing}
                onPress={() => {
                  setIsSyncing(true);
                  void flushUploadQueue()
                    .then(() => refreshStatus())
                    .finally(() => setIsSyncing(false));
                }}
                style={[styles.smallButton, { flex: 1, borderColor: palette.border }]} >
                {isSyncing ? (
                  <ActivityIndicator color={palette.primary} />
                ) : (
                  <Text
                    style={{
                      color: palette.text,
                      fontSize: 14 * fontScale,
                      fontWeight: '800',
                      fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                    }}>
                    Sync Now
                  </Text>
                )}
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear queue"
                disabled={isSyncing}
                onPress={() => {
                  setIsSyncing(true);
                  void clearUploadQueue()
                    .then(() => refreshStatus())
                    .finally(() => setIsSyncing(false));
                }}
                style={[styles.smallButton, { flex: 1, borderColor: palette.border }]} >
                <Text
                  style={{
                    color: palette.text,
                    fontSize: 14 * fontScale,
                    fontWeight: '800',
                    fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                  }}>
                  Clear
                </Text>
              </Pressable>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset settings"
            onPress={() => resetSettings()}
            style={[styles.resetButton, { borderColor: palette.border }]} >
            <Text
              style={{
                color: palette.text,
                fontSize: 16 * fontScale,
                fontWeight: '800',
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              Reset All Settings
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  container: {
    padding: 16,
    gap: 14,
  },
  card: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
  },
  slider: {
    width: '100%',
    minHeight: 44,
    marginTop: 10,
  },
  smallButton: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionRow: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 10,
  },
  segment: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetButton: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
