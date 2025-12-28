import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { getPalette } from '@/src/ui/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useAccessibility, getFontSizeScale } from '@/src/contexts/AccessibilityContext';

export function A11yButton(props: {
  title: string;
  onPress: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'outline';
  style?: StyleProp<ViewStyle>;
  icon?: string;
}) {
  const colorScheme = useColorScheme() ?? 'light';
  const { settings } = useAccessibility();
  const palette = getPalette({ colorScheme, highContrast: settings.highContrast });
  const fontScale = getFontSizeScale(settings.fontSize);
  const variant = props.variant || 'primary';

  const getGradientColors = (): [string, string, string] => {
    if (variant === 'outline') return ['transparent', 'transparent', 'transparent'];
    if (variant === 'secondary') return [palette.secondary, palette.secondary, palette.secondary];
    return [palette.primary, palette.primaryDark, palette.primary];
  };

  const getTextColor = () => {
    if (variant === 'outline') return palette.primary;
    return '#FFFFFF';
  };

  const getBorderStyle = () => {
    if (variant === 'outline') {
      return { borderWidth: 2, borderColor: palette.primary };
    }
    return {};
  };

  return (
    <Pressable
      accessible={true}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? props.title}
      accessibilityHint={props.accessibilityHint ?? 'Double tap to activate'}
      accessibilityState={{ disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.base,
        {
          opacity: props.disabled ? 0.55 : 1,
          transform: [{ scale: pressed && !props.disabled ? 0.96 : 1 }],
        },
        getBorderStyle(),
        props.style,
      ]}>
      {({ pressed }) => (
        <LinearGradient
          colors={getGradientColors()}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.gradient,
            {
              shadowColor: variant === 'primary' ? palette.primary : palette.secondary,
              shadowOffset: { width: 0, height: pressed ? 4 : 8 },
              shadowOpacity: props.disabled ? 0 : pressed ? 0.2 : 0.35,
              shadowRadius: pressed ? 8 : 16,
              elevation: props.disabled ? 0 : pressed ? 4 : 10,
            },
            getBorderStyle(),
          ]}>
          {/* Glow overlay for primary buttons */}
          {variant === 'primary' && !props.disabled && (
            <View style={[styles.glowOverlay, { backgroundColor: palette.glow }]} />
          )}
          <Text
            style={[
              styles.title,
              {
                color: getTextColor(),
                fontSize: 18 * fontScale,
                fontFamily: settings.dyslexiaFont ? 'Lexend_400Regular' : undefined,
              },
            ]}
            importantForAccessibility="no">
            {props.icon ? `${props.icon}  ` : ''}{props.title}
          </Text>
        </LinearGradient>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  gradient: {
    minHeight: 60,
    minWidth: 60,
    borderRadius: 18,
    paddingHorizontal: 24,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    opacity: 0.3,
  },
  title: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
