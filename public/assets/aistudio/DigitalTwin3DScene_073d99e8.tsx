import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Box, ChevronDown, ChevronUp, Compass, Layers, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { LocationResult } from '../types';

export type TwinCameraPreset = 'iso' | 'top' | 'street';

interface DigitalTwin3DSceneProps {
  activeResult: LocationResult | null;
  language: 'ar' | 'en';
  zoningCategory?: string;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

function createSurveyGridTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#071124';
  ctx.fillRect(0, 0, size, size);

  // Subtle cadastral micro-grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
  ctx.lineWidth = 1;
  const minor = size / 32;
  for (let i = 0; i <= 32; i++) {
    const p = i * minor;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major survey grid lines
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
  ctx.lineWidth = 2;
  const major = size / 8;
  for (let i = 0; i <= 8; i++) {
    const p = i * major;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Gold crosshairs at major intersections
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 2;
  for (let x = 1; x < 8; x++) {
    for (let y = 1; y < 8; y++) {
      const cx = x * major;
      const cy = y * major;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx, cy + 8);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createFacadeTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = w;
  emCanvas.height = h;
  const eCtx = emCanvas.getContext('2d')!;

  // Base architectural aluminum / deep glass slate
  aCtx.fillStyle = '#0c1f3d';
  aCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#383838'; // glossy curtain wall base
  rCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  const cols = 8;
  const rows = 12;
  const cw = w / cols;
  const ch = h / rows;

  // Deterministic pseudo-random helper so lights look curated
  const seeded = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + 6;
      const y = r * ch + 5;
      const pw = cw - 12;
      const ph = ch - 10;

      const s = seeded(r * 17 + c * 31);
      // Glass pane tone
      aCtx.fillStyle = s > 0.45 ? '#153a6b' : '#102d54';
      aCtx.fillRect(x, y, pw, ph);

      // Roughness for glass pane (smooth)
      rCtx.fillStyle = '#242424';
      rCtx.fillRect(x, y, pw, ph);

      // Subtle architectural interior illumination
      if (s > 0.68) {
        eCtx.fillStyle = s > 0.87 ? 'rgba(245, 184, 65, 0.72)' : 'rgba(56, 189, 248, 0.55)';
        eCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);
      }

      // Horizontal mullion cap
      aCtx.fillStyle = '#1f3656';
      aCtx.fillRect(c * cw, r * ch, cw, 3);
      rCtx.fillStyle = '#b0b0b0';
      rCtx.fillRect(c * cw, r * ch, cw, 3);
    }
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = Math.min(8, maxAniso);

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.anisotropy = Math.min(4, maxAniso);

  const emissive = new THREE.CanvasTexture(emCanvas);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = THREE.RepeatWrapping;
  emissive.wrapT = THREE.RepeatWrapping;
  emissive.anisotropy = Math.min(4, maxAniso);

  return { albedo, roughness, emissive };
}

function createConcreteTexture(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  aCtx.fillStyle = '#23324b';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#cfcfcf';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = (Math.sin(i * 45.23) * 0.5 + 0.5) * size;
    const y = (Math.cos(i * 91.17) * 0.5 + 0.5) * size;
    const sz = 2 + (i % 6);
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.16)';
    aCtx.fillRect(x, y, sz, sz);
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(230,230,230,0.2)' : 'rgba(150,150,150,0.2)';
    rCtx.fillRect(x, y, sz, sz);
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = Math.min(4, maxAniso);

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.anisotropy = Math.min(4, maxAniso);

  return { albedo, roughness };
}

