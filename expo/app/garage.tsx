import { Image } from "expo-image";
import { useNavigation } from "expo-router";
import { useLayoutEffect } from "react";
import { FlatList, Platform, Pressable, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { AppNavigation } from "@/components/AppNavigation";
import { useToast } from "@/components/ui/Toast";
import { MAX_UPGRADE, speedBoost, upgradePrice, VEHICLES, type Vehicle } from "@/lib/game/vehicles";
import { success } from "@/lib/haptics";
import { MACHINE_JOB, MACHINE_NAME } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { DISPLAY, DISPLAY_MEDIUM, MACHINE_SPRITE } from "@/lib/sprites";
import { useGame } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

export default function GarageScreen() {
  const { save, t, buy, upgrade } = useGame();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const toast = useToast();
  const lang = save.lang;

  useLayoutEffect(() => {
    navigation.setOptions({
      title: t.garage,
      headerBackTitle: t.back,
      headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
    });
  }, [navigation, t, colors.background]);

  const renderItem = ({ item: v }: { item: Vehicle }) => {
    const owned = save.owned.includes(v.id);
    const level = save.upgrades[v.id] ?? 0;
    const price = owned ? upgradePrice(level) : v.price;
    const maxed = owned && level >= MAX_UPGRADE;
    const affordable = save.coins >= price;
    const name = MACHINE_NAME[v.id][lang];
    const act = () => {
      if (owned ? upgrade(v.id) : buy(v.id)) {
        success();
        toast.show({ message: owned ? t.upgraded : t.bought(name) });
      }
    };
    return (
      <View className="flex-row gap-inset py-inset">
        <View className="items-center justify-center rounded-card bg-foreground dark:bg-secondary" style={{ width: 104, height: 104 }}>
          <Image source={MACHINE_SPRITE[v.id]} contentFit="contain" style={{ width: 88, height: 88, opacity: owned ? 1 : 0.6 }} />
        </View>
        <View className="flex-1">
          <RNText style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 28, color: colors.foreground }}>{name}</RNText>
          <Text className="text-[15px] leading-5 text-muted-foreground">{MACHINE_JOB[v.id][lang]}</Text>
          <Text className="mt-inline text-[13px] leading-[18px] text-muted-foreground">
            {Math.round(v.maxSpeed * speedBoost(level) * 9)} {t.speed}
            {owned ? `, ${t.engine(level).toLowerCase()}` : ""}
          </Text>
          {maxed ? (
            <Text className="mt-stack text-[15px] leading-5 text-foreground">{t.engineMax}</Text>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !affordable }}
              disabled={!affordable}
              onPress={act}
              className={
                affordable
                  ? "mt-stack flex-row items-baseline justify-center gap-stack self-start rounded-control bg-primary px-inset active:opacity-80"
                  : "mt-stack flex-row items-baseline justify-center gap-stack self-start rounded-control bg-muted px-inset"
              }
              style={{ minHeight: 44, paddingVertical: 9 }}
            >
              <RNText style={{ fontFamily: DISPLAY_MEDIUM, fontSize: 17, lineHeight: 24, color: affordable ? colors.primaryForeground : colors.mutedForeground }}>
                {affordable ? `${owned ? t.upgrade : t.buy}  ${price}` : t.short(price - save.coins)}
              </RNText>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={VEHICLES}
      keyExtractor={(v) => v.id}
      renderItem={renderItem}
      contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }}
      ListHeaderComponent={
        <View>
          <AppNavigation active="garage" />
          <View className="flex-row items-baseline gap-stack pb-stack pt-inset">
          <RNText style={{ fontFamily: DISPLAY, fontSize: 56, lineHeight: 66, color: colors.foreground, fontVariant: ["tabular-nums"] }}>{save.coins}</RNText>
          <Text className="text-[17px] text-muted-foreground">{t.coins}</Text>
          </View>
        </View>
      }
    />
  );
}
