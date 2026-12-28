import { useCallback, useRef, type RefObject } from "react";
import { PanResponder, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { makeWater, Scene3D, type Scene3DApi } from "@/components/three";
import { SPRITE } from "@/lib/sprites";
import { buildValley, VALLEY_CENTER, VALLEY_WATER_LEVEL, type ValleyView } from "@/lib/scene/valley3d";

type Props = {
  /** Advances the game by `dt` seconds and returns what to draw. Called once per frame, before drawing. */
  advance: RefObject<(dt: number) => ValleyView>;
  label: string;
  /** The scene could not start on this phone: the caller falls back to the view from above. */
  onFail: () => void;
};

/** The valley in 3D, seen from behind the machine. */
export function Valley3D({ advance, label, onFail }: Props) {
  const valley = useRef<ReturnType<typeof buildValley> | null>(null);
  const lastDrag = useRef({ x: 0, y: 0 });
  const cameraPan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) + Math.abs(gesture.dy) > 5,
    onPanResponderGrant: () => { lastDrag.current = { x: 0, y: 0 }; },
    onPanResponderMove: (_event, gesture) => {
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
    <View {...cameraPan.panHandlers} pointerEvents="box-only" style={StyleSheet.absoluteFill} />
    <Pressable accessibilityRole="button" accessibilityLabel="Reset camera" onPress={() => valley.current?.resetCamera()} style={{ position: "absolute", right: 14, bottom: 112, width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(15,20,24,0.78)" }}>
      <Text style={{ color: "#ffffff", fontSize: 24, lineHeight: 28 }}>↺</Text>
    </Pressable>
    </View>
  );
}
