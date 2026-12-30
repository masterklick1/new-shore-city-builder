import { ScrollView, View, Text as RNText } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppNavigation } from "@/components/AppNavigation";
import { LangSwitch } from "@/components/LangSwitch";
import { SoundSettings } from "@/components/SoundSettings";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { DISPLAY } from "@/lib/sprites";
import { useGame } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

export default function SettingsScreen() {
  const { t } = useGame();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
      <AppNavigation active="home" />
      <View style={readable} className="px-margin">
        <RNText style={{ fontFamily: DISPLAY, fontSize: 34, lineHeight: 42, color: colors.foreground }}>{t.settings}</RNText>
        <View className="mt-inset rounded-card border border-border bg-card p-inset">
          <Text className="mb-stack text-[13px] font-semibold uppercase tracking-[1px] text-muted-foreground">{t.language}</Text>
          <LangSwitch />
        </View>
        <View className="mt-inset rounded-card border border-border bg-card p-inset">
          <SoundSettings />
        </View>
      </View>
    </ScrollView>
  );
}
