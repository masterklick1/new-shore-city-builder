import { Pressable, Text, View } from "react-native";

import type { Lang } from "@/lib/i18n";
import { DISPLAY_MEDIUM } from "@/lib/sprites";
import { useGame } from "@/lib/store";
import { HUD } from "@/lib/terrain";

const LANGS: Lang[] = ["ru", "en"];

/** RU / EN, on the graphite glass that sits over the valley painting. */
export function LangSwitch() {
  const { save, setLang } = useGame();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: HUD.panel, borderRadius: 22, padding: 3 }}>
      {LANGS.map((lang) => {
        const selected = save.lang === lang;
        return (
          <Pressable
            key={lang}
            accessibilityRole="tab"
            accessibilityLabel={lang === "ru" ? "Русский" : "English"}
            accessibilityState={{ selected }}
            onPress={() => setLang(lang)}
            className="items-center justify-center active:opacity-70"
            style={{ minWidth: 48, height: 38, borderRadius: 19, marginVertical: 0, backgroundColor: selected ? HUD.yellow : "transparent" }}
            hitSlop={6}
          >
            <Text style={{ fontFamily: DISPLAY_MEDIUM, fontSize: 15, lineHeight: 20, color: selected ? HUD.onYellow : HUD.ink }}>
              {lang.toUpperCase()}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
