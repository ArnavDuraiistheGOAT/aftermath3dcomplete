"use client";

import { useMemo } from "react";
import * as THREE from "three";
import type { House } from "@/data/neighborhoodPacks";

/**
 * Procedural HouseKit replacement.
 *
 * This version does not require public/models/house-kit.glb or Blender.
 * It builds a detailed, damage-aware house directly in Three.js.
 *
 * Coordinate convention: front door faces -Z, matching NeighborhoodScene3D.
 */

export function useKitAvailable() {
  // The procedural kit is always available; no network request or GLB required.
  return true;
}

type V3 = [number, number, number];

function Block({
  position,
  size,
  color,
  material,
  rotation,
  castShadow = true,
  receiveShadow = true,
}: {
  position: V3;
  size: V3;
  color?: THREE.ColorRepresentation;
  material?: THREE.Material;
  rotation?: V3;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  return (
    <mesh
      position={position}
      scale={size}
      rotation={rotation ? new THREE.Euler(...rotation) : undefined}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      <boxGeometry args={[1, 1, 1]} />
      {material ? (
        <primitive object={material} attach="material" />
      ) : (
        <meshStandardMaterial color={color ?? "#ffffff"} roughness={0.82} />
      )}
    </mesh>
  );
}

function WindowUnit({
  position,
  rotation = [0, 0, 0],
  width = 1.45,
  height = 1.25,
  damaged = 0,
}: {
  position: V3;
  rotation?: V3;
  width?: number;
  height?: number;
  damaged?: number;
}) {
  const frame = "#eee8dc";
  const glass = damaged > 0.65 ? "#343b40" : "#7898a8";
  const paneOpacity = damaged > 0.65 ? 0.55 : 0.88;

  return (
    <group position={position} rotation={rotation}>
      {/* Recess and glass */}
      <Block position={[0, 0, 0]} size={[width + 0.2, height + 0.2, 0.12]} color="#51483e" />
      <mesh position={[0, 0, -0.075]} castShadow>
        <boxGeometry args={[width, height, 0.045]} />
        <meshPhysicalMaterial
          color={glass}
          roughness={0.12}
          metalness={0.18}
          transmission={0.12}
          transparent
          opacity={paneOpacity}
          envMapIntensity={1.2}
        />
      </mesh>
      {/* Outer casing */}
      <Block position={[0, height / 2 + 0.075, 0.035]} size={[width + 0.28, 0.15, 0.16]} color={frame} />
      <Block position={[0, -height / 2 - 0.075, 0.035]} size={[width + 0.34, 0.18, 0.2]} color="#d7d0c4" />
      <Block position={[-width / 2 - 0.075, 0, 0.035]} size={[0.15, height + 0.18, 0.16]} color={frame} />
      <Block position={[width / 2 + 0.075, 0, 0.035]} size={[0.15, height + 0.18, 0.16]} color={frame} />
      {/* Mullions */}
      <Block position={[0, 0, 0.015]} size={[0.055, height, 0.07]} color="#e5e0d6" />
      <Block position={[0, 0, 0.02]} size={[width, 0.055, 0.07]} color="#e5e0d6" />
      {/* Subtle sill */}
      <Block position={[0, -height / 2 - 0.18, 0.12]} size={[width + 0.48, 0.09, 0.32]} color="#b8b1a6" />
    </group>
  );
}

function Roof({
  width,
  depth,
  wallH,
  rise,
  hip,
  intact,
  burn,
}: {
  width: number;
  depth: number;
  wallH: number;
  rise: number;
  hip: boolean;
  intact: boolean;
  burn: number;
}) {
  const roofGeometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const x = width / 2 + 0.42;
    const z = depth / 2 + 0.42;
    const ridgeHalf = hip ? Math.max(0.5, z * 0.48) : z;
    const y = rise;
    const vertices = hip
      ? [
          -x, 0, -z,  x, 0, -z,  0, y, -ridgeHalf,
          -x, 0, z,   x, 0, z,   0, y, ridgeHalf,
          -x, 0, -z,  -x, 0, z,  0, y, ridgeHalf,
          x, 0, -z,   x, 0, z,   0, y, ridgeHalf,
        ]
      : [
          -x, 0, -z, 0, y, -z, 0, y, z,
          -x, 0, z, -x, 0, -z, 0, y, z,
          0, y, -z, x, 0, -z, x, 0, z,
          0, y, z, 0, y, -z, x, 0, z,
        ];
    g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    const indices = hip
      ? [0, 2, 1, 3, 4, 5, 6, 7, 8, 9, 11, 10]
      : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }, [width, depth, rise, hip]);

  const roofColor = new THREE.Color("#343b43").lerp(new THREE.Color("#171717"), Math.min(0.9, burn * 0.9));
  const shingleColor = new THREE.Color("#59616a").lerp(new THREE.Color("#211b18"), Math.min(0.9, burn));

  if (!intact) return null;

  const rows = Array.from({ length: 7 }, (_, i) => i);
  return (
    <group position-y={wallH}>
      <mesh geometry={roofGeometry} castShadow receiveShadow>
        <meshStandardMaterial color={roofColor} roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      {/* Layered shingle courses on both roof slopes */}
      {rows.map((i) => {
        const f = (i + 1) / 8;
        const x = (width / 2 + 0.36) * (1 - f);
        const y = rise * f + 0.035;
        const zLen = depth + 0.7;
        const angle = Math.atan2(rise, width / 2 + 0.36);
        return (
          <group key={i}>
            <Block position={[-x, y, 0]} size={[0.42, 0.055, zLen]} color={shingleColor} rotation={[0, 0, -angle]} />
            <Block position={[x, y, 0]} size={[0.42, 0.055, zLen]} color={shingleColor} rotation={[0, 0, angle]} />
          </group>
        );
      })}
      {/* Fascia boards and ridge cap */}
      <Block position={[0, 0.015, -depth / 2 - 0.44]} size={[width + 0.95, 0.2, 0.16]} color="#282d32" />
      <Block position={[0, 0.015, depth / 2 + 0.44]} size={[width + 0.95, 0.2, 0.16]} color="#282d32" />
      <Block position={[0, rise + 0.045, 0]} size={[0.24, 0.18, hip ? depth * 0.52 : depth + 0.9]} color="#252a30" />
      {/* Gutter line */}
      <Block position={[-width / 2 - 0.36, -0.02, 0]} size={[0.12, 0.12, depth + 0.65]} color="#727b83" />
      <Block position={[width / 2 + 0.36, -0.02, 0]} size={[0.12, 0.12, depth + 0.65]} color="#727b83" />
    </group>
  );
}

