"use client";

// The restaurant behind the blue house's back door: Miffy and Boris at the
// counter, the sushi, the pot and steamers, Pusheen in the corner and three
// floating stars. Its grey service tunnel is where the intro hands over to the
// home page. Daytime variant of the demo's `Second` model (the night-only
// Pusheen was removed from the file); lit by the day sky.
import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Float, useGLTF } from "@react-three/drei";
import { DRACO_DECODER_PATH } from "../../lib/assetPaths";
import { RESTAURANT_MODEL, ROUTE_TUNNEL_END } from "./introRoute";

const RESTAURANT_RANGE = [0.64, ROUTE_TUNNEL_END];

const SET_TRANSFORM = {
  position: [3.235, 0.789, -22.545],
  rotation: [0, 0.181, 0],
  scale: 0.14,
};

// glTF primitives of one mesh load as `Name`, `Name_1`, `Name_2`, ...
const parts = (name, count) =>
  Array.from({ length: count }, (_, index) =>
    index === 0 ? name : `${name}_${index}`,
  );

const COUNTER = parts("Cube012", 22); // stall, bamboo, ramen, chairs, board, pot
const CHARACTERS = parts("Cube013", 34); // Miffy, Boris, sushi, steamers, soy sauce
const PUSHEEN = parts("Cube020", 3);

const STARS = [
  {
    node: "Star_1",
    position: [2.624, 1.921, -22.485],
    float: {
      speed: 1.5,
      rotationIntensity: 0.2,
      floatIntensity: 0.75,
      floatingRange: [-0.08, -0.15],
    },
  },
  {
    node: "Star_2",
    position: [5.346, 2.367, -23.531],
    float: {
      speed: 1.25,
      rotationIntensity: 0.12,
      floatIntensity: 1,
      floatingRange: [-0.2, 0.01],
    },
  },
  {
    node: "Star_3",
    position: [5.485, 1.556, -23.264],
    float: {
      speed: 1.6,
      rotationIntensity: 0.14,
      floatIntensity: 0.8,
      floatingRange: [-0.05, 0.05],
    },
  },
];

const PartSet = ({ nodes, names }) => (
  <group {...SET_TRANSFORM}>
    {names.map((name) => (
      <mesh
        key={name}
        geometry={nodes[name].geometry}
        material={nodes[name].material}
      />
    ))}
  </group>
);

export default function Restaurant({ driver }) {
  const { nodes } = useGLTF(RESTAURANT_MODEL, DRACO_DECODER_PATH);
  const rootRef = useRef(null);

  useFrame(() => {
    if (!rootRef.current) return;
    const progress = driver.progress;
    rootRef.current.visible =
      progress >= RESTAURANT_RANGE[0] && progress <= RESTAURANT_RANGE[1];
  });

  return (
    <group ref={rootRef} dispose={null}>
      <PartSet nodes={nodes} names={COUNTER} />
      <PartSet nodes={nodes} names={CHARACTERS} />
      {STARS.map(({ node, position, float }) => (
        <Float key={node} {...float}>
          <mesh
            geometry={nodes[node].geometry}
            material={nodes[node].material}
            position={position}
            rotation={SET_TRANSFORM.rotation}
            scale={SET_TRANSFORM.scale}
          />
        </Float>
      ))}
      <PartSet nodes={nodes} names={PUSHEEN} />
    </group>
  );
}

useGLTF.preload(RESTAURANT_MODEL, DRACO_DECODER_PATH);
