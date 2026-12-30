import { ScrollView, View, Text as RNText } from "react-native";
import { useLayoutEffect } from "react";
import { useNavigation } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LangSwitch } from "@/components/LangSwitch";
import { SoundSettings } from "@/components/SoundSettings";
import { readable } from "@/lib/layout";
import { DISPLAY } from "@/lib/sprites";
import { useGame } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

export default function SettingsScreen() {
  const { t } = useGame();
  const colors = useThemeColors();
  const navigation = useNavigation();
  useLayoutEffect(() => { navigation.setOptions({ title: t.settings }); }, [navigation, t.settings]);
  const insets = useSafeAreaInsets();
  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
      <View style={readable} className="px-margin">
        <RNText style={{ fontFamily: DISPLAY, fontSize: 34, lineHeight: 42, color: colors.foreground }}>{t.settings}</RNText>
        <View className="mt-inset items-start rounded-card border border-border bg-card p-inset">
          <LangSwitch />
        </View>
        <View className="mt-inset rounded-card border border-border bg-card p-inset">
          <SoundSettings />
        </View>
      </View>
    </ScrollView>
  );
}
