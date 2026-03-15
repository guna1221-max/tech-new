import { Canvas } from "@react-three/fiber";
import { Points, PointMaterial, Float } from "@react-three/drei";
import { useMemo } from "react";

function Stars() {
  const particles = useMemo(() => {
    const arr = new Float32Array(5000);
    for (let i = 0; i < 5000; i++) {
      arr[i] = (Math.random() - 0.5) * 30;
    }
    return arr;
  }, []);

  return (
    <Float speed={1.5} rotationIntensity={0.4} floatIntensity={1}>
      <Points positions={particles} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          color="#a78bfa"          // violet-indigo
          size={0.08}
          sizeAttenuation
          depthWrite={false}
        />
      </Points>
    </Float>
  );
}

export default function ThreeBackground() {
  return (
    <div 
      className="
        absolute inset-0 -z-10 
        bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950
      "
    >
      <Canvas camera={{ position: [0, 0, 10], fov: 60 }}>
        <ambientLight intensity={0.5} />
        <pointLight
          position={[5, 5, 5]}
          intensity={1.2}
          color="#6366f1"         // indigo-violet light
        />
        <Stars />
      </Canvas>
    </div>
  );
}