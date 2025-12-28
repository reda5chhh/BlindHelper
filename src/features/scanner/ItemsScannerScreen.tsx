import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColorScheme } from '@/components/useColorScheme';
import { getFontSizeScale, useAccessibility } from '@/src/contexts/AccessibilityContext';
import { recognizeObjectsFromImage } from '@/src/services/objectRecognitionService';
import { getPalette } from '@/src/ui/theme';

export default function ScannerScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [capturedPhotoUri, setCapturedPhotoUri] = useState<string | null>(null);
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

      const uri = (photo as any)?.uri as string | undefined;
      if (!uri) {
        throw new Error('No photo URI returned');
      }

      // Show the captured photo preview
      setCapturedPhotoUri(uri);
      speakFeedback('Photo captured. Analyzing image.');

      // Directly process the image for object recognition
      speakFeedback('Analyzing image. Please wait.');

      const recognition = await recognizeObjectsFromImage(uri);

      if (!recognition.objects || recognition.objects.length === 0) {
        speakFeedback('No objects detected. Try getting closer or improving lighting.');
        setIsProcessing(false);
        return;
      }

      // Speak the description of detected items
      const itemsList = recognition.objects.map(obj => obj.class).join(', ');
      const feedbackMessage = recognition.description || `I see: ${itemsList}`;
      speakFeedback(feedbackMessage);

      // Clean up the temporary photo file and preview
      await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => { });
      setCapturedPhotoUri(null);

      // Done - no alert, just speech feedback

    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error('Capture/Recognition error:', message);
      Alert.alert('Error', message);
      speakFeedback(`Error: ${message}`);
    } finally {
      setIsProcessing(false);
    }
  }, [isProcessing, speakFeedback]);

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
              accessibilityLabel="Allow camera access"
              accessibilityHint="Grant camera permission to identify items"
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
      {/* Camera view - no tap to capture */}
      <View style={styles.camera}>
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
      </View>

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
              {isProcessing ? '⏳ Identifying...' : '📸 Tap button below to identify items'}
            </Text>
          </View>

          {/* Large Capture Button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isProcessing ? 'Processing' : 'Capture and identify items'}
            accessibilityHint="Double tap to take a photo and automatically identify items"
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
              {isProcessing ? (
                <>
                  <ActivityIndicator color="#FFFFFF" size="large" />
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: 20 * fontScale,
                      fontWeight: '800',
                      marginTop: 12,
                      fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                    }}>
                    Analyzing...
                  </Text>
                </>
              ) : (
                <>
                  <Text style={{ fontSize: 48 }}>📷</Text>
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: 22 * fontScale,
                      fontWeight: '800',
                      marginTop: 12,
                      fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                    }}>
                    Capture & Identify
                  </Text>
                </>
              )}
            </LinearGradient>
          </Pressable>

          {isProcessing && (
            <View style={styles.processingRow}>
              <Text style={[styles.processingText, { fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined }]}>
                Identifying items...
              </Text>
            </View>
          )}
        </View>
      </SafeAreaView>

      {/* Photo Preview Overlay */}
      {capturedPhotoUri && (
        <View style={styles.photoPreviewContainer}>
          <Image
            source={{ uri: capturedPhotoUri }}
            style={styles.photoPreview}
            resizeMode="contain"
          />
          <View style={styles.photoPreviewOverlay}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={[styles.photoPreviewText, { fontSize: 20 * fontScale, fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined }]}>
              Analyzing image...
            </Text>
          </View>
        </View>
      )}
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
    borderRadius: 24,
    overflow: 'hidden',
    width: '100%',
    marginBottom: 20,
  },
  captureGradient: {
    minHeight: 100,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
    paddingVertical: 20,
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
  photoPreviewContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
    zIndex: 999,
  },
  photoPreview: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  photoPreviewOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  photoPreviewText: {
    color: '#FFFFFF',
    fontWeight: '700',
    textAlign: 'center',
  },
});
