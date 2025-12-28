import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Slider from '@react-native-community/slider';
import * as Speech from 'expo-speech';

import { useAccessibility, getFontSizeScale } from '@/src/contexts/AccessibilityContext';
import { useScan } from '@/src/contexts/ScanContext';
import { splitIntoParagraphs } from '@/src/services/ocrService';
import { countWords, estimateDurationSeconds, formatDuration } from '@/src/services/ttsService';
import { detectLanguage, getLanguageName } from '@/src/services/languageService';
import { getPalette } from '@/src/ui/theme';
import { useColorScheme } from '@/components/useColorScheme';

type PlaybackStatus = 'idle' | 'speaking' | 'paused';

export default function PlayerScreen() {
  const router = useRouter();
  const { settings, updateSettings } = useAccessibility();
  const { scan, clearScan } = useScan();
  const colorScheme = useColorScheme() ?? 'light';
  const palette = getPalette({ colorScheme, highContrast: settings.highContrast });
  const fontScale = getFontSizeScale(settings.fontSize);

  const textToRead = scan?.text || scan?.rawText || '';
  const paragraphs = useMemo(() => splitIntoParagraphs(textToRead), [textToRead]);

  // Automatically detect language from text
  const detectedLanguage = useMemo(() => detectLanguage(textToRead), [textToRead]);

  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [paragraphIndex, setParagraphIndex] = useState(0);
  const nextTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusRef = useRef<PlaybackStatus>('idle');

  // Voice feedback for blind users - announces button actions
  const speakFeedback = useCallback((message: string) => {
    Speech.stop();
    Speech.speak(message, { language: 'en-US', rate: 1.3 });
  }, []);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const totalWords = useMemo(() => countWords(textToRead), [textToRead]);
  const totalDuration = useMemo(
    () => estimateDurationSeconds(totalWords, settings.speakRate),
    [totalWords, settings.speakRate]
  );

  const wordsBeforeIndex = useMemo(() => {
    const before = paragraphs.slice(0, Math.min(paragraphIndex, paragraphs.length)).join(' ');
    return countWords(before);
  }, [paragraphIndex, paragraphs]);

  const currentDuration = useMemo(
    () => estimateDurationSeconds(wordsBeforeIndex, settings.speakRate),
    [wordsBeforeIndex, settings.speakRate]
  );

  const stopInternal = useCallback(async () => {
    if (nextTimeoutRef.current) {
      clearTimeout(nextTimeoutRef.current);
      nextTimeoutRef.current = null;
    }

    await Speech.stop();
  }, []);

  const stop = useCallback(async () => {
    await stopInternal();
    setStatus('idle');
    setParagraphIndex(0);
  }, [stopInternal]);

  const speakParagraphFrom = useCallback(
    async (startIndex: number) => {
      await stopInternal();

      const safeStart = Math.max(0, Math.min(startIndex, Math.max(paragraphs.length - 1, 0)));
      setParagraphIndex(safeStart);
      setStatus('speaking');

      const speakNext = (index: number) => {
        if (statusRef.current !== 'speaking') return;
        if (index >= paragraphs.length) {
          setStatus('idle');
          setParagraphIndex(0);
          return;
        }

        setParagraphIndex(index);

        Speech.speak(paragraphs[index], {
          language: settings.voiceLanguage,
          rate: Math.min(Math.max(settings.speakRate, 0.5), 2.0),
          pitch: 1.0,
          onDone: () => {
            if (statusRef.current !== 'speaking') return;
            nextTimeoutRef.current = setTimeout(() => speakNext(index + 1), 200);
          },
          onError: () => {
            setStatus('idle');
          },
        });
      };

      speakNext(safeStart);
    },
    [paragraphs, settings.speakRate, settings.voiceLanguage, stopInternal]
  );

  const play = useCallback(async () => {
    console.log('play() called, paragraphs.length:', paragraphs.length);
    if (!paragraphs.length) {
      console.log('No paragraphs to play');
      return;
    }

    await Speech.stop();

    const startIdx = status === 'paused' ? paragraphIndex : 0;
    console.log('Starting from paragraph:', startIdx);

    await speakParagraphFrom(startIdx);
  }, [paragraphIndex, paragraphs.length, speakParagraphFrom, status]);

  const pause = useCallback(async () => {
    await stopInternal();
    setStatus('paused');
  }, [stopInternal]);

  useEffect(() => {
    return () => {
      stopInternal();
    };
  }, [stopInternal]);

  if (!textToRead.trim()) {
    return (
      <LinearGradient
        colors={[palette.gradientStart, palette.gradientMiddle, palette.gradientEnd]}
        style={styles.gradient}
      >
        <SafeAreaView style={styles.safe}>
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyIcon, { backgroundColor: palette.surface, shadowColor: palette.primary }]}>
              <Text style={styles.emptyEmoji}>📄</Text>
            </View>
            <Text
              style={{
                color: palette.text,
                fontSize: 20 * fontScale,
                textAlign: 'center',
                fontWeight: '600',
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              No text to read.
            </Text>
            <Text
              style={{
                color: palette.mutedText,
                fontSize: 15 * fontScale,
                textAlign: 'center',
                marginTop: 8,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              Scan a document to get started
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Scan text"
              onPress={() => router.push('/scanner')}
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: palette.primary,
                  shadowColor: palette.primary,
                  transform: [{ scale: pressed ? 0.96 : 1 }],
                }
              ]}>
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: 18 * fontScale,
                  fontWeight: '800',
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                📷 Scan Now
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  const progressMax = Math.max(paragraphs.length - 1, 0);
  const progressPercent = progressMax > 0 ? (paragraphIndex / progressMax) * 100 : 0;

  return (
    <LinearGradient
      colors={[palette.gradientStart, palette.gradientMiddle, palette.gradientEnd]}
      style={styles.gradient}
    >
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          {/* Progress Card */}
          <View style={[styles.progressCard, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}>
            <View style={styles.timestampsRow}>
              <Text
                style={{
                  color: palette.primary,
                  fontSize: 16 * fontScale,
                  fontWeight: '700',
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                {formatDuration(currentDuration)}
              </Text>
              <Text
                style={{
                  color: palette.mutedText,
                  fontSize: 14 * fontScale,
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                {formatDuration(totalDuration)}
              </Text>
            </View>

            {/* Progress bar visual */}
            <View style={[styles.progressBarBg, { backgroundColor: palette.border }]}>
              <View style={[styles.progressBarFill, { backgroundColor: palette.primary, width: `${progressPercent}%` }]} />
            </View>

            <Slider
              accessibilityLabel="Progression"
              minimumValue={0}
              maximumValue={progressMax}
              step={1}
              value={Math.min(paragraphIndex, progressMax)}
              minimumTrackTintColor="transparent"
              maximumTrackTintColor="transparent"
              thumbTintColor={palette.primary}
              style={styles.slider}
              onSlidingComplete={async (value) => {
                const idx = Math.round(value);
                setParagraphIndex(idx);
                if (status === 'speaking') {
                  await speakParagraphFrom(idx);
                }
              }}
            />
          </View>

          {/* Main Controls */}
          <View style={styles.controlsRow}>
            {/* Play/Pause Button - Large circular */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={status === 'speaking' ? 'Pause reading' : 'Play reading'}
              onPress={async () => {
                console.log('Play button pressed, status:', status, 'paragraphs:', paragraphs.length);
                if (status === 'speaking') {
                  await pause();
                } else {
                  if (paragraphs.length === 0) {
                    console.log('No paragraphs to read');
                    return;
                  }
                  await play();
                }
              }}
              style={({ pressed }) => [
                styles.playButton,
                {
                  backgroundColor: palette.primary,
                  shadowColor: palette.primary,
                  shadowOpacity: status === 'speaking' ? 0.5 : 0.3,
                  transform: [{ scale: pressed ? 0.95 : 1 }],
                }
              ]}>
              {/* Glow ring when playing */}
              {status === 'speaking' && (
                <View style={[styles.glowRing, { borderColor: palette.glow }]} />
              )}
              <Text style={styles.playButtonIcon}>
                {status === 'speaking' ? '⏸️' : '▶️'}
              </Text>
            </Pressable>

            {/* Stop Button */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stop reading"
              onPress={() => {
                speakFeedback('Stopped');
                stop();
              }}
              style={({ pressed }) => [
                styles.stopButton,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  transform: [{ scale: pressed ? 0.95 : 1 }],
                }
              ]}>
              <Text style={styles.stopButtonIcon}>⏹️</Text>
              <Text
                style={{
                  color: palette.text,
                  fontSize: 14 * fontScale,
                  fontWeight: '700',
                  marginTop: 4,
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                Stop
              </Text>
            </Pressable>
          </View>

          {/* Speed Control */}
          <View style={[styles.speedCard, { borderColor: palette.border, backgroundColor: palette.surfaceElevated }]}>
            <View style={styles.speedHeader}>
              <Text style={{ fontSize: 20 }}>🎚️</Text>
              <Text
                style={{
                  color: palette.text,
                  fontSize: 16 * fontScale,
                  fontWeight: '700',
                  marginLeft: 8,
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                Speed
              </Text>
              <View style={[styles.speedBadge, { backgroundColor: palette.primary }]}>
                <Text style={styles.speedBadgeText}>{settings.speakRate.toFixed(1)}x</Text>
              </View>
            </View>

            <Slider
              accessibilityLabel="Vitesse de lecture"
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
          </View>

          {/* Secondary Actions */}
          <View style={styles.secondaryActionsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Rescan - Take a new photo"
              onPress={async () => {
                speakFeedback('Opening scanner');
                await stopInternal();
                clearScan();
                router.push('/scanner');
              }}
              style={({ pressed }) => [
                styles.secondaryButton,
                {
                  borderColor: palette.border,
                  backgroundColor: palette.surface,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                }
              ]}>
              <Text style={{ fontSize: 20, marginBottom: 4 }}>📷</Text>
              <Text
                style={{
                  color: palette.text,
                  fontSize: 14 * fontScale,
                  fontWeight: '700',
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                Rescan
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open settings"
              onPress={() => {
                speakFeedback('Opening settings');
                router.push('/settings');
              }}
              style={({ pressed }) => [
                styles.secondaryButton,
                {
                  borderColor: palette.border,
                  backgroundColor: palette.surface,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                }
              ]}>
              <Text style={{ fontSize: 20, marginBottom: 4 }}>⚙️</Text>
              <Text
                style={{
                  color: palette.text,
                  fontSize: 14 * fontScale,
                  fontWeight: '700',
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                Settings
              </Text>
            </Pressable>
          </View>

          {/* Text Display */}
          <ScrollView
            style={[styles.textBox, { borderColor: palette.border, backgroundColor: palette.surfaceElevated }]}
            contentContainerStyle={styles.textBoxContent}
          >
            <Text
              selectable
              style={{
                color: palette.text,
                fontSize: 18 * fontScale,
                lineHeight: 28 * fontScale,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              {textToRead}
            </Text>
          </ScrollView>

          {/* Footer Info */}
          <View style={[styles.footer, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text
              style={{
                color: palette.mutedText,
                fontSize: 12 * fontScale,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              📄 {Math.min(paragraphIndex + 1, Math.max(paragraphs.length, 1))}/{Math.max(paragraphs.length, 1)}
            </Text>
            <Text
              style={{
                color: palette.mutedText,
                fontSize: 12 * fontScale,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              🔊 {getLanguageName(settings.voiceLanguage)}
            </Text>
          </View>
        </View>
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
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  emptyContainer: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  emptyIcon: {
    width: 100,
    height: 100,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  emptyEmoji: {
    fontSize: 48,
  },
  primaryButton: {
    minHeight: 60,
    minWidth: 200,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    marginTop: 20,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  progressCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
  },
  timestampsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  slider: {
    width: '100%',
    minHeight: 44,
    marginTop: -10,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    marginBottom: 16,
  },
  playButton: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 10,
  },
  glowRing: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 3,
    opacity: 0.5,
  },
  playButtonIcon: {
    fontSize: 36,
  },
  stopButton: {
    width: 70,
    height: 70,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  stopButtonIcon: {
    fontSize: 24,
  },
  speedCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
  },
  speedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  speedBadge: {
    marginLeft: 'auto',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  speedBadgeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 70,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  textBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
  },
  textBoxContent: {
    padding: 18,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
});
