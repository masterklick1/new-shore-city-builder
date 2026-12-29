import { SymbolView } from "expo-symbols";
import { Pressable, Switch, Text as RNText, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { stepVolume, VOLUME_STEP } from "@/lib/audio/plan";
import { setAudioSettings, useAudioSettings } from "@/lib/audio/settings";
import { DISPLAY, DISPLAY_MEDIUM } from "@/lib/sprites";
import { useGame } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

const STEPS = Math.round(1 / VOLUME_STEP);

/** Machine sounds on or off, and how loud; kept on the phone apart from the game save. */
export function SoundSettings() {
  const { t } = useGame();
  const colors = useThemeColors();
  const { enabled, volume } = useAudioSettings();
  const filled = Math.round(volume / VOLUME_STEP);

  return (
    <View>
      <RNText style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 28, color: colors.foreground }}>{t.sound}</RNText>

      <View className="mt-item flex-row items-center gap-item" style={{ minHeight: 56 }}>
        <View className="flex-1">
          <RNText style={{ fontFamily: DISPLAY_MEDIUM, fontSize: 17, lineHeight: 22, color: colors.foreground }}>{t.soundOn}</RNText>
          <Text className="text-[13px] leading-[18px] text-muted-foreground">{t.soundOnHint}</Text>
        </View>
        <Switch
          accessibilityLabel={t.soundOn}
          value={enabled}
          onValueChange={(next) => setAudioSettings({ enabled: next })}
          trackColor={{ true: colors.primary, false: colors.muted }}
        />
      </View>

      <View className="mt-stack flex-row items-center gap-item" style={{ minHeight: 56, opacity: enabled ? 1 : 0.45 }}>
        <RNText className="flex-1" style={{ fontFamily: DISPLAY_MEDIUM, fontSize: 17, lineHeight: 22, color: colors.foreground }}>
          {t.volume}
        </RNText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.quieter}
          disabled={!enabled || volume <= 0}
          onPress={() => setAudioSettings({ volume: stepVolume(volume, -1) })}
          className="items-center justify-center rounded-control bg-muted active:opacity-60"
          style={{ width: 44, height: 44 }}
        >
          <SymbolView {...symbolProps("minus")} size={20} tintColor={colors.foreground} />
        </Pressable>
        <View
          accessibilityRole="adjustable"
          accessibilityLabel={t.volume}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(volume * 100) }}
          className="flex-row items-end gap-inline"
          style={{ height: 28 }}
        >
          {Array.from({ length: STEPS }, (_, i) => (
            <View key={i} className={i < filled ? "rounded-full bg-primary" : "rounded-full bg-muted"} style={{ width: 8, height: 10 + i * 4 }} />
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.louder}
          disabled={!enabled || volume >= 1}
          onPress={() => setAudioSettings({ volume: stepVolume(volume, 1) })}
          className="items-center justify-center rounded-control bg-muted active:opacity-60"
          style={{ width: 44, height: 44 }}
        >
          <SymbolView {...symbolProps("plus")} size={20} tintColor={colors.foreground} />
        </Pressable>
      </View>
    </View>
  );
}
