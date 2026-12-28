/// <reference lib="dom" />
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { StyleSheet, View } from "react-native";
import * as THREE from "three";

import { Poster } from "./Poster";
import type { Scene3DApi, Scene3DProps } from "./types";

export type { Look, Scene3DApi, Scene3DProps, Scene3DStats, Vec3 } from "./types";

/** Browser WebGL renderer; native builds continue using their separate WebGPU implementation. */
export function Scene3D(props: Scene3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef(props);
  live.current = props;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer | null = null;
    let cleanup: void | (() => void);
    let frameId = 0;
    let disposed = false;
    let last = 0;
    let elapsed = 0;

    const fail = (error: unknown) => {
      if (disposed) return;
      console.error("[Scene3D web]", error);
      live.current.onFail?.(error);
      setFailed(true);
    };

    try {
      const scene = new THREE.Scene();
      const cameraProps = live.current.camera;
      const camera = new THREE.PerspectiveCamera(
        cameraProps?.fov ?? 40,
        1,
        cameraProps?.near ?? 0.1,
        cameraProps?.far ?? 220,
      );
      camera.position.set(...(cameraProps?.position ?? [0, 2, 6]));
      camera.lookAt(...(cameraProps?.target ?? [0, 0, 0]));
      if (live.current.background !== "transparent") {
        scene.background = new THREE.Color(live.current.background ?? live.current.look?.horizon ?? "#000000");
      }
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: live.current.background === "transparent" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      element.appendChild(renderer.domElement);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";

      const resize = () => {
        if (!renderer || disposed) return;
        const width = Math.max(1, element.clientWidth);
        const height = Math.max(1, element.clientHeight);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
      };
      const observer = new ResizeObserver(resize);
      observer.observe(element);
      resize();

      const api = {
        scene,
        camera,
        renderer: renderer as unknown as Scene3DApi["renderer"],
        keyLight: new THREE.DirectionalLight(0xffffff, 2),
        fill: new THREE.HemisphereLight(0xffffff, 0x404040, 0.8),
        setLook: () => undefined,
        size: { width: element.clientWidth, height: element.clientHeight },
        shadow: () => undefined,
        markReady: () => undefined,
      } satisfies Scene3DApi;
      api.keyLight.position.set(-3, 6, 4);
      scene.add(api.keyLight, api.fill);

      Promise.resolve(live.current.setup(api)).then((dispose) => {
        if (disposed) {
          if (typeof dispose === "function") dispose();
          return;
        }
        cleanup = dispose;
        const tick = (now: number) => {
          if (disposed || !renderer) return;
          frameId = requestAnimationFrame(tick);
          const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
          last = now;
          elapsed += dt;
          try {
            live.current.frame?.(api, dt, elapsed);
            renderer.render(scene, camera);
          } catch (error) {
            fail(error);
          }
        };
        frameId = requestAnimationFrame(tick);
      }).catch(fail);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        observer.disconnect();
        cleanup?.();
        renderer?.dispose();
        renderer?.domElement.remove();
      };
    } catch (error) {
      fail(error);
    }
  }, []);

  if (failed) {
    return <Poster background={props.background} look={props.look} poster={props.poster} label={props.label} style={props.style}>{props.children}</Poster>;
  }

  return (
    <View style={[styles.fill, props.style]}>
      <div ref={host} style={styles.canvas as CSSProperties} />
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>{props.children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: "hidden" },
  canvas: { position: "absolute", inset: 0, width: "100%", height: "100%" },
});
