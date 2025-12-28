import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColorScheme } from '@/components/useColorScheme';
import { getFontSizeScale, useAccessibility } from '@/src/contexts/AccessibilityContext';
import { getPalette } from '@/src/ui/theme';

export default function ScannerScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [scanType, setScanType] = useState<'text' | 'items'>('text');

  const { settings } = useAccessibility();
  const colorScheme = useColorScheme() ?? 'light';
  const palette = getPalette({ colorScheme, highContrast: settings.highContrast });
  const fontScale = getFontSizeScale(settings.fontSize);

  const speakFeedback = useCallback(
    (message: string) => {
      Speech.stop();
      Speech.speak(message, {
        language: 'en-US',
        rate: Math.min(Math.max(settings.speakRate, 0.5), 2.0),
      });
    },
    [settings.speakRate]
  );

  const handleCapture = useCallback(async () => {
    if (isProcessing) return;
    if (!cameraRef.current) return;

    setIsProcessing(true);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.95,
        exif: false,
      });

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      speakFeedback('Photo captured. Opening editor.');

      const uri = (photo as any)?.uri as string | undefined;
      if (!uri) {
        throw new Error('No photo URI returned');
      }

      router.push(`/image-editor?uri=${encodeURIComponent(uri)}&scanType=${scanType}`);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error('Capture error:', message);
      Alert.alert('Capture Error', message);
      speakFeedback(`Error: ${message}`);
    } finally {
      setIsProcessing(false);
    }
  }, [isProcessing, router, speakFeedback]);

  if (!permission) {
    return <View />;
  }

  if (!permission.granted) {
    return (
      <LinearGradient
        colors={[palette.gradientStart, palette.gradientMiddle, palette.gradientEnd]}
        style={styles.gradient}
      >
        <SafeAreaView style={styles.safe}>
          <View style={styles.permissionContainer}>
            <View style={[styles.permissionIcon, { backgroundColor: palette.surface, shadowColor: palette.primary }]}>
              <Text style={styles.permissionEmoji}>📷</Text>
            </View>
            <Text
              style={{
                color: palette.text,
                fontSize: 20 * fontScale,
                textAlign: 'center',
                fontWeight: '600',
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              Camera Access Required
            </Text>
            <Text
              style={{
                color: palette.mutedText,
                fontSize: 15 * fontScale,
                textAlign: 'center',
                marginTop: 8,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              Allow camera access to identify objects
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Allow camera"
              onPress={requestPermission}
              style={({ pressed }) => [
                styles.permissionButton,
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
                ✓ Allow Camera
              </Text>
            </Pressable>

            {Platform.OS === 'android' && (
              <Text style={{ color: palette.mutedText, marginTop: 16, textAlign: 'center', fontSize: 13 }}>
                Make sure the backend is running for object recognition
              </Text>
            )}
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <View style={styles.root}>
      <Pressable
        style={styles.camera}
        onPress={handleCapture}
        disabled={isProcessing}
        accessibilityRole="button"
        accessibilityLabel="Tap anywhere to identify objects"
        accessibilityHint="Double tap to capture and identify objects in front of you"
      >
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
      </Pressable>

      {/* Scan Frame Overlay */}
      <View style={styles.frameContainer} pointerEvents="none">
        {/* Corner brackets */}
        <View style={[styles.cornerTL, { borderColor: palette.primary }]} />
        <View style={[styles.cornerTR, { borderColor: palette.primary }]} />
        <View style={[styles.cornerBL, { borderColor: palette.primary }]} />
        <View style={[styles.cornerBR, { borderColor: palette.primary }]} />
      </View>

      <SafeAreaView pointerEvents="box-none" style={styles.overlaySafe}>
        <View pointerEvents="box-none" style={styles.overlayContent}>
          {/* Scan Type Selection */}
          <View style={styles.scanTypeContainer}>
            <Pressable
              onPress={() => setScanType('text')}
              style={({ pressed }) => [
                styles.scanTypeBtn,
                {
                  backgroundColor: scanType === 'text' ? palette.primary : palette.surface,
                  borderColor: scanType === 'text' ? palette.primary : palette.border,
                  transform: [{ scale: pressed ? 0.96 : 1 }],
                }
              ]}
            >
              <Text style={{ fontSize: 22, marginBottom: 4 }}>📖</Text>
              <Text style={{
                color: scanType === 'text' ? '#FFF' : palette.text,
                fontSize: 12 * fontScale,
                fontWeight: '700',
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>Text</Text>
            </Pressable>
            <Pressable
              onPress={() => setScanType('items')}
              style={({ pressed }) => [
                styles.scanTypeBtn,
                {
                  backgroundColor: scanType === 'items' ? palette.primary : palette.surface,
                  borderColor: scanType === 'items' ? palette.primary : palette.border,
                  transform: [{ scale: pressed ? 0.96 : 1 }],
                }
              ]}
            >
              <Text style={{ fontSize: 22, marginBottom: 4 }}>🔍</Text>
              <Text style={{
                color: scanType === 'items' ? '#FFF' : palette.text,
                fontSize: 12 * fontScale,
                fontWeight: '700',
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>Items</Text>
            </Pressable>
          </View>

          {/* Hint text */}
          <View style={[styles.hintBadge, { backgroundColor: palette.overlay }]}>
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 15 * fontScale,
                textAlign: 'center',
                fontWeight: '600',
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              {isProcessing ? '⏳ Processing...' : `👆 Tap to scan ${scanType === 'text' ? 'text' : 'items'}`}
            </Text>
          </View>

          {/* Capture Button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isProcessing ? 'Processing' : 'Identify object'}
            disabled={isProcessing}
            onPress={handleCapture}
            style={({ pressed }) => [
              styles.captureButton,
              {
                opacity: pressed || isProcessing ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              },
            ]}>
            <LinearGradient
              colors={[palette.primary, palette.primaryDark, palette.primary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.captureGradient}
            >
              {/* Glow overlay */}
              <View style={[styles.captureGlow, { backgroundColor: palette.glow }]} />
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: 18 * fontScale,
                  fontWeight: '800',
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                {isProcessing ? '⏳ Processing…' : '📷 Capture'}
              </Text>
            </LinearGradient>
          </Pressable>

          {isProcessing && (
            <View style={styles.processingRow}>
              <ActivityIndicator color="#FFFFFF" size="small" />
              <Text style={[styles.processingText, { fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined }]}>
                Identifying object...
              </Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  camera: {
    flex: 1,
  },
  frameContainer: {
    position: 'absolute',
    top: '15%',
    left: '10%',
    right: '10%',
    bottom: '30%',
  },
  cornerTL: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 40,
    height: 40,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 40,
    height: 40,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 8,
  },
  cornerBL: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 40,
    height: 40,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 40,
    height: 40,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 8,
  },
  overlaySafe: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
  },
  overlayContent: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  hintBadge: {
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 30,
    marginBottom: 20,
  },
  captureButton: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  captureGradient: {
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  captureGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    opacity: 0.3,
  },
  processingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    gap: 10,
  },
  processingText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  permissionContainer: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  permissionIcon: {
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
  permissionEmoji: {
    fontSize: 48,
  },
  permissionButton: {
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
  scanTypeContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  scanTypeBtn: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
});
