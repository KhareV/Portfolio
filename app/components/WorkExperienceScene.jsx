"use client";

import { memo, Suspense, useCallback, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

import Developer from "./Developer.jsx";

const noop = () => {};

const WorkExperienceScene = ({ developerRef, isActive }) => {
  const [hasDrawn, setHasDrawn] = useState(false);
  const reveal = useCallback(() => setHasDrawn(true), []);
  const glConfig = useMemo(
    () => ({
      antialias: true,
      powerPreference: "low-power",
    }),
    [],
  );

  return (
    <div className="work-avatar-scene" data-ready={hasDrawn || undefined}>
      <Canvas
        frameloop={isActive ? (hasDrawn ? "always" : "demand") : "never"}
        // Measure layout size, not the transformed box: the Poke Ball landing
        // scales this section, and the avatar must keep its real size.
        resize={{ offsetSize: true }}
        dpr={[1, 1.35]}
        gl={glConfig}
        camera={{ position: [0, 0.2, 8], fov: 34 }}
      >
        <ambientLight intensity={1.5} />
        <spotLight
          position={[8, 9, 7]}
          angle={0.2}
          penumbra={0.8}
          intensity={1.1}
        />
        <directionalLight
          position={[5, 8, 6]}
          intensity={0.9}
          color="#f8fafc"
        />

        <OrbitControls
          enableZoom={false}
          enablePan={false}
          enableRotate
          autoRotate={isActive && hasDrawn}
          autoRotateSpeed={0.5}
          rotateSpeed={0.45}
          maxPolarAngle={Math.PI / 2}
          minPolarAngle={Math.PI / 3.5}
        />

        <Suspense fallback={null}>
          {/* scale 2.05 (was 2.45) in a 2/5-wide canvas (was 1/3): feet stay anchored
              at y=-2.2, and wide moves (kicks, arms overhead) fit inside it */}
          <Developer
            ref={developerRef}
            onModelDraw={hasDrawn ? noop : reveal}
            position-y={-2.2}
            scale={2.05}
          />
        </Suspense>
      </Canvas>
    </div>
  );
};

export default memo(WorkExperienceScene);
