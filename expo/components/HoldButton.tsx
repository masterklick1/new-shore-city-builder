import { SymbolView } from "expo-symbols";
import { Pressable } from "react-native";

import { symbolProps } from "@/lib/symbols";
import { HUD } from "@/lib/terrain";

type Props = {
  icon: "arrow.left" | "arrow.right" | "arrow.up" | "arrow.down";
  label: string;
  /** Called with true while the finger is down. */
  onHold: (down: boolean) => void;
};

/** A cab pedal or lever: it acts for as long as it is held. */
export function HoldButton({ icon, label, onHold }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => onHold(true)}
      onPressOut={() => onHold(false)}
      onTouchStart={() => onHold(true)}
      onTouchEnd={() => onHold(false)}
      onTouchCancel={() => onHold(false)}
      className="items-center justify-center active:opacity-60"
      style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: HUD.panel, borderWidth: 1, borderColor: HUD.track }}
    >
      <SymbolView {...symbolProps(icon)} size={30} tintColor={HUD.ink} />
    </Pressable>
  );
}
