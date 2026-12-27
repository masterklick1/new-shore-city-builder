import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#f4f5f6",
    foreground: "#15181b",
    card: "#ffffff",
    cardForeground: "#15181b",
    primary: "#f2b400",
    primaryForeground: "#1a1a14",
    secondary: "#e6e8ea",
    secondaryForeground: "#15181b",
    muted: "#e6e8ea",
    mutedForeground: "#596067",
    destructive: "#c62828",
    destructiveForeground: "#ffffff",
    border: "#dfe2e5",
    input: "#e6e8ea",
  },
  dark: {
    background: "#121518",
    foreground: "#f2f3f4",
    card: "#1c2024",
    cardForeground: "#f2f3f4",
    primary: "#f5b800",
    primaryForeground: "#17150c",
    secondary: "#272c31",
    secondaryForeground: "#f2f3f4",
    muted: "#272c31",
    mutedForeground: "#a0a6ad",
    destructive: "#ff5a4f",
    destructiveForeground: "#000000",
    border: "#30363c",
    input: "#272c31",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      // Bar buttons take the ink: the yellow is a fill and does not read as text on the ground.
      primary: colors.foreground,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
