"use client";

// The snow field: Miffy's blue house (with its two doors that open as the
// camera walks in), the snowman, the pines, the snow hills and the Cessna that
// circles the valley trailing two white ribbons. Daytime variant of the demo's
// `First` model; every texture is baked (light and shadow included), so the
// materials are unlit.
//
// Unlike the demo, nothing here re-renders per frame: all motion is written to
// the objects in useFrame, and the materials are created once.
import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Trail, useGLTF } from "@react-three/drei";
import { DRACO_DECODER_PATH } from "../../lib/assetPaths";
import { WINTER_MODEL, frameFactor } from "./introRoute";

const DOOR_FRONT = { start: 0.55, end: 0.61 };
const DOOR_BACK = { start: 0.64, end: 0.655 };
const DOOR_MAX_ROTATION = Math.PI / 2;
// Trees and the distant snow hills are only drawn while they can be seen.
const SNOW_FIELD_RANGE = [0.3, 0.64];

const PLANE_LOOP_SECONDS = 12;
const ROTOR_TURNS_PER_SECOND = 3;
const BANK_INTENSITY = 0.8;
const MAX_BANK_ANGLE = Math.PI / 6;

const SNOWMAN_ROTATION = [-2.985, 0.885, 3.034];
const SNOWMAN_ROCK_SPEED = 4;
const SNOWMAN_ROCK_ANGLE = 0.15;
const SNOWMAN_HOVER_STEP = 0.05; // per 60 Hz frame, as the demo's 16 ms interval

const planeCurve = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(65.778595, 23, -60.343586),
    new THREE.Vector3(52.3722, 22, -67.299667),
    new THREE.Vector3(37.105019, 23, -66.278603),
    new THREE.Vector3(25.075193, 24, -57.861958),
    new THREE.Vector3(20.307816, 23, -44.189159),
    new THREE.Vector3(23.570658, 23, -30.117535),
    new THREE.Vector3(33.883858, 23, -20.324093),
    new THREE.Vector3(48.642017, 22, -17.761627),
    new THREE.Vector3(63.402596, 23, -22.697489),
    new THREE.Vector3(71.929436, 24, -34.287106),
    new THREE.Vector3(72.802902, 25, -48.281929),
  ],
  true,
);

const doorAmount = (progress, { start, end }) => {
  if (progress < start) return 0;
  if (progress > end) return DOOR_MAX_ROTATION;
  return ((progress - start) / (end - start)) * DOOR_MAX_ROTATION;
};

const inRange = (progress, [start, end]) =>
  progress >= start && progress <= end;

// Scratch objects for the plane's flight attitude (no per-frame allocation).
const current = new THREE.Vector3();
const ahead = new THREE.Vector3();
const behind = new THREE.Vector3();
const direction = new THREE.Vector3();
const previousDirection = new THREE.Vector3();
const turn = new THREE.Vector3();
const deltaDirection = new THREE.Vector3();
const worldUp = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3();
const adjustedUp = new THREE.Vector3();
const basis = new THREE.Matrix4();
const baseQuaternion = new THREE.Quaternion();
const bankQuaternion = new THREE.Quaternion();

const placePlane = (group, elapsed) => {
  const t = (elapsed % PLANE_LOOP_SECONDS) / PLANE_LOOP_SECONDS;
  planeCurve.getPoint(t, current);
  planeCurve.getPoint((t + 0.01) % 1, ahead);
  planeCurve.getPoint((t - 0.01 + 1) % 1, behind);

  direction.subVectors(ahead, current).normalize();
  previousDirection.subVectors(current, behind).normalize();
  deltaDirection.subVectors(direction, previousDirection);

  // Bank into the turn, proportional to the curvature.
  turn.crossVectors(previousDirection, direction);
  const turnDirection = turn.y > 0 ? -1 : 1;
  const curvature = Math.min(deltaDirection.length() * 50, 1);
  const bankAngle = turnDirection * curvature * MAX_BANK_ANGLE * BANK_INTENSITY;

  right.crossVectors(worldUp, direction).normalize();
  adjustedUp.crossVectors(direction, right).normalize();
  basis.makeBasis(right, adjustedUp, direction);
  baseQuaternion.setFromRotationMatrix(basis);
  bankQuaternion.setFromAxisAngle(direction, bankAngle);

  group.position.copy(current);
  group.quaternion.multiplyQuaternions(bankQuaternion, baseQuaternion);
};

const toBasicMaterials = (materials) => {
  const basic = {};
  for (const [name, source] of Object.entries(materials)) {
    if (source.map) source.map.flipY = false;
    basic[name] = new THREE.MeshBasicMaterial({
      map: source.map,
      transparent: source.transparent,
      side: source.transparent ? THREE.DoubleSide : THREE.FrontSide,
      alphaTest: source.transparent ? 0.1 : 0,
    });
  }
  return basic;
};

