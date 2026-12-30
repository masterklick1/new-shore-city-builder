import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { BUILDING_OPTIONS, type BuildingType } from "@/lib/game/building-catalog";
import type { Lang } from "@/lib/i18n";
import { HUD } from "@/lib/terrain";

type Props = { visible: boolean; lang: Lang; onClose: () => void; onSelect: (type: BuildingType) => void };

export function BuildingPicker({ visible, lang, onClose, onSelect }: Props) {
  const ru = lang === "ru";
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.62)" }}>
        <View style={{ maxHeight: "78%", backgroundColor: "#17201d", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 20, paddingBottom: 28, paddingHorizontal: 18 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <Text style={{ color: HUD.ink, fontSize: 23, fontWeight: "700" }}>{ru ? "Выбери дом" : "Choose a house"}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={ru ? "Закрыть" : "Close"} onPress={onClose} style={{ padding: 10 }}>
              <Text style={{ color: HUD.ink, fontSize: 22 }}>×</Text>
            </Pressable>
          </View>
          <Text style={{ color: HUD.inkSoft, fontSize: 14, marginBottom: 14 }}>{ru ? "Выбранный тип будет построен на подготовленном участке." : "The selected type will be built on the prepared plot."}</Text>
          <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
            {BUILDING_OPTIONS.map((item, index) => (
              <Pressable key={item.id} accessibilityRole="button" onPress={() => onSelect(item.id)} style={{ minHeight: 76, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: HUD.panel, borderWidth: 1, borderColor: HUD.track }}>
                <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: index === 2 ? "#8b9aa1" : index === 1 ? "#a99d7b" : "#b7a27b", alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#17201d", fontSize: index === 2 ? 23 : 20, fontWeight: "800" }}>{index === 0 ? "⌂" : index === 1 ? "▥" : "▤"}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: HUD.yellow, fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.7 }}>{item.category[lang]}</Text>
                  <Text style={{ color: HUD.ink, fontSize: 16, fontWeight: "700", marginTop: 2 }}>{item.title[lang]}</Text>
                  <Text style={{ color: HUD.inkSoft, fontSize: 13, marginTop: 3 }}>{item.detail[lang]}</Text>
                </View>
                <Text style={{ color: HUD.yellow, fontSize: 18 }}>›</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
