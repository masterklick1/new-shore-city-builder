import { useRouter } from "expo-router";
import { Pressable, Text as RNText, View } from "react-native";

import { readable } from "@/lib/layout";
import { useGame } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

type Destination = "home" | "garage" | "play";

export function AppNavigation({ active }: { active: "home" | "garage" }) {
  const { t } = useGame();
  const colors = useThemeColors();
  const router = useRouter();

  const items: { id: Destination; label: string; route: "/" | "/garage" | "/play" }[] = [
    { id: "home", label: t.home, route: "/" },
    { id: "garage", label: t.garage, route: "/garage" },
    { id: "play", label: t.toCab, route: "/play" },
  ];

  return (
    <View style={[readable, { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 }]}>
      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: "row",
          alignItems: "stretch",
          gap: 8,
          padding: 4,
          borderRadius: 16,
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        {items.map((item) => {
          const selected = item.id === active;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={item.label}
              onPress={() => {
                if (!selected) router.push(item.route);
              }}
              style={{
                flex: 1,
                minHeight: 44,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 6,
                borderRadius: 12,
                backgroundColor: selected ? colors.primary : "transparent",
              }}
            >
              <RNText
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  fontFamily: "Oswald_500Medium",
                  fontSize: 15,
                  lineHeight: 20,
                  color: selected ? colors.primaryForeground : colors.foreground,
                }}
              >
                {item.label}
              </RNText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
