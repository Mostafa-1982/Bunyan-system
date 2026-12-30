import * as THREE from 'three';
import {
  BimElement,
  BimFloorLayer,
  BuildingCategory,
  DrawingAnalysisReport,
} from './types';
import {
  detectBuildingCategory,
  generateBimForCategory,
  CategoryGenerationOptions,
} from './BimBuildingGenerator';
import {
  createBimMaterials,
  buildBimMeshes,
  disposeSceneGroup,
} from './BimModelGenerator';

export interface RegisteredFloorLayer {
  id: string;
  label: string;
  group: THREE.Group;
  visible: boolean;
  elementCount: number;
}

const LAYER_ORDER: Record<string, number> = {
  foundations: 1,
  ground_floor: 2,
  first_floor: 3,
  upper_floors: 4,
  warehouse_structure: 5,
  warehouse_roof: 6,
  boundary_wall: 7,
  guard_room: 8,
  roof: 9,
};

/**
 * Resolves the semantic floor/functional layer ID and Arabic label for any BIM element.
 */
export function resolveElementFloorLayer(
  el: BimElement,
  buildingCategory?: BuildingCategory
): { id: string; label: string } {
  if (el.floorLayerId && el.floorLayerLabel) {
    return { id: el.floorLayerId, label: el.floorLayerLabel };
  }

  // Foundations, pedestals, and tie beams
  if (
    el.category === 'foundation' ||
    el.category === 'pedestal' ||
    el.category === 'tie_beam' ||
    el.level === 'foundation'
  ) {
    return {
      id: 'foundations',
      label:
        buildingCategory === 'BOUNDARY_WALL_GUARD'
          ? 'الأساسات والقواعد الشريطية'
          : 'الأساسات والرقاب',
    };
  }

  // Boundary Wall elements
  if (el.id.startsWith('BW-')) {
    return { id: 'boundary_wall', label: 'هيكل السور الخارجي' };
  }

  // Guard Room elements
  if (el.id.startsWith('GRD-')) {
    return { id: 'guard_room', label: 'غرفة الحارس والملحقات' };
  }

  // Warehouse elements
  if (buildingCategory === 'WAREHOUSE' || el.id.startsWith('WH-')) {
    if (el.level === 'roof' || el.id.includes('ROOF') || el.id.includes('RAFTER') || el.id.includes('EAVE')) {
      return { id: 'warehouse_roof', label: 'سقف الشبرة والرافتر' };
    }
    return { id: 'warehouse_structure', label: 'هيكل المستودع والأعمدة' };
  }

  // Standard building floors
  if (el.level === 'ground') {
    return { id: 'ground_floor', label: 'الطابق الأرضي' };
  }
  if (el.level === 'level1') {
    return { id: 'first_floor', label: 'الطابق الأول' };
  }
  if (el.level === 'roof') {
    return { id: 'roof', label: 'سقف السطح' };
  }

  return { id: 'upper_floors', label: 'الأدوار المتكررة' };
}

/**
 * Stamps semantic floorLayerId & floorLayerLabel on all elements and returns ordered BimFloorLayer descriptors.
 */
export function assignFloorLayersToElements(
  elements: BimElement[],
  buildingCategory?: BuildingCategory
): { elements: BimElement[]; floorLayers: BimFloorLayer[] } {
  const layerStats = new Map<string, { id: string; label: string; count: number; minElev: number }>();

  const tagged = elements.map((el) => {
    const resolved = resolveElementFloorLayer(el, buildingCategory);
    const existing = layerStats.get(resolved.id);
    if (existing) {
      existing.count += 1;
      existing.minElev = Math.min(existing.minElev, el.levelElevation);
    } else {
      layerStats.set(resolved.id, {
        id: resolved.id,
        label: resolved.label,
        count: 1,
        minElev: el.levelElevation,
      });
    }
    return {
      ...el,
      floorLayerId: resolved.id,
      floorLayerLabel: resolved.label,
    };
  });

  const floorLayers: BimFloorLayer[] = Array.from(layerStats.values())
    .sort((a, b) => (LAYER_ORDER[a.id] ?? 50) - (LAYER_ORDER[b.id] ?? 50))
    .map((entry) => ({
      id: entry.id,
      label: entry.label,
      elementCount: entry.count,
      elevation: Number(entry.minElev.toFixed(2)),
    }));

  return { elements: tagged, floorLayers };
}

/**
 * Safely clears all existing BIM element meshes, floor layer groups, and grid groups from a Three.js scene.
 */
export function clearBimSceneModel(
  scene: THREE.Scene,
  meshMap: Map<string, THREE.Mesh | THREE.Group>,
  elementMap: Map<string, BimElement>,
  floorLayerGroups?: Map<string, THREE.Group>,
  gridsGroup?: THREE.Group | null
) {
  const disposeClonedMaterial = (mat: THREE.Material | THREE.Material[] | undefined) => {
    if (!mat) return;
    if (Array.isArray(mat)) {
      mat.forEach((mm) => {
        if (mm?.userData?.__clonedForLayer) {
          mm.dispose();
        }
      });
    } else if (mat.userData?.__clonedForLayer) {
      mat.dispose();
    }
  };

  meshMap.forEach((obj) => {
    if (obj.parent) {
      obj.parent.remove(obj);
    } else {
      scene.remove(obj);
    }
    obj.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      disposeClonedMaterial(m.material);
      if (m.userData?.originalMaterial) {
        disposeClonedMaterial(m.userData.originalMaterial as THREE.Material | THREE.Material[]);
        delete m.userData.originalMaterial;
      }
    });
  });
  meshMap.clear();
  elementMap.clear();

  if (floorLayerGroups) {
    floorLayerGroups.forEach((grp) => {
      disposeSceneGroup(scene, grp);
    });
    floorLayerGroups.clear();
  }

  if (gridsGroup) {
    disposeSceneGroup(scene, gridsGroup);
  }
}

