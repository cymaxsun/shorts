// Deterministic Remotion <-> React Three Fiber frame commit hook.
// Pair with <ThreeCanvas gl={{ preserveDrawingBuffer: true, ... }}> so every headless still & video render
// commits the full EffectComposer + shadow pass to the WebGL drawing buffer before capture.
import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { useDelayRender, useRemotionEnvironment } from "remotion";

export function useRemotionThreeSync(frame: number, label = "Render 3D frame") {
  const { gl, advance } = useThree();
  const { isRendering } = useRemotionEnvironment();
  const { delayRender, continueRender } = useDelayRender();

  useLayoutEffect(() => {
    if (!isRendering) return;
    const handle = delayRender(label);
    let done = false;
    const raf = requestAnimationFrame(() => {
      advance(performance.now());
      gl.getContext().finish();
      done = true;
      continueRender(handle);
    });
    return () => {
      cancelAnimationFrame(raf);
      if (!done) continueRender(handle);
    };
  }, [advance, continueRender, delayRender, frame, gl, isRendering, label]);
}
