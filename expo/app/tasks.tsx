import { Text } from "@/components/ui/Text";
import { useGame } from "@/lib/store";
import { CHAPTERS, ACTS } from "@/lib/game/story";
import { readable } from "@/lib/layout";
import { DISPLAY } from "@/lib/sprites";
import { useThemeColors } from "@/lib/theme";
import { ScrollView, Text as RNText, View } from "react-native";
import { useLayoutEffect } from "react";
import { useNavigation } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ROMAN = ["", "I", "II", "III", "IV"] as const;

export default function TasksScreen() {
  const { save, t } = useGame();
  const colors = useThemeColors();
  const navigation = useNavigation();
  useLayoutEffect(() => { navigation.setOptions({ title: t.tasks }); }, [navigation, t.tasks]);
  const insets = useSafeAreaInsets();
  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
      <View style={readable} className="px-margin">
        <RNText style={{ fontFamily: DISPLAY, fontSize: 34, lineHeight: 42, color: colors.foreground }}>{t.tasks}</RNText>
        <Text className="mt-inline text-muted-foreground">{t.chapterOf(Math.min(save.chapter + 1, CHAPTERS.length))}</Text>
        {([1, 2, 3, 4] as const).map((act) => (
          <View key={act} className="mt-group">
            <Text className="mb-stack text-[13px] font-semibold uppercase tracking-[1px] text-muted-foreground">{t.act} {ROMAN[act]} · {ACTS[act][save.lang]}</Text>
            <View className="overflow-hidden rounded-card border border-border bg-card">
              {CHAPTERS.map((chapter, index) => {
                if (chapter.act !== act) return null;
                const state = index < save.chapter ? "done" : index === save.chapter ? "current" : "locked";
                return (
                  <View key={index} className="flex-row items-center gap-item border-b border-border px-inset py-stack" style={{ minHeight: 60 }}>
                    <RNText style={{ width: 28, fontFamily: DISPLAY, fontSize: 18, color: state === "locked" ? colors.mutedForeground : colors.foreground }}>{index + 1}</RNText>
                    <View className="flex-1" style={{ minWidth: 0 }}>
                      <Text className={state === "locked" ? "text-muted-foreground" : "text-foreground"}>{chapter.title[save.lang]}</Text>
                      {state === "current" ? <Text className="text-[12px] text-muted-foreground">{t.continueGame}</Text> : null}
                    </View>
                    <View style={{ width: 16, alignItems: "center", flexShrink: 0 }}><Text className="text-[12px] text-muted-foreground">{state === "done" ? "✓" : state === "current" ? "●" : ""}</Text></View>
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
