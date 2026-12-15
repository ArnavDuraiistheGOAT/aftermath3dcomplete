"use client";

// Loads the Blender-authored house kit (public/models/house-kit.glb) when present. Falls back to procedural houses if missing.
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import type { House } from "@/data/neighborhoodPacks";

const URL = "/models/house-kit.glb";
let probe: Promise<boolean> | null = null;
export function useKitAvailable() {
  const [ok, setOk] = useState(false);
  useEffect(() => { (probe ??= fetch(URL, { method: "HEAD" }).then((r) => r.ok).catch(() => false)).then(setOk); }, []);
  return ok;
}

function Part({ name, scale, y, burn, wear }: { name: string; scale: [number, number, number]; y: number; burn: number; wear: number }) {
  const gltf = useGLTF(URL);
  const node = useMemo(() => {
    const n = gltf.scene.getObjectByName(name)?.clone(true);
    n?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      const mat = (m.material as THREE.MeshStandardMaterial).clone();
      mat.color.lerp(new THREE.Color("#241f1c"), Math.min(1, burn * 0.9 + wear * 0.35));
      m.material = mat;
    });
    return n;
  }, [gltf, name, burn, wear]);
  return node ? <primitive object={node} position={[0, y, 0]} scale={scale} /> : null;
}

/** Body (walls, windows, door, porch, chimney) and, while the roof is intact, the roof. */
export default function HouseKit({ h, wallH, burn, wear, roofIntact }: { h: House; wallH: number; burn: number; wear: number; roofIntact: boolean }) {
  const q = (v: number) => Math.round(v * 20) / 20;
  return (
    <>
      <Part name="Body" scale={[h.w / 10, wallH / 3, h.d / 8]} y={0} burn={q(burn)} wear={q(wear)} />
      {roofIntact && <Part name="Roof_Intact" scale={[h.w / 10, h.roofRise / 2.2, h.d / 8]} y={wallH} burn={q(burn)} wear={q(wear)} />}
    </>
  );
}
