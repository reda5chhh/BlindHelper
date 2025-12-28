import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColorScheme } from '@/components/useColorScheme';
import { getFontSizeScale, useAccessibility } from '@/src/contexts/AccessibilityContext';
import { getPalette } from '@/src/ui/theme';

export default function ScannerSelectionScreen() {
    const { settings } = useAccessibility();
    const colorScheme = useColorScheme() ?? 'light';
    const palette = getPalette({ colorScheme, highContrast: settings.highContrast });
    const fontScale = getFontSizeScale(settings.fontSize);

    return (
        <View style={[styles.container, { backgroundColor: palette.background }]}>
            <LinearGradient colors={['#6366F1', '#8B5CF6']} style={styles.gradient}>
                <SafeAreaView style={styles.safe}>
                    <View style={styles.content}>
                        <Text style={[styles.title, { fontSize: 32 * fontScale }]}>
                            BlindHelper
                        </Text>
                        <Text style={[styles.subtitle, { fontSize: 16 * fontScale }]}>
                            Choose your scanning mode
                        </Text>

                        <View style={styles.cardsContainer}>
                            {/* Text Scanning Card */}
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Text Scanning"
                                accessibilityHint="Scan and read text from images. Crop, rotate, and edit before scanning"
                                onPress={() => router.push('/text-scanner')}
                                style={({ pressed }) => [
                                    styles.card,
                                    {
                                        backgroundColor: '#10b981',
                                        transform: [{ scale: pressed ? 0.97 : 1 }],
                                    }
                                ]}
                            >
                                <View style={styles.iconContainer}>
                                    <Text style={styles.icon}>📖</Text>
                                </View>
                                <Text style={styles.cardTitle}>Text Scanning</Text>
                                <Text style={styles.cardDescription}>
                                    Scan and read text from images{'\n'}
                                    Crop, rotate, and edit before scanning
                                </Text>
                            </Pressable>

                            {/* Items Scanning Card */}
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Items Scanning"
                                accessibilityHint="Identify objects in images. Instant recognition and description"
                                onPress={() => router.push('/items-scanner')}
                                style={({ pressed }) => [
                                    styles.card,
                                    {
                                        backgroundColor: '#6366F1',
                                        transform: [{ scale: pressed ? 0.97 : 1 }],
                                    }
                                ]}
                            >
                                <View style={styles.iconContainer}>
                                    <Text style={styles.icon}>🔍</Text>
                                </View>
                                <Text style={styles.cardTitle}>Items Scanning</Text>
                                <Text style={styles.cardDescription}>
                                    Identify objects in images{'\n'}
                                    Instant recognition and description
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </SafeAreaView>
            </LinearGradient>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    gradient: {
        flex: 1,
    },
    safe: {
        flex: 1,
    },
    content: {
        flex: 1,
        paddingHorizontal: 24,
        paddingTop: 40,
        paddingBottom: 20,
    },
    title: {
        color: '#FFF',
        fontWeight: '800',
        textAlign: 'center',
        marginBottom: 8,
    },
    subtitle: {
        color: '#E0E7FF',
        textAlign: 'center',
        marginBottom: 40,
    },
    cardsContainer: {
        flex: 1,
        gap: 20,
    },
    card: {
        flex: 1,
        borderRadius: 24,
        padding: 28,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
        elevation: 12,
    },
    iconContainer: {
        marginBottom: 16,
    },
    icon: {
        fontSize: 64,
    },
    cardTitle: {
        color: '#FFF',
        fontSize: 24,
        fontWeight: '800',
        marginBottom: 12,
        textAlign: 'center',
    },
    cardDescription: {
        color: '#E0E7FF',
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
    },
});
