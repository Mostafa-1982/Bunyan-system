import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface Parcel3DVertex {
  label: string;
  x: number; // meters East relative to centroid
  y: number; // meters North relative to centroid
}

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
  polygonVertices?: Parcel3DVertex[] | null;
}

/**
 * Interactive 3D Digital Twin Land Parcel Scene (Deep Navy #040914 / Rose Red #F43F5E / Turquoise #22D3EE).
 * Renders the EXACT real imported survey polygon (if provided) with corner beacons and proportional setback envelope;
 * otherwise displays rectangular parcel bounds & setbacks without inventing architecture.
 */
export const DigitalTwin3DScene: React.FC<DigitalTwin3DSceneProps> = ({
  plotLengthM,
  plotWidthM,
  setbacks,
  showBuildEnvelope = false,
  envelopeHeightM = 7.0,
  polygonVertices = null,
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
    scene.fog = new THREE.FogExp2(0x040914, 0.0055);

    const hasRealPolygon = Array.isArray(polygonVertices) && polygonVertices.length >= 3;

    const L = hasRealPolygon
      ? Math.max(
          10,
          Math.max(...polygonVertices.map((v) => v.x)) -
            Math.min(...polygonVertices.map((v) => v.x))
        )
      : Math.max(10, Math.min(200, plotLengthM || 30));
    const W = hasRealPolygon
      ? Math.max(
          10,
          Math.max(...polygonVertices.map((v) => v.y)) -
            Math.min(...polygonVertices.map((v) => v.y))
        )
      : Math.max(10, Math.min(200, plotWidthM || 25));
    const maxDim = Math.max(L, W);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 800);
    camera.position.set(maxDim * 1.15, maxDim * 0.9, maxDim * 1.25);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.target.set(0, 0, 0);
    controls.update();

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.78));
    const dirLight = new THREE.DirectionalLight(0x22d3ee, 1.0);
    dirLight.position.set(maxDim, maxDim * 1.6, maxDim * 0.8);
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0xf43f5e, 0.55);
    rimLight.position.set(-maxDim, maxDim * 0.8, -maxDim);
    scene.add(rimLight);

    // Base measurement grid
    const gridSize = Math.ceil(maxDim * 2.4);
    const grid = new THREE.GridHelper(
      gridSize,
      Math.min(48, Math.max(14, Math.round(gridSize / 2))),
      0x22d3ee,
      0x1e2e4a
    );
    grid.position.y = -0.04;
    scene.add(grid);

    const beaconGeo = new THREE.CylinderGeometry(
      Math.max(0.25, maxDim * 0.008),
      Math.max(0.25, maxDim * 0.008),
      Math.max(0.9, maxDim * 0.025),
      16
    );
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.6,
    });

    if (hasRealPolygon && polygonVertices) {
      // Real imported survey polygon in XZ plane (Three.js z = -localY so North points -Z)
      const shape = new THREE.Shape();
      polygonVertices.forEach((v, idx) => {
        if (idx === 0) shape.moveTo(v.x, v.y);
        else shape.lineTo(v.x, v.y);
      });
      shape.closePath();

      const slabGeo = new THREE.ShapeGeometry(shape);
      const slabMat = new THREE.MeshStandardMaterial({
        color: 0x0a1324,
        roughness: 0.88,
        metalness: 0.12,
        side: THREE.DoubleSide,
      });
      const slabMesh = new THREE.Mesh(slabGeo, slabMat);
      slabMesh.rotation.x = -Math.PI / 2;
      scene.add(slabMesh);

      // Glowing Rose Red perimeter outline
      const borderPts = polygonVertices.map((v) => new THREE.Vector3(v.x, 0.12, -v.y));
      borderPts.push(borderPts[0].clone());
      scene.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(borderPts),
          new THREE.LineBasicMaterial({ color: 0xf43f5e })
        )
      );

      // Survey corner beacons at every real vertex
      polygonVertices.forEach((v) => {
        const m = new THREE.Mesh(beaconGeo, beaconMat);
        m.position.set(v.x, Math.max(0.45, maxDim * 0.0125), -v.y);
        scene.add(m);
      });

      // Setback dashed polygon (approximate proportional radial inset based on avg setback)
      const avgSetback = (setbacks.front + setbacks.rear + setbacks.sideLeft + setbacks.sideRight) / 4;
      const scaleFactor = Math.max(0.25, Math.min(0.96, 1 - (avgSetback * 2) / Math.max(6, Math.min(L, W))));

      const sbPts = polygonVertices.map(
        (v) => new THREE.Vector3(v.x * scaleFactor, 0.18, -v.y * scaleFactor)
      );
      sbPts.push(sbPts[0].clone());
      const sbLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(sbPts),
        new THREE.LineDashedMaterial({ color: 0x22d3ee, dashSize: Math.max(0.8, maxDim * 0.02), gapSize: Math.max(0.4, maxDim * 0.01) })
      );
      sbLine.computeLineDistances();
      scene.add(sbLine);

      // Optional translucent buildable volume extruded from the real setback polygon
      if (showBuildEnvelope) {
        const envShape = new THREE.Shape();
        polygonVertices.forEach((v, idx) => {
          const sx = v.x * scaleFactor;
          const sy = v.y * scaleFactor;
          if (idx === 0) envShape.moveTo(sx, sy);
          else envShape.lineTo(sx, sy);
        });
        envShape.closePath();

        const h = Math.max(3, Math.min(60, envelopeHeightM));
        const extGeo = new THREE.ExtrudeGeometry(envShape, { depth: h, bevelEnabled: false });
        const extMat = new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
        });
        const extMesh = new THREE.Mesh(extGeo, extMat);
        extMesh.rotation.x = -Math.PI / 2;
        scene.add(extMesh);

        const edges = new THREE.EdgesGeometry(extGeo);
        const edgeLine = new THREE.LineSegments(
          edges,
          new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.65 })
        );
        edgeLine.rotation.x = -Math.PI / 2;
        scene.add(edgeLine);
      }
    } else {
      // Standard rectangular parcel fallback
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

      const borderPoints = [
        new THREE.Vector3(-L / 2, 0.08, -W / 2),
        new THREE.Vector3(L / 2, 0.08, -W / 2),
        new THREE.Vector3(L / 2, 0.08, W / 2),
        new THREE.Vector3(-L / 2, 0.08, W / 2),
        new THREE.Vector3(-L / 2, 0.08, -W / 2),
      ];
      scene.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(borderPoints),
          new THREE.LineBasicMaterial({ color: 0xf43f5e })
        )
      );

      borderPoints.slice(0, 4).forEach((pt) => {
        const m = new THREE.Mesh(beaconGeo, beaconMat);
        m.position.set(pt.x, Math.max(0.45, maxDim * 0.0125), pt.z);
        scene.add(m);
      });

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
  }, [
    plotLengthM,
    plotWidthM,
    setbacks.front,
    setbacks.rear,
    setbacks.sideLeft,
    setbacks.sideRight,
    showBuildEnvelope,
    envelopeHeightM,
    polygonVertices,
  ]);

  return <div ref={mountRef} className="w-full h-full min-h-[340px] cursor-grab active:cursor-grabbing" />;
};
