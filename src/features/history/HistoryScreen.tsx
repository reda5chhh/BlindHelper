import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';

import { getFontSizeScale, useAccessibility } from '@/src/contexts/AccessibilityContext';
import { useScan } from '@/src/contexts/ScanContext';
import { getPalette } from '@/src/ui/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { BackendScan, deleteScan, listScans } from '@/src/services/backendService';

export default function HistoryScreen() {
  const router = useRouter();
  const { settings } = useAccessibility();
  const { setScan } = useScan();
  const colorScheme = useColorScheme() ?? 'light';
  const palette = getPalette({ colorScheme, highContrast: settings.highContrast });
  const fontScale = getFontSizeScale(settings.fontSize);

  const [scans, setScans] = useState<BackendScan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await listScans();
      setScans(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openScan = useCallback(
    (scan: BackendScan) => {
      setScan({
        text: scan.text,
        rawText: scan.rawText,
        blocks: scan.blocks,
        createdAt: scan.createdAt,
      });
      router.push('/player');
    },
    [router, setScan]
  );

  const handleDelete = useCallback(async (id: string) => {
    setError(null);

    try {
      await deleteScan(id);
      setScans((prev) => prev.filter((s) => s.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const emptyText = useMemo(() => {
    if (isLoading) return '';
    if (error) return '';
    return 'No scans recorded.';
  }, [error, isLoading]);

  return (
    <LinearGradient
      colors={[palette.gradientStart, palette.gradientMiddle, palette.gradientEnd]}
      style={styles.gradient}
    >
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <Text
              accessibilityRole="header"
              style={{
                color: palette.text,
                fontSize: 28 * fontScale,
                fontWeight: '800',
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              }}>
              📜 History
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Refresh"
              onPress={() => void load()}
              style={({ pressed }) => [
                styles.refreshButton,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  transform: [{ scale: pressed ? 0.95 : 1 }],
                }
              ]}>
              <Text
                style={{
                  color: palette.text,
                  fontSize: 14 * fontScale,
                  fontWeight: '700',
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                🔄 Refresh
              </Text>
            </Pressable>
          </View>

          {isLoading && (
            <View style={[styles.statusCard, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}>
              <ActivityIndicator color={palette.primary} />
              <Text
                style={{
                  color: palette.mutedText,
                  marginLeft: 12,
                  fontSize: 15 * fontScale,
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                Loading scans…
              </Text>
            </View>
          )}

          {error && (
            <View style={[styles.statusCard, { backgroundColor: palette.surfaceElevated, borderColor: palette.error }]}>
              <Text style={{ fontSize: 18, marginRight: 8 }}>⚠️</Text>
              <Text
                style={{
                  color: palette.error,
                  fontSize: 14 * fontScale,
                  flex: 1,
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                {error}
              </Text>
            </View>
          )}

          {emptyText && !isLoading && (
            <View style={[styles.emptyCard, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}>
              <Text style={styles.emptyIcon}>📄</Text>
              <Text
                style={{
                  color: palette.mutedText,
                  fontSize: 16 * fontScale,
                  textAlign: 'center',
                  fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                }}>
                {emptyText}
              </Text>
              <Pressable
                onPress={() => router.push('/scanner')}
                style={({ pressed }) => [
                  styles.scanButton,
                  {
                    backgroundColor: palette.primary,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  }
                ]}>
                <Text style={{ color: '#FFF', fontWeight: '700' }}>📷 Scan Now</Text>
              </Pressable>
            </View>
          )}

          {scans.map((scan) => {
            const title = scan.text || scan.rawText || '';
            const preview = title.length > 100 ? `${title.slice(0, 100)}…` : title;
            const dateLabel = new Date(scan.createdAt).toLocaleString();

            return (
              <View
                key={scan.id}
                style={[styles.card, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open scan"
                  onPress={() => openScan(scan)}
                  style={({ pressed }) => [
                    styles.cardContent,
                    { opacity: pressed ? 0.8 : 1 }
                  ]}>
                  <View style={styles.cardHeader}>
                    <Text style={{ fontSize: 16, marginRight: 8 }}>🕐</Text>
                    <Text
                      style={{
                        color: palette.primary,
                        fontSize: 13 * fontScale,
                        fontWeight: '700',
                        fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                      }}>
                      {dateLabel}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: palette.text,
                      fontSize: 15 * fontScale,
                      lineHeight: 22 * fontScale,
                      marginTop: 8,
                      fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                    }}>
                    {preview || '(empty)'}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete scan"
                  onPress={() => void handleDelete(scan.id)}
                  style={({ pressed }) => [
                    styles.deleteButton,
                    {
                      backgroundColor: pressed ? palette.error : 'transparent',
                      borderColor: palette.error,
                    }
                  ]}>
                  <Text
                    style={{
                      color: palette.error,
                      fontSize: 14 * fontScale,
                      fontWeight: '700',
                      fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
                    }}>
                    🗑️ Delete
                  </Text>
                </Pressable>
              </View>
            );
          })}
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  refreshButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  emptyCard: {
    alignItems: 'center',
    padding: 32,
    borderRadius: 20,
    borderWidth: 1,
    gap: 12,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  scanButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  card: {
    borderWidth: 1,
    borderRadius: 20,
    overflow: 'hidden',
  },
  cardContent: {
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deleteButton: {
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
