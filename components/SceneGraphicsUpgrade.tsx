"use client";

/**
 * Aftermath3D scene polish layer.
 * Adds sidewalks, curbs, lane markings, and low-cost streetlights to the
 * existing procedural neighborhood. No new packages or external assets needed.
 */
import { useMemo } from "react";
import type { Neighborhood, Road } from "@/data/neighborhoodPacks";

function StreetLight({ x, z, rotation = 0 }: { x: number; z: number; rotation?: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={rotation}>
      {/* Pole and short outreach arm */}
      <mesh position={[0, 3.15, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.11, 6.3, 8]} />
        <meshStandardMaterial color="#344354" metalness={0.72} roughness={0.34} />
      </mesh>
      <mesh position={[0.48, 6.12, 0]} rotation-z={-0.12} castShadow>
        <boxGeometry args={[1.05, 0.09, 0.09]} />
        <meshStandardMaterial color="#43566a" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0.92, 6.0, 0]}>
        <boxGeometry args={[0.48, 0.12, 0.3]} />
        <meshStandardMaterial color="#64748b" metalness={0.45} roughness={0.3} />
      </mesh>
      <mesh position={[0.92, 5.92, 0]}>
        <boxGeometry args={[0.34, 0.025, 0.2]} />
        <meshBasicMaterial color="#b9f3ff" />
      </mesh>
    </group>
  );
}

function RoadDetails({ road, index }: { road: Road; index: number }) {
  const horizontal = road.w >= road.d;
  const length = horizontal ? road.w : road.d;
  const width = horizontal ? road.d : road.w;
  const sidewalkOffset = width / 2 + 1.05;
  const sidewalkLength = Math.max(0, length - 1.5);
  const stripeCount = Math.min(18, Math.max(4, Math.floor(length / 13)));
  const lampCount = Math.min(6, Math.max(2, Math.floor(length / 42)));

  const stripes = useMemo(() => Array.from({ length: stripeCount }, (_, i) => {
    const along = -length / 2 + ((i + 0.5) * length) / stripeCount;
    return horizontal ? [road.x + along, road.z] as const : [road.x, road.z + along] as const;
  }), [horizontal, length, road.x, road.z, stripeCount]);

  const lamps = useMemo(() => Array.from({ length: lampCount }, (_, i) =>
    -length * 0.42 + (i * length * 0.84) / Math.max(1, lampCount - 1)
  ), [length, lampCount]);

  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={`${index}-side-${side}`}>
          {/* Concrete sidewalk and raised curb */}
          <mesh
            receiveShadow
            position={horizontal
              ? [road.x, 0.12, road.z + side * sidewalkOffset]
              : [road.x + side * sidewalkOffset, 0.12, road.z]}
          >
            <boxGeometry args={horizontal ? [sidewalkLength, 0.22, 1.8] : [1.8, 0.22, sidewalkLength]} />
            <meshStandardMaterial color="#858b91" roughness={0.94} />
          </mesh>
          <mesh
            position={horizontal
              ? [road.x, 0.18, road.z + side * (width / 2 + 0.12)]
              : [road.x + side * (width / 2 + 0.12), 0.18, road.z]}
          >
            <boxGeometry args={horizontal ? [sidewalkLength, 0.32, 0.22] : [0.22, 0.32, sidewalkLength]} />
            <meshStandardMaterial color="#b0b4b8" roughness={0.82} />
          </mesh>
          {lamps.map((along, i) => (
            <StreetLight
              key={`${index}-${side}-${i}`}
              x={horizontal ? road.x + along : road.x + side * sidewalkOffset}
              z={horizontal ? road.z + side * sidewalkOffset : road.z + along}
              rotation={horizontal ? 0 : Math.PI / 2}
            />
          ))}
        </group>
      ))}

      {/* Broken center-line markings keep the road legible from the aerial camera. */}
      {stripes.map(([x, z], i) => (
        <mesh key={`${index}-stripe-${i}`} rotation-x={-Math.PI / 2} position={[x, 0.045, z]}>
          <planeGeometry args={horizontal ? [Math.min(3.8, length / stripeCount * 0.48), 0.13] : [0.13, Math.min(3.8, length / stripeCount * 0.48)]} />
          <meshBasicMaterial color="#e7e2ca" transparent opacity={0.58} />
        </mesh>
      ))}
    </group>
  );
}

export default function SceneGraphicsUpgrade({ nbhd }: { nbhd: Neighborhood }) {
  return (
    <group>
      {nbhd.roads.map((road, index) => (
        <RoadDetails key={`${road.x}-${road.z}-${index}`} road={road} index={index} />
      ))}
    </group>
  );
}
