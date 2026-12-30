import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LangSwitch } from "@/components/LangSwitch";
import { AppNavigation } from "@/components/AppNavigation";
import { SoundSettings } from "@/components/SoundSettings";
import { Text } from "@/components/ui/Text";
import { ACTS, CHAPTERS, MACHINE_FOR } from "@/lib/game/story";
import { VEHICLES } from "@/lib/game/vehicles";
import { readable } from "@/lib/layout";
import { HINT, MACHINE_NAME, OBJECTIVE } from "@/lib/i18n";
import { DISPLAY, DISPLAY_MEDIUM, MACHINE_SPRITE, SPRITE } from "@/lib/sprites";
import { useGame } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { HUD } from "@/lib/terrain";
import { useThemeColors } from "@/lib/theme";

const ROMAN = ["", "I", "II", "III", "IV"] as const;
const HERO = 300;

export default function ValleyScreen() {
  const { save, t } = useGame();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const focused = useIsFocused();
  const lang = save.lang;
  const chapter = CHAPTERS[save.chapter];

  return (
    <View className="flex-1 bg-background">
      {focused ? <StatusBar style="light" /> : null}
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        <View style={{ height: HERO + insets.top }}>
          <Image source={SPRITE.valley} contentFit="cover" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} />
          <LinearGradient
            colors={["rgba(18,21,24,0.55)", "rgba(18,21,24,0)"]}
            style={{ position: "absolute", left: 0, right: 0, top: 0, height: insets.top + 90 }}
          />
          <LinearGradient
            colors={[`${colors.background}00`, colors.background]}
            style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 90 }}
          />
          <View
            style={{ position: "absolute", left: 20, right: 20, top: insets.top + 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
          >
            <RNText style={{ fontFamily: DISPLAY, fontSize: 17, lineHeight: 22, letterSpacing: 2, color: HUD.ink, textTransform: "uppercase" }}>
              {t.name}
            </RNText>
            <LangSwitch />
          </View>
        </View>

        <AppNavigation active="home" />

        <View style={readable} className="flex-row gap-stack px-margin pt-stack">
          <Pressable accessibilityRole="button" onPress={() => router.push("/tasks")} className="flex-1 items-center justify-center rounded-card border border-border bg-card px-stack py-inset active:opacity-80" style={{ minHeight: 56 }}>
            <RNText style={{ fontFamily: DISPLAY_MEDIUM, fontSize: 16, color: colors.foreground }}>{t.tasks}</RNText>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push("/settings")} className="flex-1 items-center justify-center rounded-card border border-border bg-card px-stack py-inset active:opacity-80" style={{ minHeight: 56 }}>
            <RNText style={{ fontFamily: DISPLAY_MEDIUM, fontSize: 16, color: colors.foreground }}>{t.settings}</RNText>
          </Pressable>
        </View>

        <View style={readable} className="px-margin">
          <View style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 24, padding: 20 }}>
            <Text className="mb-inline text-[13px] font-semibold uppercase tracking-[1.5px] text-muted-foreground">{t.continueGame}</Text>
          {chapter ? (
            <>
              <RNText style={{ fontFamily: DISPLAY, fontSize: 40, lineHeight: 48, color: colors.foreground }}>{chapter.title[lang]}</RNText>
              <Text className="mt-inline text-[15px] leading-5 text-muted-foreground">
                {t.act} {ROMAN[chapter.act]}. {ACTS[chapter.act][lang]}, {t.chapterOf(save.chapter + 1)}
              </Text>
              <Text className="mt-inset text-[17px] leading-6 text-foreground">{chapter.text[lang]}</Text>

              <View className="mt-group gap-inset">
                {chapter.objectives.map((o) => {
                  const done = Math.min(save.counts[o.kind] ?? 0, o.count);
                  const machine = MACHINE_FOR[o.kind];
                  const owned = save.owned.includes(machine);
                  return (
                    <View key={o.kind} className="flex-row items-center gap-item">
                      <View className="items-center justify-center rounded-control bg-foreground dark:bg-secondary" style={{ width: 56, height: 56 }}>
                        <Image source={MACHINE_SPRITE[machine]} contentFit="contain" style={{ width: 46, height: 46 }} />
                      </View>
                      <View className="flex-1">
                        <View className="flex-row items-baseline gap-stack">
                          <RNText className="flex-1" style={{ fontFamily: DISPLAY_MEDIUM, fontSize: 17, lineHeight: 22, color: colors.foreground }}>
                            {OBJECTIVE[o.kind][lang]}
                          </RNText>
                          <RNText style={{ fontFamily: DISPLAY, fontSize: 17, lineHeight: 22, color: colors.foreground, fontVariant: ["tabular-nums"] }}>
                            {done}/{o.count}
                          </RNText>
                        </View>
                        <View className="mt-stack overflow-hidden rounded-full bg-muted" style={{ height: 8 }}>
                          <View className="rounded-full bg-primary" style={{ height: 8, width: `${(done / o.count) * 100}%` }} />
                        </View>
                        <Text className="mt-stack text-[13px] leading-[18px] text-muted-foreground">
                          {owned ? HINT[o.kind][lang] : t.needMachine(MACHINE_NAME[machine][lang])}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              <RNText style={{ fontFamily: DISPLAY, fontSize: 40, lineHeight: 48, color: colors.foreground }}>{t.free}</RNText>
              <Text className="mt-inset text-[17px] leading-6 text-foreground">{t.freeText}</Text>
            </>
          )}
          </View>
        </View>

        {/* The garage: a shelf that runs off the right edge. */}
        <View style={readable} className="mt-pause flex-row items-baseline justify-between px-margin">
          <RNText style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 28, color: colors.foreground }}>{t.garage}</RNText>
          <View className="flex-row items-baseline gap-inline">
            <RNText style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 28, color: colors.foreground, fontVariant: ["tabular-nums"] }}>{save.coins}</RNText>
            <Text className="text-[13px] text-muted-foreground">{t.coins}</Text>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-item" contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
          {VEHICLES.map((v) => {
            const owned = save.owned.includes(v.id);
            return (
              <Pressable
                key={v.id}
                accessibilityRole="button"
                accessibilityLabel={MACHINE_NAME[v.id][lang]}
                onPress={() => router.push("/garage")}
                className="active:opacity-80"
                style={{ width: 132 }}
              >
                <View className="items-center justify-center rounded-card bg-foreground dark:bg-secondary" style={{ width: 132, height: 132 }}>
                  <Image source={MACHINE_SPRITE[v.id]} contentFit="contain" style={{ width: 108, height: 108, opacity: owned ? 1 : 0.55 }} />
                </View>
                <RNText style={{ fontFamily: DISPLAY_MEDIUM, fontSize: 17, lineHeight: 22, color: colors.foreground, marginTop: 8 }}>
                  {MACHINE_NAME[v.id][lang]}
                </RNText>
                <Text className="text-[13px] leading-[18px] text-muted-foreground">{owned ? t.owned : `${v.price} ${t.coins}`}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={readable} className="mt-pause px-margin">
          <SoundSettings />
        </View>

        {/* The whole story, act by act. */}
        <View style={readable} className="mt-pause px-margin">
          <RNText style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 28, color: colors.foreground }}>{t.story}</RNText>
          {([1, 2, 3, 4] as const).map((act) => (
            <View key={act} className="mt-inset">
              <Text className="text-[13px] leading-[18px] text-muted-foreground">
                {t.act} {ROMAN[act]}. {ACTS[act][lang]}
              </Text>
              {CHAPTERS.map((c, i) => {
                if (c.act !== act) return null;
                const state = i < save.chapter ? "done" : i === save.chapter ? "now" : "later";
                return (
                  <View key={i} className="flex-row items-center gap-item" style={{ minHeight: 44 }}>
                    <RNText
                      style={{ width: 28, fontFamily: DISPLAY, fontSize: 17, lineHeight: 22, color: state === "later" ? colors.mutedForeground : colors.foreground, fontVariant: ["tabular-nums"] }}
                    >
                      {i + 1}
                    </RNText>
                    <Text className={state === "later" ? "flex-1 text-[17px] text-muted-foreground" : "flex-1 text-[17px] text-foreground"}>{c.title[lang]}</Text>
                    {state === "done" ? <SymbolView {...symbolProps("checkmark")} size={18} tintColor={colors.foreground} /> : null}
                    {state === "now" ? <View className="rounded-full bg-primary" style={{ width: 10, height: 10 }} /> : null}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>

      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
        <LinearGradient pointerEvents="none" colors={[`${colors.background}00`, colors.background]} style={{ height: 32 }} />
        <View className="bg-background px-margin" style={{ paddingBottom: insets.bottom + 16 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/play")}
            className="flex-row items-center justify-center gap-stack bg-primary active:opacity-80"
            style={[readable, { minHeight: 60, borderRadius: 18 }]}
          >
            <Image source={MACHINE_SPRITE[save.machine]} contentFit="contain" style={{ width: 36, height: 36 }} />
            <RNText style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 28, color: colors.primaryForeground }}>{t.toCab}</RNText>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
