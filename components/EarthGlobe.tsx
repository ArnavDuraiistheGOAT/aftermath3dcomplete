"use client";

import { Canvas, useFrame, useThree, ThreeEvent } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { NEIGHBORHOODS, EVENTS, Neighborhood } from "@/data/neighborhoodPacks";
import { LiveEvent, KIND_COLOR } from "@/lib/liveEvents";

const R = 1;
const TEX = "https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg";

export const latLonToVec3 = (lat: number, lon: number, r = R) => {
  const phi = ((lon + 180) * Math.PI) / 180, la = (lat * Math.PI) / 180;
  return new THREE.Vector3(-r * Math.cos(phi) * Math.cos(la), r * Math.sin(la), r * Math.sin(phi) * Math.cos(la));
};
export const vec3ToLatLon = (v: THREE.Vector3) => {
  const n = v.clone().normalize();
  return { lat: (Math.asin(n.y) * 180) / Math.PI, lon: ((((Math.atan2(n.z, -n.x) * 180) / Math.PI) + 540) % 360) - 180 };
};
export const kmBetween = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const d = Math.PI / 180, dl = (b.lat - a.lat) * d, dn = (b.lon - a.lon) * d;
  return 12742 * Math.asin(Math.sqrt(Math.sin(dl / 2) ** 2 + Math.cos(a.lat * d) * Math.cos(b.lat * d) * Math.sin(dn / 2) ** 2));
};
export function nearestTarget(lat: number, lon: number, events: LiveEvent[]) {
  const cands = [
    ...NEIGHBORHOODS.map((n) => ({ type: "site" as const, n, km: kmBetween({ lat, lon }, n) })),
    ...events.map((e) => ({ type: "event" as const, e, km: kmBetween({ lat, lon }, e) })),
  ].sort((a, b) => a.km - b.km);
  return cands[0];
}

function Dot({ lat, lon, color, size, pulse, onPick }: { lat: number; lon: number; color: string; size: number; pulse?: boolean; onPick: () => void }) {
  const ref = useRef<THREE.Mesh>(null);
  const pos = useMemo(() => latLonToVec3(lat, lon, R * 1.008), [lat, lon]);
  useFrame(({ clock }) => { if (pulse && ref.current) ref.current.scale.setScalar(1 + 0.5 * Math.sin(clock.elapsedTime * 3 + lat)); });
  return (
    <group position={pos}>
      <mesh onClick={(e) => { e.stopPropagation(); onPick(); }}><sphereGeometry args={[size, 10, 10]} /><meshBasicMaterial color={color} /></mesh>
      {pulse && <mesh ref={ref}><sphereGeometry args={[size * 2, 10, 10]} /><meshBasicMaterial color={color} transparent opacity={0.25} depthWrite={false} /></mesh>}
    </group>
  );
}

function Globe({ onClickEarth }: { onClickEarth: (lat: number, lon: number) => void }) {
  const [map, setMap] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    new THREE.TextureLoader().setCrossOrigin("anonymous").load(TEX, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; setMap(t); }, undefined, () => setMap(null));
  }, []);
  const handle = (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); const { lat, lon } = vec3ToLatLon(e.point); onClickEarth(lat, lon); };
  return (
    <>
      <mesh onClick={handle}>
        <sphereGeometry args={[R, 96, 96]} />
        <meshStandardMaterial map={map ?? undefined} color={map ? "#ffffff" : "#123a63"} roughness={0.85} emissive={map ? "#000" : "#06223d"} />
      </mesh>
      <mesh scale={1.05}><sphereGeometry args={[R, 64, 64]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.1} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    </>
  );
}

function Rig({ focus }: { focus: { lat: number; lon: number } | null }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { update: () => void } | null;
  const goal = useRef<THREE.Vector3 | null>(null);
  useEffect(() => { goal.current = focus ? latLonToVec3(focus.lat, focus.lon, 1.9) : null; }, [focus]);
  useFrame(() => {
    if (!goal.current || !controls) return;
    camera.position.lerp(goal.current, 0.06); controls.update();
    if (camera.position.distanceTo(goal.current) < 0.02) goal.current = null;
  });
  return null;
}

export default function EarthGlobe({ events, selectedKey, focus, pin, onPickSite, onPickEvent, onClickEarth }: {
  events: LiveEvent[]; selectedKey: string | null; focus: { lat: number; lon: number } | null; pin: { lat: number; lon: number } | null;
  onPickSite: (n: Neighborhood) => void; onPickEvent: (e: LiveEvent) => void; onClickEarth: (lat: number, lon: number) => void;
}) {
  return (
    <Canvas camera={{ position: [0, 0.6, 3.2], fov: 45 }} dpr={[1, 2]}>
      <color attach="background" args={["#02050c"]} />
      <ambientLight intensity={0.55} /><directionalLight position={[5, 2, 4]} intensity={2.2} />
      <Stars radius={60} depth={30} count={3000} factor={3} fade />
      <Globe onClickEarth={onClickEarth} />
      {events.map((e) => (
        <Dot key={e.id} lat={e.lat} lon={e.lon} color={KIND_COLOR[e.kind]} size={e.kind === "earthquake" ? 0.005 + (e.mag ?? 4.5) * 0.0018 : 0.009} onPick={() => onPickEvent(e)} />
      ))}
      {NEIGHBORHOODS.map((n) => (
        <Dot key={n.id} lat={n.lat} lon={n.lon} pulse color={EVENTS.find((x) => x.id === n.eventId)?.accent ?? "#fff"} size={selectedKey === n.id ? 0.022 : 0.016} onPick={() => onPickSite(n)} />
      ))}
      {pin && <Dot lat={pin.lat} lon={pin.lon} pulse color="#ffffff" size={0.014} onPick={() => {}} />}
      <OrbitControls makeDefault enablePan={false} minDistance={1.35} maxDistance={5} autoRotate={!selectedKey && !pin} autoRotateSpeed={0.4} rotateSpeed={0.6} />
      <Rig focus={focus} />
    </Canvas>
  );
}
