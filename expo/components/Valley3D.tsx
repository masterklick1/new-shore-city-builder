import { useCallback, useRef, useState, type RefObject } from "react";
import { PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { makeWater, Scene3D, type Scene3DApi } from "@/components/three";
import { STRINGS, type Lang } from "@/lib/i18n";
import { SPRITE } from "@/lib/sprites";
import { buildValley, VALLEY_CENTER, VALLEY_WATER_LEVEL, type ValleyView } from "@/lib/scene/valley3d";

type Props = {
  /** Advances the game by `dt` seconds and returns what to draw. Called once per frame, before drawing. */
  advance: RefObject<(dt: number) => ValleyView>;
  label: string;
  lang: Lang;
  onReturnToBase: () => void;
  /** The scene could not start on this phone: the caller falls back to the view from above. */
  onFail: () => void;
};

/** The valley in 3D, seen from behind the machine. */
export function Valley3D({ advance, label, lang, onReturnToBase, onFail }: Props) {
  const t = STRINGS[lang];
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // On narrow portrait phones, keep camera controls below the wrapped objective HUD.
  const compactPortrait = width < 430 && height >= width;
  const controlsTop = compactPortrait
    ? Math.max(124, insets.top + 112)
    : Math.max(68, insets.top + 12);
  const controlsLeft = 14 + insets.left;
  const controlsRight = 14 + insets.right;
  const valley = useRef<ReturnType<typeof buildValley> | null>(null);
  const lastDrag = useRef({ x: 0, y: 0 });
  const pinchDistance = useRef(0);
  const [cabin, setCabin] = useState(false);
  const cameraPan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (event, gesture) => (event.nativeEvent.touches?.length ?? 0) >= 2 || Math.abs(gesture.dx) + Math.abs(gesture.dy) > 5,
    onPanResponderGrant: (event) => {
      lastDrag.current = { x: 0, y: 0 };
      const touches = event.nativeEvent.touches ?? [];
      pinchDistance.current = touches.length >= 2
        ? Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY)
        : 0;
    },
    onPanResponderMove: (event, gesture) => {
      const touches = event.nativeEvent.touches ?? [];
      if (touches.length >= 2) {
        const distance = Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
        if (pinchDistance.current > 0) valley.current?.zoom(distance - pinchDistance.current);
        pinchDistance.current = distance;
        return;
      }
      pinchDistance.current = 0;
      valley.current?.orbit(gesture.dx - lastDrag.current.x, gesture.dy - lastDrag.current.y);
      lastDrag.current = { x: gesture.dx, y: gesture.dy };
    },
  })).current;

  const setup = useCallback(({ scene, camera, markReady }: Scene3DApi) => {
    const water = Platform.OS === "web" ? undefined : makeWater(scene, {
      level: VALLEY_WATER_LEVEL,
      size: 400,
      shallow: "#5aa7b8",
      deep: "#2f6f8c",
      ripple: 0.9,
      shore: { center: [VALLEY_CENTER.x, VALLEY_CENTER.y], from: 4, to: 14 },
    });
    const built = buildValley(scene, camera, water);
    built.update(advance.current(0), 0, 0);
    valley.current = built;
    markReady();
    return () => {
      valley.current = null;
      built.dispose();
    };
    // `advance` is a ref: the scene is built once.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const frame = useCallback((_api: Scene3DApi, dt: number, elapsed: number) => {
    valley.current?.update(advance.current(dt), dt, elapsed);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={StyleSheet.absoluteFill}>
    <Scene3D
      label={label}
      poster={SPRITE.valley}
      look={{ zenith: "#6f9fd0", horizon: "#e6dcc8", ground: "#7fa05a", sun: "#ffe6c4", sunElevation: 34, sunAzimuth: 40, haze: 0.3 }}
      camera={{ fov: 50, near: 0.1, far: 220, position: [VALLEY_CENTER.x + 3, 2.2, VALLEY_CENTER.y + 1], target: [VALLEY_CENTER.x, 0.3, VALLEY_CENTER.y + 1] }}
      shadows="none"
      setup={setup}
      frame={frame}
      onFail={onFail}
      style={StyleSheet.absoluteFill}
    />
    <View {...cameraPan.panHandlers} pointerEvents="box-only" style={{ position: "absolute", left: 0, right: 0, top: "18%", bottom: "28%" }} />
    <Pressable accessibilityRole="button" accessibilityLabel={t.returnToBase} onPress={onReturnToBase} style={{ position: "absolute", left: controlsLeft, top: controlsTop, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(15,20,24,0.88)" }}>
      <Text style={{ color: "#ffffff", fontSize: 19, fontWeight: "700" }}>⌂</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={cabin ? t.cameraExterior : t.cameraCab} onPress={() => { const next = !cabin; setCabin(next); valley.current?.setCabin(next); }} style={{ position: "absolute", right: controlsRight, top: controlsTop, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(15,20,24,0.88)" }}>
      <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "700" }}>{cabin ? "EXT" : "CAB"}</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t.zoomIn} onPress={() => valley.current?.zoom(36)} style={{ position: "absolute", right: controlsRight, top: controlsTop + 52, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(15,20,24,0.88)" }}>
      <Text style={{ color: "#ffffff", fontSize: 23, fontWeight: "700" }}>+</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t.zoomOut} onPress={() => valley.current?.zoom(-36)} style={{ position: "absolute", right: controlsRight, top: controlsTop + 104, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(15,20,24,0.88)" }}>
      <Text style={{ color: "#ffffff", fontSize: 23, fontWeight: "700" }}>−</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t.resetCamera} onPress={() => valley.current?.resetCamera()} style={{ position: "absolute", right: controlsRight, top: controlsTop + 156, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(15,20,24,0.78)" }}>
      <Text style={{ color: "#ffffff", fontSize: 24, lineHeight: 28 }}>↺</Text>
    </Pressable>
    </View>
  );
}