function computeBearingRadians(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const dLon = (lng2 - lng1) * rad;
  const y = Math.sin(dLon) * Math.cos(lat2 * rad);
  const x =
    Math.cos(lat1 * rad) * Math.sin(lat2 * rad) -
    Math.sin(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos(dLon);
  return Math.atan2(y, x);
}

export const DigitalTwin3DScene: React.FC<DigitalTwin3DSceneProps> = ({
  activeResult,
  language,
  zoningCategory = '',
  isExpanded = false,
  onToggleExpand,
}) => {
  const isAr = language === 'ar';
  const mountRef = useRef<HTMLDivElement>(null);
  const [cameraPreset, setCameraPreset] = useState<TwinCameraPreset>('iso');
  const [showWireframe, setShowWireframe] = useState(true);
  const [showContext, setShowContext] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const sceneApiRef = useRef<{
    setCameraPreset: (preset: TwinCameraPreset) => void;
    setWireframeVisible: (v: boolean) => void;
    setContextVisible: (v: boolean) => void;
    resetView: () => void;
  } | null>(null);

  const plotType = useMemo<'villa' | 'industrial' | 'tower'>(() => {
    const z = zoningCategory.toLowerCase();
    if (z.includes('سكني') && (z.includes('فلل') || z.includes('خاص'))) return 'villa';
    if (z.includes('villa') || z.includes('residential')) return 'villa';
    if (z.includes('صناعي') || z.includes('industrial')) return 'industrial';
    return 'tower';
  }, [zoningCategory]);

  const refBearing = useMemo(() => {
    const ref = activeResult?.municipalityReference?.reference;
    if (!activeResult || !ref) return null;
    return computeBearingRadians(activeResult.lat, activeResult.lng, ref.latitude, ref.longitude);
  }, [activeResult]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 240);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const gl = renderer.getContext();
    let isSoftwareGl = false;
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '');
      isSoftwareGl = /swiftshader|llvmpipe|software|mesa offscreen/i.test(rendererStr);
    } catch {
      isSoftwareGl = false;
    }

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Scene & Horizon-matched Atmosphere
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040914);
    scene.fog = new THREE.FogExp2(0x040914, 0.02);

    // Procedural Studio IBL Environment (RoomEnvironment + PMREMGenerator — zero external HDR URLs)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Camera
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
    camera.position.set(14, 11.5, 16);

    // OrbitControls with damping
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 7;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.target.set(0, 3.0, 0);
    controls.update();

    // Three-point studio / architectural night lighting
    const hemiLight = new THREE.HemisphereLight(0x7cc4ff, 0x101c30, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe7c2, 2.2);
    keyLight.position.set(16, 26, 14);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 4;
      keyLight.shadow.camera.far = 70;
      const d = 16;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.03;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.35);
    rimLight.position.set(-14, 12, -16);
    scene.add(rimLight);

    // Track disposable resources cleanly
    const disposables: { dispose: () => void }[] = [envTarget];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposables.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposables.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      disposables.push(t);
      return t;
    };

    // Procedural Textures
    const gridTex = trackTex(createSurveyGridTexture(maxAniso));
    const facade = createFacadeTextures(maxAniso);
    trackTex(facade.albedo);
    trackTex(facade.roughness);
    trackTex(facade.emissive);
    const concrete = createConcreteTexture(maxAniso);
    trackTex(concrete.albedo);
    trackTex(concrete.roughness);

    // Survey Ground Plane
    const groundGeo = trackGeo(new THREE.PlaneGeometry(110, 110));
    const groundMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: gridTex,
        roughness: 0.85,
        metalness: 0.15,
      })
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Shared Materials
    const plinthMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: concrete.albedo,
        roughnessMap: concrete.roughness,
        roughness: 1.0,
        metalness: 0.12,
      })
    );
    const facadeMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: facade.albedo,
        roughnessMap: facade.roughness,
        roughness: 1.0,
        metalness: 0.65,
        emissive: new THREE.Color(0x38bdf8),
        emissiveMap: facade.emissive,
        emissiveIntensity: 0.55,
      })
    );
    const trimCyanMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.7,
      })
    );
    const goldAccentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.55,
        roughness: 0.3,
        metalness: 0.85,
      })
    );
    const wireMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
      })
    );
    const contextMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f2544,
        roughness: 0.6,
        metalness: 0.25,
        transparent: true,
        opacity: 0.55,
      })
    );
    const contextEdgeMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
      })
    );

    const wireframeGroup = new THREE.Group();
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);
    scene.add(wireframeGroup);

    // 1) Survey Parcel Plinth & Setback Apron
    const basePlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.6, 0.26, 8.6)), plinthMat);
    basePlinth.position.y = 0.13;
    basePlinth.receiveShadow = true;
    basePlinth.castShadow = true;
    heroGroup.add(basePlinth);

    const setbackPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.12, 6.8)), plinthMat);
    setbackPad.position.y = 0.32;
    setbackPad.receiveShadow = true;
    heroGroup.add(setbackPad);

    // Gold/Cyan Cadastral Boundary Frame + Corner Stakes
    const borderEdges = trackGeo(new THREE.EdgesGeometry(trackGeo(new THREE.BoxGeometry(8.7, 0.08, 8.7))));
    const borderLine = new THREE.LineSegments(
      borderEdges,
      trackMat(new THREE.LineBasicMaterial({ color: 0xf59e0b }))
    );
    borderLine.position.y = 0.29;
    heroGroup.add(borderLine);

    const stakeGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 0.85, 8));
    const capGeo = trackGeo(new THREE.OctahedronGeometry(0.13, 0));
    const corners: [number, number][] = [
      [-4.2, -4.2],
      [4.2, -4.2],
      [4.2, 4.2],
      [-4.2, 4.2],
    ];
    for (const [cx, cz] of corners) {
      const stake = new THREE.Mesh(stakeGeo, goldAccentMat);
      stake.position.set(cx, 0.56, cz);
      heroGroup.add(stake);
      const cap = new THREE.Mesh(capGeo, trimCyanMat);
      cap.position.set(cx, 1.05, cz);
      heroGroup.add(cap);
    }

    // 2) Composite Architectural BIM Massing (driven by zoning type)
    const addWithEdges = (mesh: THREE.Mesh, geo: THREE.BufferGeometry, px: number, py: number, pz: number) => {
      mesh.position.set(px, py, pz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      heroGroup.add(mesh);

      const edges = new THREE.LineSegments(trackGeo(new THREE.EdgesGeometry(geo, 18)), wireMat);
      edges.position.set(px, py, pz);
      wireframeGroup.add(edges);
    };

    if (plotType === 'villa') {
      const groundFloorGeo = trackGeo(new THREE.BoxGeometry(4.8, 1.45, 4.2));
      addWithEdges(new THREE.Mesh(groundFloorGeo, facadeMat), groundFloorGeo, 0, 1.1, 0);

      const upperGeo = trackGeo(new THREE.BoxGeometry(3.8, 1.35, 3.2));
      addWithEdges(new THREE.Mesh(upperGeo, facadeMat), upperGeo, -0.3, 2.5, -0.25);

      const overhangGeo = trackGeo(new THREE.BoxGeometry(4.4, 0.16, 3.9));
      addWithEdges(new THREE.Mesh(overhangGeo, plinthMat), overhangGeo, -0.3, 3.25, -0.25);

      const pergolaGeo = trackGeo(new THREE.BoxGeometry(2.0, 0.1, 1.8));
      addWithEdges(new THREE.Mesh(pergolaGeo, goldAccentMat), pergolaGeo, 1.3, 1.9, 1.0);
    } else if (plotType === 'industrial') {
      const hallGeo = trackGeo(new THREE.BoxGeometry(5.6, 2.6, 4.6));
      addWithEdges(new THREE.Mesh(hallGeo, plinthMat), hallGeo, 0, 1.68, 0);

      const officeGeo = trackGeo(new THREE.BoxGeometry(2.1, 1.8, 1.8));
      addWithEdges(new THREE.Mesh(officeGeo, facadeMat), officeGeo, 1.9, 1.28, 2.0);

      const roofBandGeo = trackGeo(new THREE.BoxGeometry(5.75, 0.14, 4.75));
      addWithEdges(new THREE.Mesh(roofBandGeo, trimCyanMat), roofBandGeo, 0, 3.04, 0);
    } else {
      // Multi-tier Sharjah Mixed-Use Tower BIM Massing
      const podiumGeo = trackGeo(new THREE.BoxGeometry(5.6, 1.35, 5.2));
      addWithEdges(new THREE.Mesh(podiumGeo, facadeMat), podiumGeo, 0, 1.05, 0);

      const podiumCrown = trackGeo(new THREE.BoxGeometry(5.82, 0.12, 5.42));
      addWithEdges(new THREE.Mesh(podiumCrown, goldAccentMat), podiumCrown, 0, 1.78, 0);

      const mainShaftGeo = trackGeo(new THREE.BoxGeometry(3.8, 4.4, 3.4));
      addWithEdges(new THREE.Mesh(mainShaftGeo, facadeMat), mainShaftGeo, 0, 4.04, -0.15);

      const midBeltGeo = trackGeo(new THREE.BoxGeometry(3.98, 0.14, 3.58));
      addWithEdges(new THREE.Mesh(midBeltGeo, trimCyanMat), midBeltGeo, 0, 4.2, -0.15);

      const upperTierGeo = trackGeo(new THREE.BoxGeometry(2.8, 2.5, 2.4));
      addWithEdges(new THREE.Mesh(upperTierGeo, facadeMat), upperTierGeo, -0.25, 7.5, -0.15);

      const mechCoreGeo = trackGeo(new THREE.BoxGeometry(1.5, 0.75, 1.35));
      addWithEdges(new THREE.Mesh(mechCoreGeo, plinthMat), mechCoreGeo, -0.25, 9.12, -0.15);

      const spireGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.16, 1.8, 8));
      const spire = new THREE.Mesh(spireGeo, goldAccentMat);
      spire.position.set(-0.25, 10.35, -0.15);
      heroGroup.add(spire);

      // Architectural fin ribs on tower face
      const finGeo = trackGeo(new THREE.BoxGeometry(0.09, 4.5, 0.24));
      for (const fx of [-1.2, -0.4, 0.4, 1.2]) {
        const fin = new THREE.Mesh(finGeo, goldAccentMat);
        fin.position.set(fx, 4.06, 1.62);
        heroGroup.add(fin);
      }
    }

    // 3) Spatial Bearing Vector to Linked Municipality HQ (when available)
    if (refBearing !== null) {
      const dirX = Math.sin(refBearing);
      const dirZ = -Math.cos(refBearing);
      const vecPts = [
        new THREE.Vector3(0, 0.45, 0),
        new THREE.Vector3(dirX * 11.5, 0.45, dirZ * 11.5),
      ];
      const vecGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(vecPts));
      const vecLine = new THREE.Line(
        vecGeo,
        trackMat(new THREE.LineBasicMaterial({ color: 0xf59e0b }))
      );
      heroGroup.add(vecLine);

      const beaconGeo = trackGeo(new THREE.ConeGeometry(0.32, 0.9, 6));
      const beacon = new THREE.Mesh(beaconGeo, trimCyanMat);
      beacon.position.set(dirX * 11.5, 0.9, dirZ * 11.5);
      heroGroup.add(beacon);
    }

    // 4) Context Surrounding Urban Block Massing
    const contextGroup = new THREE.Group();
    const blockSpecs: [number, number, number, number, number][] = [
      [-11, -9, 5.2, 3.8, 4.6],
      [11, -10, 5.8, 5.2, 5.0],
      [-12, 2, 4.8, 2.4, 6.0],
      [12, 3, 4.6, 3.1, 4.4],
      [-10, 11, 5.5, 2.8, 4.2],
      [10, 12, 5.0, 4.0, 5.0],
      [0, -13, 6.2, 4.5, 4.2],
      [0, 13.5, 5.4, 1.9, 4.0],
    ];
    for (const [bx, bz, bw, bh, bd] of blockSpecs) {
      const bGeo = trackGeo(new THREE.BoxGeometry(bw, bh, bd));
      const bMesh = new THREE.Mesh(bGeo, contextMat);
      bMesh.position.set(bx, bh / 2, bz);
      contextGroup.add(bMesh);
      const bEdges = new THREE.LineSegments(trackGeo(new THREE.EdgesGeometry(bGeo, 20)), contextEdgeMat);
      bEdges.position.set(bx, bh / 2, bz);
      contextGroup.add(bEdges);
    }
    scene.add(contextGroup);

    // Coalesced Rendering + Smooth Camera Preset Interpolation
    const targetCamPos = new THREE.Vector3().copy(camera.position);
    const targetLookAt = new THREE.Vector3().copy(controls.target);
    let isTransitioning = false;
    let rafId = 0;
    let disposed = false;

    const renderNow = () => {
      if (disposed) return;
      renderer.render(scene, camera);
    };

    const tick = () => {
      rafId = 0;
      if (disposed) return;

      let needsMore = false;
      if (isTransitioning) {
        camera.position.lerp(targetCamPos, 0.1);
        controls.target.lerp(targetLookAt, 0.1);
        if (
          camera.position.distanceTo(targetCamPos) < 0.05 &&
          controls.target.distanceTo(targetLookAt) < 0.05
        ) {
          camera.position.copy(targetCamPos);
          controls.target.copy(targetLookAt);
          isTransitioning = false;
        } else {
          needsMore = true;
        }
      }

      const moved = controls.update();
      renderNow();
      if (needsMore || (moved && !isSoftwareGl)) {
        requestRender();
      }
    };

    const requestRender = () => {
      if (disposed || rafId !== 0) return;
      rafId = requestAnimationFrame(tick);
    };

    const applyPreset = (preset: TwinCameraPreset) => {
      if (preset === 'top') {
        targetCamPos.set(0.1, 22, 0.1);
        targetLookAt.set(0, 1.5, 0);
      } else if (preset === 'street') {
        targetCamPos.set(11.5, 3.2, 11.5);
        targetLookAt.set(0, 3.2, 0);
      } else {
        targetCamPos.set(14, 11.5, 16);
        targetLookAt.set(0, 3.0, 0);
      }
      isTransitioning = true;
      requestRender();
    };

    controls.addEventListener('change', () => {
      requestRender();
    });
    controls.addEventListener('start', () => {
      isTransitioning = false;
    });

    sceneApiRef.current = {
      setCameraPreset: applyPreset,
      setWireframeVisible: (v: boolean) => {
        wireframeGroup.visible = v;
        requestRender();
      },
      setContextVisible: (v: boolean) => {
        contextGroup.visible = v;
        requestRender();
      },
      resetView: () => applyPreset('iso'),
    };

    // Apply initial toggles & render frame 1
    wireframeGroup.visible = showWireframe;
    contextGroup.visible = showContext;
    renderNow();

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 200);
      const h = Math.max(Math.floor(entry.contentRect.height), 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      if (rafId !== 0) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      for (const d of disposables) {
        try {
          d.dispose();
        } catch {
          // ignore
        }
      }
      renderer.dispose();
      sceneApiRef.current = null;
    };
  }, [plotType, refBearing]);

  useEffect(() => {
    sceneApiRef.current?.setWireframeVisible(showWireframe);
  }, [showWireframe]);

  useEffect(() => {
    sceneApiRef.current?.setContextVisible(showContext);
  }, [showContext]);

  const handlePreset = (p: TwinCameraPreset) => {
    setCameraPreset(p);
    sceneApiRef.current?.setCameraPreset(p);
  };

  if (webglError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#040914] text-slate-300 p-6 text-center gap-2">
        <Box className="w-10 h-10 text-cyan-400/70" />
        <p className="text-xs font-bold">
          {isAr
            ? 'متصفحك الحالي لا يدعم WebGL لعرض المجسم ثلاثي الأبعاد.'
            : 'WebGL is unavailable in this browser for the 3D scene.'}
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full select-none bg-[#040914]">
      {/* Isolated WebGL mount div */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Compact Collapsible Bottom Control Dock (solid translucent rgba, NO backdrop-filter over WebGL) */}
      <div
        className="absolute bottom-2.5 inset-x-2.5 z-20 flex flex-col items-end pointer-events-none"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div
          style={{ backgroundColor: 'rgba(5, 12, 27, 0.92)' }}
          className="pointer-events-auto border border-cyan-500/30 rounded-xl px-2.5 py-1.5 shadow-lg max-w-full flex flex-wrap items-center gap-1.5 text-[11px]"
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-cyan-300 hover:text-white font-mono font-bold cursor-pointer"
            title={isAr ? 'إظهار / إخفاء أدوات العرض' : 'Toggle 3D Controls'}
          >
            <Box className="w-3.5 h-3.5" />
            <span>BIM 3D</span>
            {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>

          {!dockCollapsed && (
            <>
              <div className="w-[1px] h-3.5 bg-cyan-500/25" />

              {(
                [
                  { id: 'iso', labelAr: 'منظور', labelEn: 'ISO' },
                  { id: 'top', labelAr: 'أفقي', labelEn: 'TOP' },
                  { id: 'street', labelAr: 'ميداني', labelEn: 'LOW' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePreset(preset.id)}
                  className={`px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                    cameraPreset === preset.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {isAr ? preset.labelAr : preset.labelEn}
                </button>
              ))}

              <div className="w-[1px] h-3.5 bg-cyan-500/25" />

              <button
                type="button"
                onClick={() => setShowWireframe((v) => !v)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                  showWireframe
                    ? 'bg-amber-500/25 text-amber-300 border border-amber-400/40'
                    : 'text-slate-300 hover:bg-slate-800 border border-transparent'
                }`}
                title={isAr ? 'خطوط هيكلية BIM' : 'BIM Edges'}
              >
                <Layers className="w-3 h-3" />
                <span className="hidden sm:inline">{isAr ? 'خطوط' : 'Edges'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowContext((v) => !v)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                  showContext
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                    : 'text-slate-300 hover:bg-slate-800 border border-transparent'
                }`}
                title={isAr ? 'الكتل المجاورة' : 'Context Blocks'}
              >
                <Compass className="w-3 h-3" />
                <span className="hidden sm:inline">{isAr ? 'محيط' : 'Blocks'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCameraPreset('iso');
                  sceneApiRef.current?.resetView();
                }}
                className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                title={isAr ? 'إعادة ضبط الكاميرا' : 'Reset Camera'}
              >
                <RotateCcw className="w-3 h-3" />
              </button>

              {onToggleExpand && (
                <button
                  type="button"
                  onClick={onToggleExpand}
                  className="p-1 rounded-md text-cyan-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                  title={isExpanded ? (isAr ? 'تصغير' : 'Collapse') : (isAr ? 'عرض موسع' : 'Expand 3D View')}
                >
                  {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
