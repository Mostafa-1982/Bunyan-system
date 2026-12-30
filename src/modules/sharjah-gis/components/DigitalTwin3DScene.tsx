import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

interface DigitalTwin3DSceneProps {
  plotLengthM: number;
  plotWidthM: number;
  setbacks: {
    front: number;
    rear: number;
    sideLeft: number;
    sideRight: number;
  };
  plotNumber?: string;
  showBuildEnvelope?: boolean;
  envelopeHeightM?: number;
}

/**
 * Interactive 3D Digital Twin Land Parcel Scene (Deep Navy #040914 / Rose Red #F43F5E / Turquoise #22D3EE).
 * Displays the parcel boundary, setbacks zone, and optional transparent buildable envelope ONLY when dimensions are provided.
 * Never invents or guesses building architecture from project text.
 */
export const DigitalTwin3DScene: React.FC<DigitalTwin3DSceneProps> = ({
  plotLengthM,
  plotWidthM,
  setbacks,
  showBuildEnvelope = false,
  envelopeHeightM = 7.0,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 360;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040914);
    scene.fog = new THREE.FogExp2(0x040914, 0.008);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 400);
    const L = Math.max(10, Math.min(200, plotLengthM || 30));
    const W = Math.max(10, Math.min(200, plotWidthM || 25));
    const maxDim = Math.max(L, W);

    camera.position.set(maxDim * 1.15, maxDim * 0.9, maxDim * 1.25);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.target.set(0, 0, 0);
    controls.update();

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const dirLight = new THREE.DirectionalLight(0x22d3ee, 1.0);
    dirLight.position.set(maxDim, maxDim * 1.6, maxDim * 0.8);
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0xf43f5e, 0.55);
    rimLight.position.set(-maxDim, maxDim * 0.8, -maxDim);
    scene.add(rimLight);

    // Base measurement grid
    const gridSize = Math.ceil(maxDim * 2.2);
    const grid = new THREE.GridHelper(gridSize, Math.min(44, Math.max(14, Math.round(gridSize / 2))), 0x22d3ee, 0x1e2e4a);
    grid.position.y = -0.02;
    scene.add(grid);

    // Parcel ground slab
    const parcelGeo = new THREE.PlaneGeometry(L, W);
    const parcelMat = new THREE.MeshStandardMaterial({
      color: 0x0a1324,
      roughness: 0.9,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const parcelMesh = new THREE.Mesh(parcelGeo, parcelMat);
    parcelMesh.rotation.x = -Math.PI / 2;
    scene.add(parcelMesh);

    // Parcel boundary glowing outline (Rose Red #F43F5E)
    const borderPoints = [
      new THREE.Vector3(-L / 2, 0.08, -W / 2),
      new THREE.Vector3(L / 2, 0.08, -W / 2),
      new THREE.Vector3(L / 2, 0.08, W / 2),
      new THREE.Vector3(-L / 2, 0.08, W / 2),
      new THREE.Vector3(-L / 2, 0.08, -W / 2),
    ];
    const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPoints);
    const borderLine = new THREE.Line(
      borderGeo,
      new THREE.LineBasicMaterial({ color: 0xf43f5e, linewidth: 2 })
    );
    scene.add(borderLine);

    // Corner survey beacons
    const beaconGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.9, 16);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.55,
    });
    borderPoints.slice(0, 4).forEach((pt) => {
      const m = new THREE.Mesh(beaconGeo, beaconMat);
      m.position.set(pt.x, 0.45, pt.z);
      scene.add(m);
    });

    // Setbacks inner zone (Turquoise #22D3EE)
    const innerL = Math.max(2, L - setbacks.sideLeft - setbacks.sideRight);
    const innerW = Math.max(2, W - setbacks.front - setbacks.rear);
    const centerX = (setbacks.sideLeft - setbacks.sideRight) / 2;
    const centerZ = (setbacks.front - setbacks.rear) / 2;

    const sbPoints = [
      new THREE.Vector3(centerX - innerL / 2, 0.14, centerZ - innerW / 2),
      new THREE.Vector3(centerX + innerL / 2, 0.14, centerZ - innerW / 2),
      new THREE.Vector3(centerX + innerL / 2, 0.14, centerZ + innerW / 2),
      new THREE.Vector3(centerX - innerL / 2, 0.14, centerZ + innerW / 2),
      new THREE.Vector3(centerX - innerL / 2, 0.14, centerZ - innerW / 2),
    ];
    const sbLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(sbPoints),
      new THREE.LineDashedMaterial({ color: 0x22d3ee, dashSize: 0.9, gapSize: 0.45 })
    );
    sbLine.computeLineDistances();
    scene.add(sbLine);

    // Optional buildable volume wireframe box (only when toggled explicitly by user)
    if (showBuildEnvelope) {
      const h = Math.max(3, Math.min(40, envelopeHeightM));
      const boxGeo = new THREE.BoxGeometry(innerL, h, innerW);
      const boxMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      });
      const boxMesh = new THREE.Mesh(boxGeo, boxMat);
      boxMesh.position.set(centerX, h / 2, centerZ);
      scene.add(boxMesh);

      const edges = new THREE.EdgesGeometry(boxGeo);
      const edgeLine = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.65 })
      );
      edgeLine.position.set(centerX, h / 2, centerZ);
      scene.add(edgeLine);
    }

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      renderer.dispose();
    };
  }, [plotLengthM, plotWidthM, setbacks.front, setbacks.rear, setbacks.sideLeft, setbacks.sideRight, showBuildEnvelope, envelopeHeightM]);

  return <div ref={mountRef} className="w-full h-full min-h-[340px] cursor-grab active:cursor-grabbing" />;
};
