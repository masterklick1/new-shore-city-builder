import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HoldButton } from "@/components/HoldButton";
import { useToast } from "@/components/ui/Toast";
import { Valley3D } from "@/components/Valley3D";
import { ValleyMap } from "@/components/ValleyMap";
import { actionFor, workSeconds } from "@/lib/game/engine";
import { step, targetTile, type Body } from "@/lib/game/physics";
import { ACTS, CHAPTERS, FINALE, MACHINE_FOR } from "@/lib/game/story";
import { speedBoost, vehicle } from "@/lib/game/vehicles";
import { getTile } from "@/lib/game/world";
import { impact, success, tick } from "@/lib/haptics";
import type { ValleyView } from "@/lib/scene/valley3d";
import { ACTION, HINT, MACHINE_NAME, OBJECTIVE } from "@/lib/i18n";
import { DISPLAY, DISPLAY_MEDIUM, MACHINE_SPRITE } from "@/lib/sprites";
import { useGame } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { GROUND, HUD, TILE } from "@/lib/terrain";

const ROMAN = ["", "I", "II", "III", "IV"];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function PlayScreen() {
  const { save, t, work, setMachine, setPose, restartChapter } = useGame();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const lang = save.lang;
  const landscape = width > height;

  const body = useRef<Body>({ ...save.pose, speed: 0, steer: 0 });
  const input = useRef({ throttle: 0, steer: 0 });
  const live = useRef({ grid: save.grid, machine: save.machine, level: save.upgrades[save.machine] ?? 0, halted: false, loaded: save.loaded, canWork: false });
  // The job in hand, for the tool's swing in 3D.
  const job = useRef<{ start: number; ms: number } | null>(null);
  // Try the 3D scene on every platform; fall back to the map only if the renderer fails.
  const [view3D, setView3D] = useState(true);
  const [target, setTarget] = useState(() => targetTile(body.current));
  const [speed, setSpeed] = useState(0);
  const [controlDebug, setControlDebug] = useState({ throttle: 0, steer: 0, speed: 0, x: body.current.x, y: body.current.y, heading: body.current.heading, last: "—" });
  const [working, setWorking] = useState(false);
  // The chapter just finished, shown on the board until the player goes on.
  const [finished, setFinished] = useState<number | null>(null);

  const chapter = CHAPTERS[save.chapter];
  const [timeLeft, setTimeLeft] = useState(chapter?.timeLimit ?? 0);

  live.current.grid = save.grid;
  live.current.machine = save.machine;
  live.current.level = save.upgrades[save.machine] ?? 0;
  live.current.halted = working || finished !== null;
  live.current.loaded = save.loaded;

  const x = useSharedValue(body.current.x);
  const y = useSharedValue(body.current.y);
  const heading = useSharedValue(body.current.heading);
  const progress = useSharedValue(0);

  // The cab sits a little above the middle, clear of the controls.
  const cx = width / 2;
  const cy = height * 0.42;

  const shown = useRef({ x: -1, y: -1, hudAt: 0 });
  // One step of the game; the 3D scene calls it from its frame loop, the view from above from its own.
  const advance = useRef((dt: number): ValleyView => {
    const state = live.current;
    if (dt > 0) {
      const controls = state.halted ? { throttle: 0, steer: 0 } : input.current;
      const laden = state.loaded && state.machine === "dump";
      const result = step(body.current, controls, vehicle(state.machine), speedBoost(state.level), state.grid, dt, laden);
      if (state.halted) {
        result.body.speed = 0;
        result.body.slip = 0;
      }
      if (result.bumped) impact();
      body.current = result.body;
      const ahead = targetTile(result.body);
      if (ahead.x !== shown.current.x || ahead.y !== shown.current.y) {
        shown.current.x = ahead.x;
        shown.current.y = ahead.y;
        setTarget(ahead);
      }
      const now = Date.now();
      if (now - shown.current.hudAt > 250) {
        shown.current.hudAt = now;
        setSpeed(Math.round(Math.abs(result.body.speed) * 9));
        setControlDebug((previous) => ({ ...previous, throttle: input.current.throttle, steer: input.current.steer, speed: Number(result.body.speed.toFixed(3)), x: Number(result.body.x.toFixed(2)), y: Number(result.body.y.toFixed(2)), heading: Number(result.body.heading.toFixed(2)) }));
      }
    }
    const work = job.current ? Math.min(1, (Date.now() - job.current.start) / job.current.ms) : 0;
    return { body: body.current, grid: state.grid, machine: state.machine, loaded: state.loaded, canWork: state.canWork && !state.halted, work };
  });

  useEffect(() => {
    if (view3D) return;
    let frame = 0;
    let last = Date.now();
    const loop = () => {
      const now = Date.now();
      const { body: b } = advance.current(Math.min(0.05, (now - last) / 1000));
      last = now;
      x.value = b.x;
      y.value = b.y;
      heading.value = b.heading;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
    // The loop reads everything through refs.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [view3D]);

  // Desktop fallback: keyboard controls mirror the on-screen pedals.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const pressed = new Set<string>();
    const sync = () => {
      input.current.throttle = pressed.has("ArrowUp") || pressed.has("w") || pressed.has("W") ? 1
        : pressed.has("ArrowDown") || pressed.has("s") || pressed.has("S") ? -1 : 0;
      input.current.steer = pressed.has("ArrowLeft") || pressed.has("a") || pressed.has("A") ? -1
        : pressed.has("ArrowRight") || pressed.has("d") || pressed.has("D") ? 1 : 0;
    };
    const down = (event: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((event.target as HTMLElement | null)?.tagName ?? "")) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "W", "a", "A", "s", "S", "d", "D"].includes(event.key)) {
        event.preventDefault();
        pressed.add(event.key);
        sync();
      }
    };
    const up = (event: KeyboardEvent) => {
      pressed.delete(event.key);
      sync();
    };
    const clear = () => { pressed.clear(); sync(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      clear();
    };
  }, []);

  useEffect(
    () => () => {
      const { x: px, y: py, heading: ph } = body.current;
      setPose({ x: px, y: py, heading: ph });
    },
    // Saved once, on the way out of the cab.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    setTimeLeft(CHAPTERS[save.chapter]?.timeLimit ?? 0);
  }, [save.chapter]);

  const timed = Boolean(chapter?.timeLimit);
  const paused = finished !== null;
  useEffect(() => {
    if (!timed || paused) return;
    const id = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [timed, paused, save.chapter]);

  useEffect(() => {
    if (!timed || timeLeft > 0 || paused) return;
    restartChapter();
    setTimeLeft(CHAPTERS[save.chapter]?.timeLimit ?? 0);
    toast.show({ message: t.timeUp });
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  const mapStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: cx - x.value * TILE }, { translateY: cy - y.value * TILE }],
  }));
  const machineStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${heading.value}rad` }] }));
  const progressStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const action = actionFor(save.machine, getTile(save.grid, target.x, target.y), save.loaded);
  live.current.canWork = action !== null;
  const objective = chapter?.objectives.find((o) => (save.counts[o.kind] ?? 0) < o.count);
  const wanted = objective ? MACHINE_FOR[objective.kind] : null;

  const holdControl = (axis: "throttle" | "steer", value: number, down: boolean) => {
    input.current[axis] = down ? value : input.current[axis] === value ? 0 : input.current[axis];
    setControlDebug((previous) => ({ ...previous, [axis]: input.current[axis], last: `${axis} ${down ? "DOWN" : "UP"}` }));
  };

  const startWork = () => {
    if (!action || working) return;
    const at = target;
    const ms = workSeconds(live.current.level) * 1000;
    setWorking(true);
    job.current = { start: Date.now(), ms };
    tick();
    progress.value = 0;
    progress.value = withTiming(1, { duration: ms, easing: Easing.linear });
    setTimeout(() => {
      const before = save.chapter;
      const result = work(at.x, at.y);
      cancelAnimation(progress);
      progress.value = 0;
      job.current = null;
      setWorking(false);
      if (!result) return;
      if (result.completed) {
        success();
        setFinished(before);
      } else {
        impact();
      }
    }, ms);
  };

  let workLabel: string = t.noJob;
  if (action) workLabel = ACTION[action.kind][lang];
  else if (wanted && wanted !== save.machine) {
    const name = MACHINE_NAME[wanted][lang];
    workLabel = save.owned.includes(wanted) ? t.switchTo(name) : t.needMachine(name);
  }

  const done = finished !== null ? CHAPTERS[finished] : null;
  const upcoming = finished !== null ? CHAPTERS[finished + 1] : null;

  return (
    <View style={{ flex: 1, backgroundColor: GROUND.m, overflow: "hidden" }}>
      <StatusBar style="light" />

      {view3D ? (
        <Valley3D advance={advance} label={t.name} onFail={() => setView3D(false)} />
      ) : (
        <>
          <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, mapStyle]}>
            <ValleyMap grid={save.grid} />
            {action ? (
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  left: target.x * TILE,
                  top: target.y * TILE,
                  width: TILE,
                  height: TILE,
                  borderWidth: 3,
                  borderColor: HUD.yellow,
                  borderRadius: 8,
                }}
              />
            ) : null}
          </Animated.View>

          <View pointerEvents="none" style={{ position: "absolute", left: cx - 40, top: cy - 40, width: 80, height: 80 }}>
            <View style={{ position: "absolute", left: 14, top: 18, width: 56, height: 56, borderRadius: 28, backgroundColor: HUD.shadow }} />
            <Animated.View style={[{ width: 80, height: 80 }, machineStyle]}>
              <Image source={MACHINE_SPRITE[save.machine]} contentFit="contain" style={{ width: 80, height: 80 }} />
            </Animated.View>
          </View>
        </>
      )}

      {/* Top: the way back, the job in hand, the coins. */}
      <View style={{ position: "absolute", left: 12, right: 12, top: insets.top + 8, flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.back}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          className="items-center justify-center active:opacity-60"
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: HUD.panel }}
        >
          <SymbolView {...symbolProps("chevron.left")} size={22} tintColor={HUD.ink} />
        </Pressable>

        <View style={{ flex: 1, backgroundColor: HUD.panel, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 }}>
          {objective ? (
            <>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                <Text style={{ flex: 1, color: HUD.ink, fontFamily: DISPLAY_MEDIUM, fontSize: 17, lineHeight: 22 }}>
                  {OBJECTIVE[objective.kind][lang]}
                </Text>
                <Text style={{ color: HUD.yellow, fontFamily: DISPLAY, fontSize: 17, lineHeight: 22, fontVariant: ["tabular-nums"] }}>
                  {save.counts[objective.kind] ?? 0}/{objective.count}
                </Text>
              </View>
              <Text style={{ color: HUD.inkSoft, fontSize: 13, lineHeight: 17, marginTop: 2 }}>{HINT[objective.kind][lang]}</Text>
            </>
          ) : (
            <Text style={{ color: HUD.ink, fontFamily: DISPLAY_MEDIUM, fontSize: 17, lineHeight: 22 }}>{t.free}</Text>
          )}
        </View>

        <View style={{ minWidth: 64, height: 48, borderRadius: 16, backgroundColor: HUD.panel, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 }}>
          <Text style={{ color: HUD.yellow, fontFamily: DISPLAY, fontSize: 17, lineHeight: 20, fontVariant: ["tabular-nums"] }}>
            {timed ? clock(timeLeft) : save.coins}
          </Text>
          <Text style={{ color: HUD.inkSoft, fontSize: 11, lineHeight: 13 }}>{timed ? `${save.coins}` : t.coins}</Text>
        </View>
      </View>

      {/* Bottom: the machines you own, the tool, the pedals. */}
      <View style={{ position: "absolute", left: 12, right: 12, bottom: insets.bottom + 12, gap: landscape ? 8 : 12, flexDirection: landscape ? "row" : "column", alignItems: landscape ? "flex-end" : "stretch" }}>
        <View style={{ flex: landscape ? 1 : undefined, maxWidth: landscape ? 190 : undefined, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 8 }}>
            {save.owned.map((id) => {
              const selected = id === save.machine;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={MACHINE_NAME[id][lang]}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    if (working || selected) return;
                    tick();
                    setMachine(id);
                  }}
                  className="items-center justify-center active:opacity-70"
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 14,
                    backgroundColor: selected ? HUD.yellow : HUD.panel,
                    borderWidth: 1,
                    borderColor: selected ? HUD.yellow : HUD.track,
                  }}
                >
                  <Image source={MACHINE_SPRITE[id]} contentFit="contain" style={{ width: 40, height: 40 }} />
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={{ backgroundColor: HUD.panel, borderRadius: 14, height: 52, paddingHorizontal: 12, justifyContent: "center", alignItems: "flex-end" }}>
            <Text style={{ color: HUD.ink, fontFamily: DISPLAY, fontSize: 20, lineHeight: 24, fontVariant: ["tabular-nums"] }}>{speed}</Text>
            <Text style={{ color: HUD.inkSoft, fontSize: 11, lineHeight: 13 }}>{t.speed}</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !action || working }}
          onPress={startWork}
          className="active:opacity-80"
          style={{
            minHeight: landscape ? 44 : 56,
            width: landscape ? 148 : undefined,
            flexShrink: 0,
            borderRadius: 16,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 16,
            backgroundColor: action ? HUD.yellow : HUD.panel,
          }}
        >
          <Animated.View style={[{ position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: HUD.shadow }, progressStyle]} />
          <Text
            style={{ color: action ? HUD.onYellow : HUD.inkSoft, fontFamily: DISPLAY, fontSize: landscape ? 13 : action ? 20 : 15, lineHeight: landscape ? 17 : 26, textAlign: "center" }}
          >
            {workLabel}
          </Text>
        </Pressable>

        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: landscape ? 6 : 12 }}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <HoldButton icon="arrow.left" label={t.left} compact={landscape} onHold={(down) => holdControl("steer", -1, down)} />
            <HoldButton icon="arrow.right" label={t.right} compact={landscape} onHold={(down) => holdControl("steer", 1, down)} />
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <HoldButton icon="arrow.down" label={t.brake} compact={landscape} onHold={(down) => holdControl("throttle", -1, down)} />
            <HoldButton icon="arrow.up" label={t.gas} compact={landscape} onHold={(down) => holdControl("throttle", 1, down)} />
          </View>
        </View>
      </View>

      <View pointerEvents="none" style={{ position: "absolute", right: 12, top: insets.top + 66, backgroundColor: "rgba(10,14,18,0.88)", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, zIndex: 20 }}>
        <Text style={{ color: "#ffffff", fontSize: 10, lineHeight: 14, fontVariant: ["tabular-nums"] }}>DEBUG {controlDebug.last}</Text>
        <Text style={{ color: "#ffffff", fontSize: 10, lineHeight: 14, fontVariant: ["tabular-nums"] }}>газ {controlDebug.throttle} · руль {controlDebug.steer}</Text>
        <Text style={{ color: "#ffffff", fontSize: 10, lineHeight: 14, fontVariant: ["tabular-nums"] }}>скорость {controlDebug.speed}</Text>
        <Text style={{ color: "#ffffff", fontSize: 10, lineHeight: 14, fontVariant: ["tabular-nums"] }}>X {controlDebug.x} · Y {controlDebug.y}</Text>
        <Text style={{ color: "#ffffff", fontSize: 10, lineHeight: 14, fontVariant: ["tabular-nums"] }}>курс {controlDebug.heading}</Text>
      </View>

      {done ? (
        <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "#121518" }}>
          <ScrollView
            contentContainerStyle={{ paddingTop: insets.top + 48, paddingBottom: insets.bottom + 120, paddingHorizontal: 20, maxWidth: 640, width: "100%", alignSelf: "center" }}
          >
            <Text style={{ color: HUD.inkSoft, fontSize: 15, lineHeight: 20 }}>{t.chapterDone}</Text>
            <Text style={{ color: HUD.ink, fontFamily: DISPLAY, fontSize: 34, lineHeight: 42, marginTop: 4 }}>{done.title[lang]}</Text>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 12 }}>
              <Text style={{ color: HUD.yellow, fontFamily: DISPLAY, fontSize: 56, lineHeight: 66, fontVariant: ["tabular-nums"] }}>+{done.reward}</Text>
              <Text style={{ color: HUD.inkSoft, fontSize: 17, lineHeight: 22 }}>{t.coins}</Text>
            </View>
            <View style={{ marginTop: 32 }}>
              <Text style={{ color: HUD.inkSoft, fontSize: 15, lineHeight: 20 }}>
                {upcoming ? `${t.nextChapter} · ${t.act} ${ROMAN[upcoming.act]}. ${ACTS[upcoming.act][lang]}` : t.free}
              </Text>
              {upcoming ? (
                <Text style={{ color: HUD.ink, fontFamily: DISPLAY, fontSize: 22, lineHeight: 28, marginTop: 4 }}>{upcoming.title[lang]}</Text>
              ) : null}
              <Text style={{ color: HUD.ink, fontSize: 17, lineHeight: 25, marginTop: 12 }}>{upcoming ? upcoming.text[lang] : FINALE[lang]}</Text>
            </View>
          </ScrollView>
          <View style={{ position: "absolute", left: 20, right: 20, bottom: insets.bottom + 16 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setFinished(null)}
              className="items-center justify-center active:opacity-80"
              style={{ minHeight: 56, borderRadius: 16, backgroundColor: HUD.yellow, maxWidth: 600, width: "100%", alignSelf: "center" }}
            >
              <Text style={{ color: HUD.onYellow, fontFamily: DISPLAY, fontSize: 20, lineHeight: 26 }}>{t.next}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}
