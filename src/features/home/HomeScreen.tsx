import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColorScheme } from '@/components/useColorScheme';
import { getFontSizeScale, useAccessibility } from '@/src/contexts/AccessibilityContext';
import { useScan } from '@/src/contexts/ScanContext';
import { A11yButton } from '@/src/ui/components/A11yButton';
import { getPalette } from '@/src/ui/theme';

export default function HomeScreen() {
  const router = useRouter();
  const { settings } = useAccessibility();
  const { scan } = useScan();
  const colorScheme = useColorScheme() ?? 'light';
  const palette = getPalette({ colorScheme, highContrast: settings.highContrast });
  const fontScale = getFontSizeScale(settings.fontSize);

  const hasScan = Boolean(scan?.text || scan?.rawText);
  const previewText = useMemo(() => {
    const t = scan?.text || scan?.rawText || '';
    return t.length > 140 ? `${t.slice(0, 140)}…` : t;
  }, [scan]);

  return (
    <LinearGradient
      colors={[palette.gradientStart, palette.gradientMiddle, palette.gradientEnd]}
      style={styles.gradient}
    >
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          {/* Decorative elements */}
          <View style={[styles.decorCircle1, { backgroundColor: palette.glow }]} />
          <View style={[styles.decorCircle2, { backgroundColor: palette.glowSecondary }]} />

          {/* Hero Section */}
          <View style={styles.heroSection}>
            {/* Logo Icon */}
            <View style={[styles.logoContainer, { backgroundColor: palette.surface, shadowColor: palette.primary }]}>
              <Text style={styles.logoEmoji}>📖</Text>
            </View>

            <Text
              accessibilityRole="header"
              style={[
                styles.title,
                {
                  color: palette.text,
                  fontSize: 42 * fontScale,
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                },
              ]}>
              Blind<Text style={{ color: palette.primary }}>Helper</Text>
            </Text>

            <Text
              style={{
                color: palette.mutedText,
                fontSize: 17 * fontScale,
                marginTop: 12,
                textAlign: 'center',
                lineHeight: 26 * fontScale,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              Scan text and listen instantly.{'\n'}Your reading assistant.
            </Text>
          </View>

          {/* Main Action */}
          <View style={styles.mainAction}>
            <A11yButton
              title="Scan"
              icon="📷"
              accessibilityLabel="Scan"
              accessibilityHint="Opens camera to capture and read text aloud"
              onPress={() => router.push('/scanner')}
            />
          </View>

          {/* Secondary Actions */}
          <View style={styles.secondaryActions}>
            <A11yButton
              title="⚙️ Settings"
              accessibilityHint="Change language, reading speed, and other options"
              variant="outline"
              onPress={() => router.push('/settings')}
              style={styles.halfButton}
            />
            <A11yButton
              title="📜 History"
              accessibilityHint="View previously scanned texts"
              variant="outline"
              onPress={() => router.push('/history')}
              style={styles.halfButton}
            />
          </View>

          {hasScan ? (
            <>
              <A11yButton
                title="Continue Reading"
                icon="▶️"
                variant="secondary"
                onPress={() => router.push('/player')}
                style={{ marginTop: 16, width: '100%' }}
              />

              <View style={[
                styles.card,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                  shadowColor: palette.cardShadow,
                }
              ]}>
                {/* Glassmorphism effect */}
                <View style={[styles.cardGlow, { backgroundColor: palette.glow }]} />

                <Text
                  style={{
                    color: palette.accent,
                    fontSize: 13 * fontScale,
                    fontWeight: '700',
                    textTransform: 'uppercase',
                    letterSpacing: 1.2,
                    marginBottom: 10,
                    fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                  }}>
                  ✨ Last Scanned
                </Text>
                <Text
                  style={{
                    color: palette.text,
                    fontSize: 15 * fontScale,
                    lineHeight: 22 * fontScale,
                    fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                  }}>
                  {previewText}
                </Text>
              </View>
            </>
          ) : null}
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
    paddingHorizontal: 24,
    paddingTop: 30,
    alignItems: 'center',
  },
  decorCircle1: {
    position: 'absolute',
    top: -80,
    right: -60,
    width: 200,
    height: 200,
    borderRadius: 100,
    opacity: 0.3,
  },
  decorCircle2: {
    position: 'absolute',
    bottom: 100,
    left: -80,
    width: 180,
    height: 180,
    borderRadius: 90,
    opacity: 0.2,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 36,
  },
  logoContainer: {
    width: 90,
    height: 90,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  logoEmoji: {
    fontSize: 44,
  },
  title: {
    fontWeight: '800',
    letterSpacing: -1,
  },
  mainAction: {
    width: '100%',
    marginBottom: 16,
  },
  secondaryActions: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
  },
  halfButton: {
    flex: 1,
  },
  card: {
    width: '100%',
    marginTop: 20,
    borderWidth: 1,
    borderRadius: 24,
    padding: 20,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 5,
    overflow: 'hidden',
  },
  cardGlow: {
    position: 'absolute',
    top: -30,
    right: -30,
    width: 100,
    height: 100,
    borderRadius: 50,
    opacity: 0.15,
  },
});