export default function HouseKit({
  h,
  wallH,
  burn,
  wear,
  roofIntact,
}: {
  h: House;
  wallH: number;
  burn: number;
  wear: number;
  roofIntact: boolean;
}) {
  const width = h.w;
  const depth = h.d;
  const wall = new THREE.Color(
    h.material === "masonry" ? "#b8aa98" :
    h.material === "concrete" ? "#a5a7a5" :
    h.material === "steel" ? "#8997a2" : "#c9b99f"
  ).lerp(new THREE.Color("#292522"), Math.min(0.82, burn * 0.82 + wear * 0.24));

  const trim = new THREE.Color("#eee8dc").lerp(new THREE.Color("#514940"), Math.min(0.8, burn * 0.75 + wear * 0.3));
  const roofBurn = Math.max(burn, wear * 0.3);
  const stories = Math.max(1, h.stories || 1);
  const frontZ = -depth / 2;
  const backZ = depth / 2;
  const windowY = Math.min(wallH - 0.85, wallH * 0.58);
  const windowDamage = Math.min(1, burn * 0.7 + wear * 0.25);

  const frontWindowXs = [-width * 0.27, width * 0.27];
  const sideWindowZs = [-depth * 0.2, depth * 0.2];

  return (
    <group>
      {/* Foundation, damp-proof course and main wall mass */}
      <Block position={[0, 0.18, 0]} size={[width + 0.28, 0.36, depth + 0.28]} color="#777873" />
      <Block position={[0, 0.39, 0]} size={[width + 0.12, 0.08, depth + 0.12]} color="#aaa69c" />
      <Block position={[0, wallH / 2 + 0.4, 0]} size={[width, wallH, depth]} color={wall} />

      {/* Corner boards */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block position={[side * (width / 2 - 0.09), wallH / 2 + 0.4, frontZ - 0.025]} size={[0.18, wallH, 0.13]} color={trim} />
          <Block position={[side * (width / 2 - 0.09), wallH / 2 + 0.4, backZ + 0.025]} size={[0.18, wallH, 0.13]} color={trim} />
          <Block position={[side * (width / 2 + 0.025), wallH / 2 + 0.4, 0]} size={[0.13, wallH, 0.18]} color={trim} />
        </group>
      ))}

      {/* Horizontal siding courses: subtle highlights across all four elevations */}
      {Array.from({ length: Math.max(4, Math.floor(wallH / 0.42)) }, (_, i) => {
        const y = 0.48 + (i + 1) * (wallH / (Math.max(4, Math.floor(wallH / 0.42)) + 1));
        return (
          <group key={i}>
            <Block position={[0, y, frontZ - 0.065]} size={[width - 0.25, 0.025, 0.035]} color="#e0d4c1" />
            <Block position={[0, y, backZ + 0.065]} size={[width - 0.25, 0.025, 0.035]} color="#e0d4c1" />
            <Block position={[-width / 2 - 0.065, y, 0]} size={[0.035, 0.025, depth - 0.25]} color="#e0d4c1" />
            <Block position={[width / 2 + 0.065, y, 0]} size={[0.035, 0.025, depth - 0.25]} color="#e0d4c1" />
          </group>
        );
      })}

      {/* Front door with inset panels, casing, transom and handle */}
      <group position={[0, 0, frontZ - 0.11]}>
        <Block position={[0, 1.18, 0]} size={[1.35, 2.45, 0.16]} color="#eee8dc" />
        <Block position={[0, 1.16, -0.095]} size={[1.08, 2.2, 0.09]} color={new THREE.Color("#654331").lerp(new THREE.Color("#1d1714"), burn)} />
        <Block position={[0, 1.75, -0.15]} size={[0.76, 0.055, 0.035]} color="#9d7957" />
        <Block position={[0, 1.05, -0.15]} size={[0.76, 0.055, 0.035]} color="#9d7957" />
        <Block position={[0.38, 1.18, -0.16]} size={[0.045, 1.7, 0.035]} color="#9d7957" />
        <Block position={[-0.38, 1.18, -0.16]} size={[0.045, 1.7, 0.035]} color="#9d7957" />
        <Block position={[0.38, 1.12, -0.22]} size={[0.07, 0.07, 0.07]} color="#d5b16d" />
        <Block position={[0, 2.55, -0.04]} size={[0.92, 0.36, 0.12]} color="#8aa8b5" />
      </group>

      {/* Front and rear windows */}
      {frontWindowXs.map((x) => (
        <WindowUnit key={`front-${x}`} position={[x, windowY, frontZ - 0.095]} width={Math.min(1.65, width * 0.16)} height={1.25} damaged={windowDamage} />
      ))}
      {frontWindowXs.map((x) => (
        <WindowUnit key={`back-${x}`} position={[x, windowY, backZ + 0.095]} rotation={[0, Math.PI, 0]} width={Math.min(1.65, width * 0.16)} height={1.25} damaged={windowDamage} />
      ))}
      {/* Side windows */}
      {sideWindowZs.map((z) => (
        <WindowUnit key={`left-${z}`} position={[-width / 2 - 0.095, windowY, z]} rotation={[0, Math.PI / 2, 0]} width={1.35} height={1.15} damaged={windowDamage} />
      ))}
      {sideWindowZs.map((z) => (
        <WindowUnit key={`right-${z}`} position={[width / 2 + 0.095, windowY, z]} rotation={[0, -Math.PI / 2, 0]} width={1.35} height={1.15} damaged={windowDamage} />
      ))}

      {/* Shutters beside front windows */}
      {frontWindowXs.map((x) => [-1, 1].map((side) => (
        <Block
          key={`shutter-${x}-${side}`}
          position={[x + side * (Math.min(1.65, width * 0.16) / 2 + 0.17), windowY, frontZ - 0.12]}
          size={[0.18, 1.35, 0.09]}
          color="#465b61"
        />
      )))}

      {/* Porch slab, stairs, columns, railings and ceiling */}
      <Block position={[0, 0.32, frontZ - 1.12]} size={[Math.min(width * 0.58, 5.2), 0.22, 2.35]} color="#b5afa3" />
      <Block position={[0, 2.95, frontZ - 1.12]} size={[Math.min(width * 0.62, 5.5), 0.16, 2.35]} color="#e5dfd3" />
      {[-1, 1].map((side) => (
        <group key={`porch-${side}`}>
          <Block position={[side * 1.95, 1.65, frontZ - 1.95]} size={[0.2, 2.65, 0.2]} color="#eee8dc" />
          <Block position={[side * 2.45, 1.65, frontZ - 0.35]} size={[0.2, 2.65, 0.2]} color="#eee8dc" />
          <Block position={[side * 2.2, 1.05, frontZ - 1.95]} size={[0.08, 0.08, 1.55]} color="#d8d1c5" />
          <Block position={[side * 2.2, 0.62, frontZ - 1.95]} size={[0.07, 0.7, 1.5]} color="#e7e0d5" />
        </group>
      ))}
      {[0, 1, 2].map((i) => (
        <Block key={`step-${i}`} position={[0, 0.12 + i * 0.13, frontZ - 2.48 + i * 0.42]} size={[2.5, 0.18, 0.52]} color="#999b98" />
      ))}

      {/* Roof, chimney and gutter downspouts */}
      <Roof
        width={width}
        depth={depth}
        wallH={wallH + 0.4}
        rise={Math.max(1.1, h.roofRise)}
        hip={h.roofType === "hip"}
        intact={roofIntact}
        burn={roofBurn}
      />
      <group position={[width * 0.29, wallH + h.roofRise * 0.58, depth * 0.12]}>
        <Block position={[0, 0.7, 0]} size={[0.9, 2.1, 0.9]} color="#8b6551" />
        <Block position={[0, 1.8, 0]} size={[1.05, 0.16, 1.05]} color="#55514d" />
        <Block position={[0, 1.95, 0]} size={[0.78, 0.14, 0.78]} color="#393a3a" />
      </group>
      <Block position={[-width / 2 - 0.42, wallH * 0.52, frontZ - 0.02]} size={[0.09, wallH * 0.96, 0.09]} color="#747d82" />

      {/* Roofline trim */}
      <Block position={[0, wallH + 0.43, frontZ - 0.02]} size={[width + 0.12, 0.18, 0.16]} color="#eee8dc" />
      <Block position={[0, wallH + 0.43, backZ + 0.02]} size={[width + 0.12, 0.18, 0.16]} color="#eee8dc" />

      {/* Small upper-level windows on two-story homes */}
      {stories > 1 && (
        <group>
          <WindowUnit position={[-width * 0.24, wallH * 0.83, frontZ - 0.1]} width={1.05} height={0.95} damaged={windowDamage} />
          <WindowUnit position={[width * 0.24, wallH * 0.83, frontZ - 0.1]} width={1.05} height={0.95} damaged={windowDamage} />
        </group>
      )}
    </group>
  );
}
