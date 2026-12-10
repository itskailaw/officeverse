"use client";

// Watches the frame rate. When it dips (busy moment, warm iPad, other heavy tabs), sharpness steps
// down and the extras pause (glow, tilt-shift, shadows redrawn every other frame). When it's smooth
// again everything comes back. Nothing changes on a device that keeps up.

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { dprFor, useSmooth } from "@/lib/office/smooth";

export function Smoothness({ dpr }: { dpr: readonly [number, number] }) {
  const setDpr = useThree((s) => s.setDpr);
  const gl = useThree((s) => s.gl);
  const lite = useSmooth((s) => s.lite);
  const frame = useRef(0);
  const [min, max] = dpr;
  const apply = (factor: number) => {
    useSmooth.getState().set(factor);
    setDpr(dprFor(factor, min, max));
  };
  // start fresh at the device's best each time the office opens
  useEffect(() => {
    useSmooth.getState().set(1);
  }, []);
  // shadows: every frame normally, every other frame in lite mode
  useEffect(() => {
    gl.shadowMap.autoUpdate = !lite;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl, lite]);
  useFrame(() => {
    if (!lite) return;
    frame.current++;
    if (frame.current % 2 === 0) gl.shadowMap.needsUpdate = true;
  });
  return (
    <PerformanceMonitor
      ms={400}
      iterations={6}
      bounds={(refresh) => (refresh > 90 ? [55, 85] : [42, 55])}
      flipflops={6}
      factor={1}
      step={0.15}
      onChange={({ factor }) => apply(factor)}
      onFallback={() => apply(0.2)}
    />
  );
}
