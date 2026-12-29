import { Platform, Pressable, type PressableProps } from "react-native";
import { SymbolView } from "expo-symbols";

import { symbolProps } from "@/lib/symbols";
import { HUD } from "@/lib/terrain";

type Props = {
  icon: "arrow.left" | "arrow.right" | "arrow.up" | "arrow.down";
  label: string;
  /** Called with true while the finger or mouse button is down. */
  onHold: (down: boolean) => void;
  compact?: boolean;
};

type WebPressableProps = PressableProps & {
  onMouseDown?: () => void;
  onMouseUp?: () => void;
  onMouseLeave?: () => void;
};

const WebPressable = Pressable as React.ComponentType<WebPressableProps>;

/**
 * Web touch events are handled directly so two fingers can hold throttle
 * and steering controls at the same time. Native platforms keep Pressable.
 */
export function HoldButton({ icon, label, onHold, compact = false }: Props) {
  const web = Platform.OS === "web";
  const Button = web ? WebPressable : Pressable;
  return (
    <Button
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={web ? undefined : () => onHold(true)}
      onPressOut={web ? undefined : () => onHold(false)}
      onTouchStart={web ? () => onHold(true) : undefined}
      onTouchEnd={web ? () => onHold(false) : undefined}
      onTouchCancel={web ? () => onHold(false) : undefined}
      onMouseDown={web ? () => onHold(true) : undefined}
      onMouseUp={web ? () => onHold(false) : undefined}
      onMouseLeave={web ? () => onHold(false) : undefined}
      className="items-center justify-center active:opacity-60"
      style={{ width: compact ? 54 : 72, height: compact ? 54 : 72, borderRadius: compact ? 27 : 36, backgroundColor: HUD.panel, borderWidth: 1, borderColor: HUD.track }}
    >
      <SymbolView {...symbolProps(icon)} size={compact ? 24 : 30} tintColor={HUD.ink} />
    </Button>
  );
}