// Invisible marker the wing-tip ribbons follow.
const WingTip = ({ position }) => (
  <Trail
    width={4}
    length={15}
    color="#ffffff"
    attenuation={(width) => width}
    decay={1}
    local={false}
    stride={0}
    interval={1}
  >
    <mesh position={position}>
      <sphereGeometry args={[0.1, 8, 8]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  </Trail>
);

export default function WinterField({ driver }) {
  const { nodes, materials } = useGLTF(WINTER_MODEL, DRACO_DECODER_PATH);
  const baked = useMemo(() => toBasicMaterials(materials), [materials]);

  const planeRef = useRef(null);
  const rotorRef = useRef(null);
  const frontDoorRef = useRef(null);
  const backDoorRef = useRef(null);
  const treesRef = useRef(null);
  const hillsRef = useRef(null);
  const snowmanRef = useRef(null);
  const snowmanHovered = useRef(false);
  const snowmanHover = useRef(0);

  useFrame((state, delta) => {
    const elapsed = state.clock.elapsedTime;
    const progress = driver.progress;

    if (planeRef.current) placePlane(planeRef.current, elapsed);
    if (rotorRef.current) {
      rotorRef.current.rotation.z =
        (elapsed * ROTOR_TURNS_PER_SECOND * Math.PI * 2) % (Math.PI * 2);
    }

    if (frontDoorRef.current) {
      frontDoorRef.current.rotation.y =
        0.135 + doorAmount(progress, DOOR_FRONT);
    }
    if (backDoorRef.current) {
      backDoorRef.current.rotation.y = -0.135 - doorAmount(progress, DOOR_BACK);
    }

    const fieldVisible = inRange(progress, SNOW_FIELD_RANGE);
    if (treesRef.current) treesRef.current.visible = fieldVisible;
    if (hillsRef.current) hillsRef.current.visible = fieldVisible;

    // The snowman rocks while hovered and eases back to rest.
    const step = SNOWMAN_HOVER_STEP * Math.min(delta, 0.1) * 60;
    snowmanHover.current = snowmanHovered.current
      ? Math.min(1, snowmanHover.current + step)
      : Math.max(0, snowmanHover.current - step);
    if (snowmanRef.current) {
      snowmanRef.current.rotation.z =
        SNOWMAN_ROTATION[2] +
        Math.sin(elapsed * SNOWMAN_ROCK_SPEED) *
          SNOWMAN_ROCK_ANGLE *
          snowmanHover.current;
    }
  });

  const bakedPlane = baked["fourth_texture_set_Baked.001"];
  const bakedHouse = baked["third_texutre_set_Baked.001"];

  return (
    <group dispose={null}>
      <group ref={planeRef}>
        <WingTip position={[-3, 0.48, 1]} />
        <WingTip position={[3, 0.48, 1]} />
        <group rotation={[0, Math.PI, -Math.PI / 2]}>
          <mesh
            geometry={nodes.Cessna_plane_Baked.geometry}
            material={bakedPlane}
          />
          <mesh
            ref={rotorRef}
            geometry={nodes.Rotar_Baked.geometry}
            material={bakedPlane}
            position={[0, 0, -2.8]}
          />
        </group>
      </group>

      <mesh
        ref={frontDoorRef}
        geometry={nodes.Door.geometry}
        material={bakedHouse}
        position={[4.978, 0.927, -16.477]}
        rotation={[0, 0.135, 0]}
      />
      <mesh
        ref={backDoorRef}
        geometry={nodes.Door_Two.geometry}
        material={bakedHouse}
        position={[3.821, 0.875, -18.43]}
        rotation={[Math.PI, -0.135, 0]}
        scale={[-1.004, -1.012, -1.004]}
      />
      <mesh
        ref={treesRef}
        geometry={nodes.First_Trees_Baked.geometry}
        material={baked.first_texture_set_baked}
        position={[29.8, -0.228, -13.801]}
        rotation={[-2.985, 0.885, 3.034]}
      />
      <mesh
        ref={snowmanRef}
        geometry={nodes.Fourth_Snowman_Baked.geometry}
        material={bakedPlane}
        position={[10.701, 0.089, -12.996]}
        rotation={SNOWMAN_ROTATION}
        onPointerEnter={() => {
          snowmanHovered.current = true;
        }}
        onPointerLeave={() => {
          snowmanHovered.current = false;
        }}
      />
      <mesh
        geometry={nodes.House_Baked.geometry}
        material={bakedHouse}
        position={[4.432, 3.777, -17.151]}
        rotation={[Math.PI / 2, 0, -0.135]}
      />
      <mesh
        geometry={nodes.Remove_This_Hidden.geometry}
        material={bakedHouse}
        position={[4.432, 3.777, -17.151]}
        rotation={[Math.PI / 2, 0, -0.135]}
      />
      <mesh
        ref={hillsRef}
        geometry={nodes.Snow_Background_Baked.geometry}
        material={baked["second_texutre_set_Baked.001"]}
        position={[83.978, -1.359, 4.807]}
        rotation={[0, Math.PI / 2, 0]}
      />
      <mesh
        geometry={nodes.Other_Hidden.geometry}
        material={bakedHouse}
        position={[4.432, 3.777, -17.151]}
        rotation={[Math.PI / 2, 0, -0.135]}
      />
    </group>
  );
}

useGLTF.preload(WINTER_MODEL, DRACO_DECODER_PATH);