/**
 * Dynamic BIM Module orchestrating clean model clearing, category detection,
 * engineering element generation, and per-floor Three.js layer registration.
 */
export class BimModule {
  private scene: THREE.Scene;
  private materials: ReturnType<typeof createBimMaterials>;
  private floorLayers = new Map<string, RegisteredFloorLayer>();
  private meshMap = new Map<string, THREE.Mesh | THREE.Group>();
  private elementMap = new Map<string, BimElement>();
  private lastReport: DrawingAnalysisReport | null = null;
  private lastElements: BimElement[] = [];

  constructor(scene: THREE.Scene, materials?: ReturnType<typeof createBimMaterials>) {
    this.scene = scene;
    this.materials = materials || createBimMaterials();
  }

  /**
   * 1. مسح المجسم السابق عند الانتقال لمشروع جديد وتنظيف كافة الطبقات والذاكرة
   */
  public clearCurrentModel(): void {
    const groupsOnly = new Map<string, THREE.Group>();
    this.floorLayers.forEach((layer, id) => {
      groupsOnly.set(id, layer.group);
    });
    clearBimSceneModel(this.scene, this.meshMap, this.elementMap, groupsOnly, null);
    this.floorLayers.clear();
    this.lastElements = [];
    this.lastReport = null;
  }

  /**
   * تسجيل طبقة إنشائية أو معمارية مستقلة في المشهد (قواعد / سور / غرفة حارس / أدوار)
   */
  public registerFloorLayer(id: string, label: string, group: THREE.Group, elementCount?: number): void {
    group.name = `floor_layer_${id}`;
    group.userData = { ...group.userData, floorLayerId: id, floorLayerLabel: label };
    if (!group.parent) {
      this.scene.add(group);
    }
    this.floorLayers.set(id, {
      id,
      label,
      group,
      visible: true,
      elementCount: elementCount ?? group.children.length,
    });
  }

  public setFloorLayerVisibility(layerId: string, visible: boolean): void {
    const entry = this.floorLayers.get(layerId);
    if (entry) {
      entry.visible = visible;
      entry.group.visible = visible;
    }
  }

  public getFloorLayers(): RegisteredFloorLayer[] {
    return Array.from(this.floorLayers.values());
  }

  public getElements(): BimElement[] {
    return this.lastElements;
  }

  public getReport(): DrawingAnalysisReport | null {
    return this.lastReport;
  }

  /**
   * بناء النموذج الديناميكي الكامل وتفريغ النموذج السابق تلقائياً حسب تصنيف المشروع
   */
  public buildDynamicBimModel(projectData: {
    id?: string;
    name?: string;
    nameEn?: string;
    description?: string;
    type?: string;
    floors?: number;
    lengthM?: number;
    widthM?: number;
    storeyHeightM?: number;
  }): {
    category: BuildingCategory;
    elements: BimElement[];
    report: DrawingAnalysisReport;
    floorLayers: RegisteredFloorLayer[];
  } {
    // 1. مسح المجسم السابق عند الانتقال لمشروع جديد
    this.clearCurrentModel();

    // 2. تحديد تصنيف المبنى تلقائياً
    const category = detectBuildingCategory(projectData);

    const opts: CategoryGenerationOptions = {
      fileName: projectData.name || projectData.id || category,
      sourceType: 'project_params',
      projectId: projectData.id,
      projectName: projectData.name,
      lengthM: projectData.lengthM,
      widthM: projectData.widthM,
      floorCount: projectData.floors,
      storeyHeightM: projectData.storeyHeightM,
      hasReliableScale: true,
      verifiedStatus: 'estimated',
      provenance: 'inferred_parametric',
    };

    const generated = generateBimForCategory(category, opts);
    const { elements: layeredElements, floorLayers: layerDescriptors } = assignFloorLayersToElements(
      generated.elements,
      category
    );

    const { meshMap, elementMap } = buildBimMeshes(
      this.scene,
      layeredElements,
      this.materials,
      true
    );
    this.meshMap = meshMap;
    this.elementMap = elementMap;

    // Group generated meshes into clean per-layer THREE.Group containers and register each layer
    layerDescriptors.forEach((desc) => {
      const layerGroup = new THREE.Group();
      const layerElements = layeredElements.filter((el) => el.floorLayerId === desc.id);
      layerElements.forEach((el) => {
        const obj = meshMap.get(el.id);
        if (obj) {
          layerGroup.add(obj);
        }
      });
      this.registerFloorLayer(desc.id, desc.label, layerGroup, layerElements.length);
    });

    const enrichedReport: DrawingAnalysisReport = {
      ...generated.report,
      floorLayers: layerDescriptors,
    };

    this.lastElements = layeredElements;
    this.lastReport = enrichedReport;

    return {
      category,
      elements: layeredElements,
      report: enrichedReport,
      floorLayers: this.getFloorLayers(),
    };
  }
}
