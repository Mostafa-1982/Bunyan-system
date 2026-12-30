import {
  BimElement,
  BimElementProvenance,
  BimLevel,
  BimSourceType,
  BimVerificationStatus,
  BuildingCategory,
  BuildingTypology,
  DrawingAnalysisReport,
  ModelVerificationBadge,
} from './types';
import {
  applyOpeningDeductions,
  buildProvenanceBreakdown,
  buildReportCounts,
  classifyModelVerificationStatus,
} from './ifcParser';
import { buildCalibratedEnvelopeModel } from './cadPdfParser';

export type { BuildingCategory };

export const BUILDING_CATEGORY_LABELS: Record<
  BuildingCategory,
  { ar: string; en: string }
> = {
  VILLA: { ar: 'فيلا سكنية', en: 'Residential Villa' },
  BOUNDARY_WALL_GUARD: { ar: 'سور وغرفة حارس', en: 'Boundary Wall & Guard Room' },
  COMMERCIAL_BUILDING: { ar: 'بناية تجارية / متعددة الطوابق', en: 'Commercial Building' },
  WAREHOUSE: { ar: 'مستودع / شبرة صناعية', en: 'Warehouse / Industrial Shed' },
};

/**
 * يرجع تصنيفاً محايداً دون تخمين شكل أو ارتفاع المبنى من نصوص اسم المشروع أو وصفه.
 * يجب تحديد الأبعاد وعدد الطوابق حصرياً من ملف CAD / DXF / IFC / PDF مرفوع أو معايرة يدوية.
 */
export function detectBuildingCategory(_projectData: {
  name?: string;
  nameEn?: string;
  description?: string;
  type?: string;
  floors?: number;
}): BuildingCategory {
  return 'VILLA';
}

export interface CategoryGenerationOptions {
  fileName: string;
  sourceType?: BimSourceType;
  lengthM?: number;
  widthM?: number;
  floorCount?: number;
  storeyHeightM?: number;
  hasReliableScale?: boolean;
  scaleLabel?: string;
  verifiedStatus?: 'verified' | 'estimated' | 'needs_review';
  provenance?: BimElementProvenance;
  projectId?: string;
  projectName?: string;
  extractedNotes?: string[];
  includeGuardRoom?: boolean;
  wallHeightM?: number;
  gateWidthM?: number;
}

function finalizeCategoryReport(params: {
  elements: BimElement[];
  fileName: string;
  sourceType: BimSourceType;
  buildingCategory: BuildingCategory;
  typology: BuildingTypology;
  lengthM: number;
  widthM: number;
  floorCount: number;
  storeyHeightM: number;
  aboveGroundHeightM: number;
  foundationDepthM: number;
  levels: BimLevel[];
  xAxes: Array<{ tag: string; spacing: number; coord: number }>;
  zAxes: Array<{ tag: string; spacing: number; coord: number }>;
  hasReliableScale: boolean;
  scaleLabel: string;
  projectId?: string;
  projectName?: string;
  extractedNotes: string[];
  colSchedule: DrawingAnalysisReport['schedules']['columns'];
  footingSchedule: DrawingAnalysisReport['schedules']['foundations'];
  slabNote: string;
}): { elements: BimElement[]; report: DrawingAnalysisReport } {
  const deductedElements = applyOpeningDeductions(
    params.elements.map((el) => ({
      ...el,
      projectId: params.projectId ?? el.projectId,
    }))
  );
  const counts = buildReportCounts(deductedElements);
  const provenanceBreakdown = buildProvenanceBreakdown(deductedElements);
  const modelVerificationStatus: ModelVerificationBadge = classifyModelVerificationStatus(
    deductedElements,
    {
      hasReliableScale: params.hasReliableScale,
      requiresUserCalibration: !params.hasReliableScale,
    }
  );

  const labelAr = BUILDING_CATEGORY_LABELS[params.buildingCategory].ar;
  const totalHeight = Number((params.aboveGroundHeightM + params.foundationDepthM).toFixed(2));
  const tieLength = Number(
    deductedElements
      .filter((e) => e.category === 'tie_beam')
      .reduce((acc, e) => acc + e.dimensions.length, 0)
      .toFixed(1)
  );
  const beamCountPerFloor = Math.max(
    1,
    Math.round(
      deductedElements.filter((e) => e.category === 'beam').length /
        Math.max(1, params.floorCount)
    )
  );

  const report: DrawingAnalysisReport = {
    drawingTitle: `${params.projectName || params.fileName} — ${labelAr}`,
    drawingSheetCode: params.sourceType.toUpperCase(),
    sourceFile: params.fileName,
    analyzedAt: new Date().toLocaleDateString('ar-AE', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    projectId: params.projectId,
    projectName: params.projectName,
    sourceType: params.sourceType,
    modelVerificationStatus,
    buildingTypology: params.typology,
    buildingCategory: params.buildingCategory,
    storeysCount: params.floorCount,
    calibration: {
      hasReliableScale: params.hasReliableScale,
      scaleLabel: params.scaleLabel,
      metersPerUnit: 1,
      targetLengthM: params.lengthM,
      targetWidthM: params.widthM,
      floorCount: params.floorCount,
      storeyHeightM: params.storeyHeightM,
      requiresUserCalibration: !params.hasReliableScale,
    },
    extractionNotes: params.extractedNotes,
    overallDimensions: {
      length: params.lengthM,
      width: params.widthM,
      totalHeight,
      aboveGroundHeight: Number(params.aboveGroundHeightM.toFixed(2)),
      foundationDepth: params.foundationDepthM,
    },
    grids: {
      xAxes: params.xAxes,
      zAxes: params.zAxes,
    },
    levels: params.levels,
    schedules: {
      columns: params.colSchedule,
      foundations: params.footingSchedule,
      tieBeams: [
        {
          tag: 'TB Perimeter',
          section: '250 × 450 mm',
          lengthTotal: tieLength,
          rebar: '3 T16 Top + 3 T16 Bot',
        },
      ],
      beams: [
        {
          tag: params.buildingCategory === 'WAREHOUSE' ? 'Portal Rafters' : 'Roof/Floor Beams',
          section: params.buildingCategory === 'WAREHOUSE' ? 'IPE 360 / RC Tie' : '250 × 500 mm',
          countPerFloor: beamCountPerFloor,
          rebar: params.buildingCategory === 'WAREHOUSE' ? 'Steel Frame / RC Bond' : '3 T16 Top + 4 T16 Bot',
        },
      ],
      slabs: [
        {
          tag: 'Slabs',
          thickness: 0.18,
          rebarMesh: 'T12 @ 150mm',
          openingNote: params.slabNote,
        },
      ],
    },
    complianceScore: counts.realVerificationRatio,
    ...counts,
    provenanceBreakdown,
    issues: [
      {
        id: `ISS-CAT-${params.buildingCategory}`,
        type: 'unverified',
        title: `نموذج ${labelAr} بارامتري (بانتظار مطابقة المخطط الفعلي)`,
        description:
          'تم توليد هذا المجسم ثلاثي الأبعاد وفق فئة المشروع ومعطيات المساحة/GIS المسجلة؛ يلزم مراجعة واعتماد العناصر قبل الترحيل النهائي لـ BOQ.',
        severity: 'medium',
        resolved: false,
      },
    ],
    clarificationsNeeded: params.extractedNotes,
  };

  return { elements: deductedElements, report };
}

/**
 * Generates perimeter boundary wall piers, wall panels, strip footings/tie beams,
 * and South main entrance gate around a given plot rectangle centered at (0, 0).
 * Can be used standalone for BOUNDARY_WALL_GUARD or as an enclosure around compound villas.
 */
export function generatePerimeterBoundaryElements(opts: {
  plotLengthM: number;
  plotWidthM: number;
  wallHeightM?: number;
  gateWidthM?: number;
  fileName: string;
  sourceType: BimSourceType;
  status: BimVerificationStatus;
  provenance: BimElementProvenance;
  idPrefix?: string;
}): BimElement[] {
  const L = Math.max(10, Math.min(90, Number(opts.plotLengthM.toFixed(2))));
  const W = Math.max(10, Math.min(90, Number(opts.plotWidthM.toFixed(2))));
  const H = Math.max(1.8, Math.min(3.5, Number((opts.wallHeightM ?? 2.4).toFixed(2))));
  const gateW = Math.min(L * 0.35, Math.max(3.2, opts.gateWidthM ?? 4.2));
  const prefix = opts.idPrefix || 'BW';
  const confidence = opts.status === 'verified' ? 'confirmed' : 'inferred';
  const boqConfirmed = opts.status === 'verified';
  const completenessPct = opts.status === 'verified' ? 100 : 75;

  const elements: BimElement[] = [];
  const halfL = L / 2;
  const halfW = W / 2;
  const wallThick = 0.25;

  // Helper to push wall segment + tie beam below
  const addWallSegment = (
    id: string,
    labelAr: string,
    labelEn: string,
    segLen: number,
    segWid: number,
    x: number,
    z: number,
    sideTag: string
  ) => {
    const isXAligned = segLen >= segWid;
    const realLen = Math.max(segLen, segWid);
    elements.push({
      id: `${prefix}-WALL-${id}`,
      name: `جدار السور — ${labelAr}`,
      nameEn: `Boundary Wall — ${labelEn}`,
      category: 'wall',
      discipline: 'architectural',
      level: 'ground',
      levelElevation: 0.0,
      gridRef: sideTag,
      dimensions: { length: Number(segLen.toFixed(2)), width: Number(segWid.toFixed(2)), height: H },
      position: { x: Number(x.toFixed(2)), y: Number((H / 2).toFixed(3)), z: Number(z.toFixed(2)) },
      volume: Number((segLen * segWid * H).toFixed(3)),
      surfaceArea: Number((realLen * H).toFixed(2)),
      material: 'طابوق أسمنتي مصمت للسور 250 مم مع لياصة وأصباغ خارجية',
      complianceCode: 'Sharjah Municipality Boundary Wall Code',
      status: opts.status,
      sourceType: opts.sourceType,
      confidence,
      provenance: opts.provenance,
      completenessPct,
      boqConfirmed,
      drawingRef: opts.fileName,
      properties: { Length: `${realLen.toFixed(2)} m`, Height: `${H.toFixed(2)} m`, Thickness: '250 mm' },
    });

    // Wall concrete tie beam / plinth beam
    elements.push({
      id: `${prefix}-TB-${id}`,
      name: `ميدة السور الخرسانية — ${labelAr}`,
      nameEn: `Boundary Tie Beam — ${labelEn}`,
      category: 'tie_beam',
      discipline: 'structural',
      level: 'ground',
      levelElevation: 0.0,
      gridRef: sideTag,
      dimensions: {
        length: Number(segLen.toFixed(2)),
        width: Number((isXAligned ? 0.3 : segWid).toFixed(2)),
        height: 0.45,
      },
      position: { x: Number(x.toFixed(2)), y: -0.225, z: Number(z.toFixed(2)) },
      volume: Number((realLen * 0.3 * 0.45).toFixed(3)),
      material: 'خرسانة مسلحة مقاومة للأملاح C35/45',
      concreteGrade: 'C35/45 MPa',
      complianceCode: 'SBC-2024 Boundary Foundations',
      status: opts.status,
      sourceType: opts.sourceType,
      confidence,
      provenance: opts.provenance,
      completenessPct,
      boqConfirmed,
      drawingRef: opts.fileName,
      properties: { Length: `${realLen.toFixed(2)} m`, Section: '300 × 450 mm' },
    });
  };

  // North, East, West continuous walls
  addWallSegment('NORTH', 'الضلع الشمالي', 'North Perimeter', L, wallThick, 0, -halfW, 'BW-N');
  addWallSegment('WEST', 'الضلع الغربي', 'West Perimeter', wallThick, W, -halfL, 0, 'BW-W');
  addWallSegment('EAST', 'الضلع الشرقي', 'East Perimeter', wallThick, W, halfL, 0, 'BW-E');

  // South front wall split around Main Gate opening (-gateW/2 .. +gateW/2)
  const southSegLen = Number(((L - gateW) / 2).toFixed(2));
  if (southSegLen > 0.5) {
    addWallSegment(
      'SOUTH-W',
      'الواجهة الأمامية (يسار البوابة)',
      'South Left of Gate',
      southSegLen,
      wallThick,
      -(gateW / 2 + southSegLen / 2),
      halfW,
      'BW-SW'
    );
    addWallSegment(
      'SOUTH-E',
      'الواجهة الأمامية (يمين البوابة)',
      'South Right of Gate',
      southSegLen,
      wallThick,
      gateW / 2 + southSegLen / 2,
      halfW,
      'BW-SE'
    );
  }

  // Main Steel Driveway Gate centered on South wall
  const gateH = Math.max(2.0, H - 0.15);
  elements.push({
    id: `${prefix}-GATE-MAIN`,
    name: 'البوابة الرئيسية للسور (Main Gate)',
    nameEn: 'Main Perimeter Driveway Gate',
    category: 'door_window',
    discipline: 'architectural',
    level: 'ground',
    levelElevation: 0.0,
    gridRef: 'BW-GATE',
    dimensions: { length: Number(gateW.toFixed(2)), width: 0.16, height: gateH },
    position: { x: 0, y: Number((gateH / 2).toFixed(3)), z: Number(halfW.toFixed(2)) },
    volume: Number((gateW * 0.16 * gateH).toFixed(3)),
    surfaceArea: Number((gateW * gateH).toFixed(2)),
    material: 'حديد مجلفن مدهون حرارياً (Powder-Coated Steel Gate)',
    complianceCode: 'Architectural Gate Schedule',
    status: opts.status,
    sourceType: opts.sourceType,
    confidence,
    provenance: opts.provenance,
    completenessPct,
    boqConfirmed,
    openingType: 'door',
    drawingRef: opts.fileName,
    properties: { Width: `${gateW.toFixed(2)} m`, Height: `${gateH.toFixed(2)} m`, Type: 'Sliding / Double Gate' },
  });

  // Concrete Piers / Columns along perimeter + gate piers
  const pierCoords: Array<{ tag: string; x: number; z: number; isGate?: boolean }> = [];
  const xPanels = Math.max(3, Math.round(L / 4.5));
  for (let i = 0; i <= xPanels; i++) {
    const px = Number((-halfL + (L * i) / xPanels).toFixed(2));
    pierCoords.push({ tag: `N-${i + 1}`, x: px, z: -halfW });
    // Skip South piers inside the gate opening
    if (Math.abs(px) > gateW / 2 + 0.3) {
      pierCoords.push({ tag: `S-${i + 1}`, x: px, z: halfW });
    }
  }
  const zPanels = Math.max(3, Math.round(W / 4.5));
  for (let j = 1; j < zPanels; j++) {
    const pz = Number((-halfW + (W * j) / zPanels).toFixed(2));
    pierCoords.push({ tag: `W-${j}`, x: -halfL, z: pz });
    pierCoords.push({ tag: `E-${j}`, x: halfL, z: pz });
  }
  pierCoords.push({ tag: 'GATE-L', x: Number((-gateW / 2).toFixed(2)), z: halfW, isGate: true });
  pierCoords.push({ tag: 'GATE-R', x: Number((gateW / 2).toFixed(2)), z: halfW, isGate: true });

  pierCoords.forEach((p) => {
    const pierSec = p.isGate ? 0.45 : 0.3;
    const pierH = p.isGate ? H + 0.25 : H + 0.05;
    elements.push({
      id: `${prefix}-COL-${p.tag}`,
      name: p.isGate ? `كتف بوابة السور (${p.tag})` : `عمود تسليح السور (${p.tag})`,
      nameEn: p.isGate ? `Gate Pier ${p.tag}` : `Boundary Wall Column ${p.tag}`,
      category: 'column',
      discipline: 'structural',
      level: 'ground',
      levelElevation: 0.0,
      gridRef: p.tag,
      dimensions: { length: pierSec, width: pierSec, height: Number(pierH.toFixed(2)) },
      position: { x: p.x, y: Number((pierH / 2).toFixed(3)), z: p.z },
      volume: Number((pierSec * pierSec * pierH).toFixed(3)),
      material: 'خرسانة مسلحة C35/45',
      concreteGrade: 'C35/45 MPa',
      complianceCode: 'SBC-2024 Boundary Piers',
      status: opts.status,
      sourceType: opts.sourceType,
      confidence,
      provenance: opts.provenance,
      completenessPct,
      boqConfirmed,
      drawingRef: opts.fileName,
      properties: { Section: `${Math.round(pierSec * 1000)} × ${Math.round(pierSec * 1000)} mm`, Height: `${pierH.toFixed(2)} m` },
    });

    const ftgSize = p.isGate ? 1.1 : 0.85;
    elements.push({
      id: `${prefix}-FTG-${p.tag}`,
      name: `قاعدة عمود السور (${p.tag})`,
      nameEn: `Wall Pier Footing ${p.tag}`,
      category: 'foundation',
      discipline: 'structural',
      level: 'foundation',
      levelElevation: -0.9,
      gridRef: p.tag,
      dimensions: { length: ftgSize, width: ftgSize, height: 0.35 },
      position: { x: p.x, y: -0.725, z: p.z },
      volume: Number((ftgSize * ftgSize * 0.35).toFixed(3)),
      material: 'خرسانة مسلحة للأساسات C40/50',
      concreteGrade: 'C40/50 MPa',
      complianceCode: 'SBC-2024 Foundations',
      status: opts.status,
      sourceType: opts.sourceType,
      confidence,
      provenance: opts.provenance,
      completenessPct,
      boqConfirmed,
      drawingRef: opts.fileName,
      properties: { Size: `${ftgSize} × ${ftgSize} m` },
    });
  });

  return elements;
}

/**
 * Generates Guard Room (غرفة حارس) structural & architectural BIM elements at (centerX, centerZ).
 */
export function generateGuardRoomElements(opts: {
  centerX: number;
  centerZ: number;
  roomLengthM?: number;
  roomWidthM?: number;
  roomHeightM?: number;
  fileName: string;
  sourceType: BimSourceType;
  status: BimVerificationStatus;
  provenance: BimElementProvenance;
  idPrefix?: string;
}): BimElement[] {
  const L = opts.roomLengthM ?? 4.0;
  const W = opts.roomWidthM ?? 3.5;
  const H = opts.roomHeightM ?? 3.0;
  const cx = opts.centerX;
  const cz = opts.centerZ;
  const prefix = opts.idPrefix || 'GRD';
  const confidence = opts.status === 'verified' ? 'confirmed' : 'inferred';
  const boqConfirmed = opts.status === 'verified';
  const completenessPct = opts.status === 'verified' ? 100 : 75;

  const elements: BimElement[] = [];

  // Guard room slab on grade
  elements.push({
    id: `${prefix}-SLAB-GRADE`,
    name: `أرضية غرفة الحارس (${L}×${W} م)`,
    nameEn: 'Guard Room Grade Slab',
    category: 'slab',
    discipline: 'structural',
    level: 'ground',
    levelElevation: 0.0,
    gridRef: 'GRD-SLAB-0',
    dimensions: { length: L, width: W, height: 0.15 },
    position: { x: cx, y: 0.075, z: cz },
    volume: Number((L * W * 0.15).toFixed(3)),
    surfaceArea: Number((L * W).toFixed(2)),
    material: 'خرسانة مسلحة C30/37',
    concreteGrade: 'C30/37 MPa',
    complianceCode: 'SBC-2024',
    status: opts.status,
    sourceType: opts.sourceType,
    confidence,
    provenance: opts.provenance,
    completenessPct,
    boqConfirmed,
    drawingRef: opts.fileName,
    properties: { Area: `${(L * W).toFixed(1)} m²` },
  });

  // 4 Corner footings & columns for guard room
  const corners = [
    { tag: 'SW', x: cx - L / 2, z: cz + W / 2 },
    { tag: 'SE', x: cx + L / 2, z: cz + W / 2 },
    { tag: 'NW', x: cx - L / 2, z: cz - W / 2 },
    { tag: 'NE', x: cx + L / 2, z: cz - W / 2 },
  ];
  corners.forEach((c) => {
    elements.push({
      id: `${prefix}-FTG-${c.tag}`,
      name: `قاعدة غرفة الحارس (${c.tag})`,
      nameEn: `Guard Room Footing ${c.tag}`,
      category: 'foundation',
      discipline: 'structural',
      level: 'foundation',
      levelElevation: -0.9,
      gridRef: `GRD-${c.tag}`,
      dimensions: { length: 1.0, width: 1.0, height: 0.35 },
      position: { x: Number(c.x.toFixed(2)), y: -0.725, z: Number(c.z.toFixed(2)) },
      volume: 0.35,
      material: 'خرسانة مسلحة C40/50',
      concreteGrade: 'C40/50 MPa',
      complianceCode: 'SBC-2024',
      status: opts.status,
      sourceType: opts.sourceType,
      confidence,
      provenance: opts.provenance,
      completenessPct,
      boqConfirmed,
      drawingRef: opts.fileName,
      properties: { Footing: '1000 × 1000 × 350 mm' },
    });
    elements.push({
      id: `${prefix}-COL-${c.tag}`,
      name: `عمود غرفة الحارس (${c.tag})`,
      nameEn: `Guard Room Column ${c.tag}`,
      category: 'column',
      discipline: 'structural',
      level: 'ground',
      levelElevation: 0.0,
      gridRef: `GRD-${c.tag}`,
      dimensions: { length: 0.25, width: 0.25, height: H },
      position: { x: Number(c.x.toFixed(2)), y: Number((H / 2).toFixed(3)), z: Number(c.z.toFixed(2)) },
      volume: Number((0.25 * 0.25 * H).toFixed(3)),
      material: 'خرسانة مسلحة C35/45',
      concreteGrade: 'C35/45 MPa',
      complianceCode: 'SBC-2024',
      status: opts.status,
      sourceType: opts.sourceType,
      confidence,
      provenance: opts.provenance,
      completenessPct,
      boqConfirmed,
      drawingRef: opts.fileName,
      properties: { Section: '250 × 250 mm', Height: `${H} m` },
    });
  });

  // 4 Walls of Guard Room
  const wallH = Number((H - 0.18).toFixed(2));
  const walls = [
    { id: 'S', label: 'الواجهة الجنوبية لغرفة الحارس', l: L, w: 0.2, x: cx, z: cz + W / 2 },
    { id: 'N', label: 'الجدار الشمالي لغرفة الحارس', l: L, w: 0.2, x: cx, z: cz - W / 2 },
    { id: 'W', label: 'الجدار الغربي لغرفة الحارس', l: 0.2, w: W, x: cx - L / 2, z: cz },
    { id: 'E', label: 'الجدار الشرقي لغرفة الحارس', l: 0.2, w: W, x: cx + L / 2, z: cz },
  ];
  walls.forEach((wd) => {
    elements.push({
      id: `${prefix}-WALL-${wd.id}`,
      name: wd.label,
      nameEn: `Guard Room Wall ${wd.id}`,
      category: 'wall',
      discipline: 'architectural',
      level: 'ground',
      levelElevation: 0.0,
      gridRef: `GRD-${wd.id}`,
      dimensions: { length: wd.l, width: wd.w, height: wallH },
      position: { x: Number(wd.x.toFixed(2)), y: Number((wallH / 2).toFixed(3)), z: Number(wd.z.toFixed(2)) },
      volume: Number((wd.l * wd.w * wallH).toFixed(3)),
      surfaceArea: Number((Math.max(wd.l, wd.w) * wallH).toFixed(2)),
      material: 'طابوق معزول 200 مم',
      complianceCode: 'Sharjah Building Code',
      status: opts.status,
      sourceType: opts.sourceType,
      confidence,
      provenance: opts.provenance,
      completenessPct,
      boqConfirmed,
      drawingRef: opts.fileName,
      properties: { Thickness: '200 mm' },
    });
  });

  // Guard Room Door (facing interior/north) + Observation Window (facing gate/west)
  elements.push({
    id: `${prefix}-DOOR`,
    name: 'باب غرفة الحارس (Guard Room Door)',
    nameEn: 'Guard Room Entrance Door',
    category: 'door_window',
    discipline: 'architectural',
    level: 'ground',
    levelElevation: 0.0,
    gridRef: 'GRD-N-DOOR',
    dimensions: { length: 1.0, width: 0.22, height: 2.15 },
    position: { x: cx, y: 1.075, z: Number((cz - W / 2 - 0.02).toFixed(2)) },
    volume: 0.47,
    surfaceArea: 2.15,
    material: 'باب ألمنيوم معزول',
    complianceCode: 'Architectural Schedule',
    status: opts.status,
    sourceType: opts.sourceType,
    confidence,
    provenance: opts.provenance,
    completenessPct,
    boqConfirmed,
    openingType: 'door',
    drawingRef: opts.fileName,
    properties: { Opening: '1000 × 2150 mm' },
  });

  elements.push({
    id: `${prefix}-WIN-OBS`,
    name: 'نافذة مراقبة غرفة الحارس (Guard Observation Window)',
    nameEn: 'Guard Room Observation Window',
    category: 'door_window',
    discipline: 'architectural',
    level: 'ground',
    levelElevation: 0.0,
    gridRef: 'GRD-W-WIN',
    dimensions: { length: 1.6, width: 0.22, height: 1.2 },
    position: { x: Number((cx - L / 2 - 0.02).toFixed(2)), y: 1.55, z: cz },
    rotation: { x: 0, y: Math.PI / 2, z: 0 },
    volume: 0.42,
    surfaceArea: 1.92,
    material: 'ألمنيوم + زجاج مزدوج Double Glazed',
    complianceCode: 'Green Building Glazing',
    status: opts.status,
    sourceType: opts.sourceType,
    confidence,
    provenance: opts.provenance,
    completenessPct,
    boqConfirmed,
    openingType: 'window',
    drawingRef: opts.fileName,
    properties: { Opening: '1600 × 1200 mm', View: 'Main Gate Monitoring' },
  });

  // Guard Room Concrete Roof Slab with slight overhang
  elements.push({
    id: `${prefix}-SLAB-ROOF`,
    name: `سقف غرفة الحارس (${(L + 0.4).toFixed(1)}×${(W + 0.4).toFixed(1)} م)`,
    nameEn: 'Guard Room Roof Slab',
    category: 'slab',
    discipline: 'structural',
    level: 'roof',
    levelElevation: H,
    gridRef: 'GRD-ROOF',
    dimensions: { length: Number((L + 0.4).toFixed(2)), width: Number((W + 0.4).toFixed(2)), height: 0.18 },
    position: { x: cx, y: Number((H + 0.09).toFixed(3)), z: cz },
    volume: Number(((L + 0.4) * (W + 0.4) * 0.18).toFixed(3)),
    surfaceArea: Number(((L + 0.4) * (W + 0.4)).toFixed(2)),
    material: 'خرسانة مسلحة C35/45 مع عزل مائي وحراري للسطح',
    concreteGrade: 'C35/45 MPa',
    complianceCode: 'SBC-2024 Roofs',
    status: opts.status,
    sourceType: opts.sourceType,
    confidence,
    provenance: opts.provenance,
    completenessPct,
    boqConfirmed,
    drawingRef: opts.fileName,
    properties: { Thickness: '180 mm' },
  });

  return elements;
}

/**
 * Generates a dedicated BOUNDARY_WALL_GUARD BIM model (1 storey, zero staircases).
 */
export function generateBoundaryWallAndGuardModel(opts: CategoryGenerationOptions): {
  elements: BimElement[];
  report: DrawingAnalysisReport;
} {
  const lengthM = Math.max(12, Math.min(85, Number((opts.lengthM ?? 24).toFixed(2))));
  const widthM = Math.max(12, Math.min(85, Number((opts.widthM ?? 20).toFixed(2))));
  const wallHeightM = Math.max(2.0, Math.min(3.4, Number((opts.wallHeightM ?? 2.4).toFixed(2))));
  const guardHeightM = Math.max(2.8, Math.min(3.5, Number((opts.storeyHeightM ?? 3.0).toFixed(2))));
  const gateWidthM = Math.min(lengthM * 0.35, Math.max(3.5, opts.gateWidthM ?? 4.2));
  const sourceType = opts.sourceType || 'project_params';
  const status = opts.verifiedStatus || 'estimated';
  const provenance = opts.provenance || 'inferred_parametric';
  const hasReliableScale = opts.hasReliableScale ?? true;

  const boundaryEls = generatePerimeterBoundaryElements({
    plotLengthM: lengthM,
    plotWidthM: widthM,
    wallHeightM,
    gateWidthM,
    fileName: opts.fileName,
    sourceType,
    status,
    provenance,
  });

  const includeGuard = opts.includeGuardRoom !== false;
  const guardRoomEls = includeGuard
    ? generateGuardRoomElements({
        centerX: Number(Math.min(lengthM / 2 - 2.6, gateWidthM / 2 + 2.4).toFixed(2)),
        centerZ: Number((widthM / 2 - 2.2).toFixed(2)),
        roomLengthM: 4.0,
        roomWidthM: 3.5,
        roomHeightM: guardHeightM,
        fileName: opts.fileName,
        sourceType,
        status,
        provenance,
      })
    : [];

  const allElements = [...boundaryEls, ...guardRoomEls];

  const levels: BimLevel[] = [
    {
      id: 'foundation',
      name: 'منسوب أساسات السور (-0.90 م)',
      nameEn: 'Boundary Foundation (-0.90m)',
      elevation: -0.9,
      storeyHeight: 0.9,
    },
    {
      id: 'ground',
      name: 'منسوب الأرض الطبيعي (±0.00 م)',
      nameEn: 'Ground Level (±0.00m)',
      elevation: 0.0,
      storeyHeight: guardHeightM,
    },
    {
      id: 'roof',
      name: `سقف السور وغرفة الحارس (+${guardHeightM.toFixed(2)} م)`,
      nameEn: `Wall & Guard Roof (+${guardHeightM.toFixed(2)}m)`,
      elevation: guardHeightM,
      storeyHeight: 0.18,
    },
  ];

  const xAxes = [
    { tag: '1', spacing: 0, coord: Number((-lengthM / 2).toFixed(2)) },
    { tag: '2', spacing: Number((lengthM / 2).toFixed(2)), coord: 0 },
    { tag: '3', spacing: Number((lengthM / 2).toFixed(2)), coord: Number((lengthM / 2).toFixed(2)) },
  ];
  const zAxes = [
    { tag: 'A', spacing: 0, coord: Number((-widthM / 2).toFixed(2)) },
    { tag: 'B', spacing: Number((widthM / 2).toFixed(2)), coord: 0 },
    { tag: 'C', spacing: Number((widthM / 2).toFixed(2)), coord: Number((widthM / 2).toFixed(2)) },
  ];

  const notes = opts.extractedNotes || [
    `تم توليد نموذج سور خارجي ${includeGuard ? 'مع غرفة حارس' : ''} بمحيط (${lengthM}×${widthM} م) وارتفاع سور ${wallHeightM} م وبوابة رئيسية بعرض ${gateWidthM} م.`,
    'التصنيف التلقائي: BOUNDARY_WALL_GUARD — لا يحتوي على طوابق عليا أو أدراج وهمية.',
  ];

  return finalizeCategoryReport({
    elements: allElements,
    fileName: opts.fileName,
    sourceType,
    buildingCategory: 'BOUNDARY_WALL_GUARD',
    typology: 'boundary_wall_guard',
    lengthM,
    widthM,
    floorCount: 1,
    storeyHeightM: guardHeightM,
    aboveGroundHeightM: guardHeightM,
    foundationDepthM: 0.9,
    levels,
    xAxes,
    zAxes,
    hasReliableScale,
    scaleLabel: opts.scaleLabel || `Perimeter ${lengthM}m × ${widthM}m (Boundary Wall & Guard Room)`,
    projectId: opts.projectId,
    projectName: opts.projectName,
    extractedNotes: notes,
    colSchedule: [
      {
        tag: 'BW-Pier / GRD-Col',
        section: '300 × 300 mm (Gate 450×450)',
        rebar: '4 T16 + T8 @ 150mm',
        count: allElements.filter((e) => e.category === 'column').length,
        levels: 'Ground Only',
      },
    ],
    footingSchedule: [
      {
        tag: 'BW-F / GRD-F',
        section: '850 × 850 × 350 mm',
        depth: '-0.90 m',
        count: allElements.filter((e) => e.category === 'foundation').length,
        rebar: 'T12 @ 150mm B/W',
      },
    ],
    slabNote: includeGuard ? 'Guard Room Ground & Roof Slab (No Upper Storeys)' : 'Perimeter Foundation Only',
  });
}

/**
 * Generates a wide-span WAREHOUSE / Industrial Shed BIM model (clear interior span, portal rafters, high rolling gate).
 */
export function generateWarehouseModel(opts: CategoryGenerationOptions): {
  elements: BimElement[];
  report: DrawingAnalysisReport;
} {
  const lengthM = Math.max(14, Math.min(90, Number((opts.lengthM ?? 24).toFixed(2))));
  const widthM = Math.max(10, Math.min(60, Number((opts.widthM ?? 15).toFixed(2))));
  const floorCount = Math.max(1, Math.min(2, Math.round(opts.floorCount ?? 1)));
  const eaveHeightM = Math.max(4.8, Math.min(9.0, Number((opts.storeyHeightM ?? 6.5).toFixed(2))));
  const sourceType = opts.sourceType || 'project_params';
  const status = opts.verifiedStatus || 'estimated';
  const provenance = opts.provenance || 'inferred_parametric';
  const confidence = status === 'verified' ? 'confirmed' : 'inferred';
  const boqConfirmed = status === 'verified';
  const completenessPct = status === 'verified' ? 100 : 75;
  const hasReliableScale = opts.hasReliableScale ?? true;

  const elements: BimElement[] = [];
  const xBays = Math.max(3, Math.min(8, Math.round(lengthM / 6.0)));
  const xCoords: number[] = [];
  for (let i = 0; i <= xBays; i++) {
    xCoords.push(Number((-lengthM / 2 + (lengthM * i) / xBays).toFixed(2)));
  }
  const zCoords = [Number((-widthM / 2).toFixed(2)), Number((widthM / 2).toFixed(2))];
  const xTags = xCoords.map((_, idx) => String(idx + 1));
  const zTags = ['A', 'B'];

  // Portal Frame Footings & Columns along outer longitudinal lines (clear interior span!)
  xCoords.forEach((x, xi) => {
    zCoords.forEach((z, zi) => {
      const tag = `${xTags[xi]}-${zTags[zi]}`;
      elements.push({
        id: `WH-FTG-${tag}`,
        name: `قاعدة إطارية للمستودع (${tag})`,
        nameEn: `Portal Frame Footing ${tag}`,
        category: 'foundation',
        discipline: 'structural',
        level: 'foundation',
        levelElevation: -1.2,
        gridRef: tag,
        dimensions: { length: 2.0, width: 2.0, height: 0.5 },
        position: { x, y: -0.95, z },
        volume: 2.0,
        material: 'خرسانة مسلحة للأساسات C40/50 + مسامير تثبيت Anchor Bolts',
        concreteGrade: 'C40/50 MPa',
        complianceCode: 'SBC Industrial Foundations',
        status,
        sourceType,
        confidence,
        provenance,
        completenessPct,
        boqConfirmed,
        drawingRef: opts.fileName,
        properties: { Span: `${widthM} m`, Section: '2000 × 2000 × 500 mm' },
      });

      elements.push({
        id: `WH-COL-${tag}`,
        name: `عمود بوابة معدني/خرساني للمستودع (${tag})`,
        nameEn: `Warehouse Portal Column ${tag}`,
        category: 'column',
        discipline: 'structural',
        level: 'ground',
        levelElevation: 0.0,
        gridRef: tag,
        dimensions: { length: 0.4, width: 0.55, height: eaveHeightM },
        position: { x, y: Number((eaveHeightM / 2).toFixed(3)), z },
        volume: Number((0.4 * 0.55 * eaveHeightM).toFixed(3)),
        material: 'مقاطع فولاذية مطلية ضد الحريق / أعمدة خرسانية مسبقة الصب',
        concreteGrade: 'Steel IPE / C40/50',
        complianceCode: 'AISC / SBC Industrial Code',
        status,
        sourceType,
        confidence,
        provenance,
        completenessPct,
        boqConfirmed,
        drawingRef: opts.fileName,
        properties: { EaveHeight: `${eaveHeightM} m`, ClearSpan: `${widthM} m` },
      });
    });

    // Clear-span roof portal rafter spanning full widthM
    elements.push({
      id: `WH-RAFTER-${xTags[xi]}`,
      name: `جسر/رافتر سقف المستودع (${xTags[xi]} / A-B)`,
      nameEn: `Clear-Span Roof Rafter (${xTags[xi]} / A-B)`,
      category: 'beam',
      discipline: 'structural',
      level: 'roof',
      levelElevation: eaveHeightM,
      gridRef: `${xTags[xi]} / A-B`,
      dimensions: { length: 0.3, width: widthM, height: 0.55 },
      position: { x, y: Number((eaveHeightM - 0.275).toFixed(3)), z: 0 },
      volume: Number((0.3 * widthM * 0.55).toFixed(3)),
      material: 'رافتر فولاذي عالي المقاومة (Steel Portal Rafter IPE 400)',
      complianceCode: 'AISC Steel Construction Manual',
      status,
      sourceType,
      confidence,
      provenance,
      completenessPct,
      boqConfirmed,
      drawingRef: opts.fileName,
      properties: { ClearSpan: `${widthM} m` },
    });
  });

  // Longitudinal eave tie beams & ground tie beams
  zCoords.forEach((z, zi) => {
    for (let i = 0; i < xCoords.length - 1; i++) {
      const span = Number((xCoords[i + 1] - xCoords[i]).toFixed(2));
      const midX = Number(((xCoords[i] + xCoords[i + 1]) / 2).toFixed(2));
      elements.push({
        id: `WH-TB-${xTags[i]}_${xTags[i + 1]}-${zTags[zi]}`,
        name: `ميدة رابطة جانبية للمستودع (${xTags[i]}-${xTags[i + 1]}/${zTags[zi]})`,
        nameEn: `Warehouse Tie Beam (${xTags[i]}-${xTags[i + 1]}/${zTags[zi]})`,
        category: 'tie_beam',
        discipline: 'structural',
        level: 'ground',
        levelElevation: 0.0,
        gridRef: `${xTags[i]}-${xTags[i + 1]}/${zTags[zi]}`,
        dimensions: { length: span, width: 0.3, height: 0.5 },
        position: { x: midX, y: -0.25, z },
        volume: Number((span * 0.3 * 0.5).toFixed(3)),
        material: 'خرسانة مسلحة C35/45',
        concreteGrade: 'C35/45 MPa',
        complianceCode: 'SBC-2024',
        status,
        sourceType,
        confidence,
        provenance,
        completenessPct,
        boqConfirmed,
        drawingRef: opts.fileName,
        properties: { BayLength: `${span} m` },
      });

      elements.push({
        id: `WH-EAVE-${xTags[i]}_${xTags[i + 1]}-${zTags[zi]}`,
        name: `كمرة ربط سقف المستودع (${xTags[i]}-${xTags[i + 1]}/${zTags[zi]})`,
        nameEn: `Eave Strut Beam (${xTags[i]}-${xTags[i + 1]}/${zTags[zi]})`,
        category: 'beam',
        discipline: 'structural',
        level: 'roof',
        levelElevation: eaveHeightM,
        gridRef: `${xTags[i]}-${xTags[i + 1]}/${zTags[zi]}`,
        dimensions: { length: span, width: 0.25, height: 0.35 },
        position: { x: midX, y: Number((eaveHeightM - 0.175).toFixed(3)), z },
        volume: Number((span * 0.25 * 0.35).toFixed(3)),
        material: 'مدادات فولاذية مجلفنة',
        complianceCode: 'AISC / SBC',
        status,
        sourceType,
        confidence,
        provenance,
        completenessPct,
        boqConfirmed,
        drawingRef: opts.fileName,
        properties: { Span: `${span} m` },
      });
    }
  });

  // Heavy-duty industrial grade slab & insulated sandwich-panel roof slab
  elements.push({
    id: 'WH-SLAB-GRADE',
    name: `أرضية المستودع الصناعية (${lengthM}×${widthM} م)`,
    nameEn: 'Industrial Heavy-Duty Floor Slab',
    category: 'slab',
    discipline: 'structural',
    level: 'ground',
    levelElevation: 0.0,
    gridRef: `1-${xTags[xTags.length - 1]} / A-B`,
    dimensions: { length: lengthM, width: widthM, height: 0.2 },
    position: { x: 0, y: 0.1, z: 0 },
    volume: Number((lengthM * widthM * 0.2).toFixed(3)),
    surfaceArea: Number((lengthM * widthM).toFixed(2)),
    material: 'خرسانة أرضيات صناعية C35/45 مسلحة بألياف/شبكة حديد مزدوجة',
    concreteGrade: 'C35/45 MPa',
    complianceCode: 'ACI 360R Industrial Floor',
    status,
    sourceType,
    confidence,
    provenance,
    completenessPct,
    boqConfirmed,
    drawingRef: opts.fileName,
    properties: { Thickness: '200 mm', Area: `${(lengthM * widthM).toFixed(1)} m²` },
  });

  elements.push({
    id: 'WH-SLAB-ROOF',
    name: `سقف الشبرة / المستودع المعزول (${lengthM}×${widthM} م)`,
    nameEn: 'Insulated Sandwich Panel Roof',
    category: 'slab',
    discipline: 'structural',
    level: 'roof',
    levelElevation: eaveHeightM,
    gridRef: `1-${xTags[xTags.length - 1]} / A-B`,
    dimensions: { length: Number((lengthM + 0.6).toFixed(2)), width: Number((widthM + 0.6).toFixed(2)), height: 0.14 },
    position: { x: 0, y: Number((eaveHeightM + 0.07).toFixed(3)), z: 0 },
    volume: Number(((lengthM + 0.6) * (widthM + 0.6) * 0.14).toFixed(3)),
    surfaceArea: Number(((lengthM + 0.6) * (widthM + 0.6)).toFixed(2)),
    material: 'ألواح ساندوتش بانل معزولة سماكة 100 مم (Insulated Metal Roof)',
    complianceCode: 'Sharjah Civil Defense Industrial Code',
    status,
    sourceType,
    confidence,
    provenance,
    completenessPct,
    boqConfirmed,
    drawingRef: opts.fileName,
    properties: { Thickness: '100 mm Sandwich Panel' },
  });

  // High Perimeter Enclosure Walls + Rolling Shutter Gate + Clerestory Strip Windows
  const wallH = Number((eaveHeightM - 0.15).toFixed(2));
  const whWalls = [
    { id: 'SOUTH', name: 'الواجهة الأمامية للمستودع', l: lengthM, w: 0.22, x: 0, z: widthM / 2 },
    { id: 'NORTH', name: 'الواجهة الخلفية للمستودع', l: lengthM, w: 0.22, x: 0, z: -widthM / 2 },
    { id: 'WEST', name: 'الجدار الغربي للمستودع', l: 0.22, w: widthM, x: -lengthM / 2, z: 0 },
    { id: 'EAST', name: 'الجدار الشرقي للمستودع', l: 0.22, w: widthM, x: lengthM / 2, z: 0 },
  ];
  whWalls.forEach((wd) => {
    elements.push({
      id: `WH-WALL-${wd.id}`,
      name: wd.name,
      nameEn: `Warehouse Wall ${wd.id}`,
      category: 'wall',
      discipline: 'architectural',
      level: 'ground',
      levelElevation: 0.0,
      gridRef: wd.id,
      dimensions: { length: wd.l, width: wd.w, height: wallH },
      position: { x: Number(wd.x.toFixed(2)), y: Number((wallH / 2).toFixed(3)), z: Number(wd.z.toFixed(2)) },
      volume: Number((wd.l * wd.w * wallH).toFixed(3)),
      surfaceArea: Number((Math.max(wd.l, wd.w) * wallH).toFixed(2)),
      material: 'جدار طابوق سفلي (2.4م) + ألواح كلادينج ساندوتش بانل علوية',
      complianceCode: 'Sharjah Industrial Envelope Code',
      status,
      sourceType,
      confidence,
      provenance,
      completenessPct,
      boqConfirmed,
      drawingRef: opts.fileName,
      properties: { Height: `${wallH} m`, Type: 'Masonry + Sandwich Cladding' },
    });
  });

  // Wide Industrial Rolling Shutter Loading Gate
  const shutterW = Math.min(5.0, Math.max(3.6, lengthM * 0.24));
  const shutterH = Math.min(4.6, eaveHeightM - 1.0);
  elements.push({
    id: 'WH-DOOR-SHUTTER',
    name: 'باب تحميل صناعي رول شتر (Industrial Rolling Shutter)',
    nameEn: 'Industrial Rolling Shutter Loading Door',
    category: 'door_window',
    discipline: 'architectural',
    level: 'ground',
    levelElevation: 0.0,
    gridRef: 'SOUTH-LOADING',
    dimensions: { length: Number(shutterW.toFixed(2)), width: 0.26, height: Number(shutterH.toFixed(2)) },
    position: { x: 0, y: Number((shutterH / 2).toFixed(3)), z: Number((widthM / 2 + 0.02).toFixed(2)) },
    volume: Number((shutterW * 0.26 * shutterH).toFixed(3)),
    surfaceArea: Number((shutterW * shutterH).toFixed(2)),
    material: 'باب رول شتر صناعي مجلفن مزود بمحرك كهربائي',
    complianceCode: 'Industrial Loading Bay Standard',
    status,
    sourceType,
    confidence,
    provenance,
    completenessPct,
    boqConfirmed,
    openingType: 'door',
    drawingRef: opts.fileName,
    properties: { Opening: `${shutterW.toFixed(1)} × ${shutterH.toFixed(1)} m` },
  });

  // High Clerestory Lighting Windows along front & sides
  [-lengthM * 0.3, lengthM * 0.3].forEach((wx, idx) => {
    elements.push({
      id: `WH-WIN-CLERESTORY-${idx + 1}`,
      name: `نافذة إضاءة وتهوية علوية (${idx + 1})`,
      nameEn: `Warehouse Clerestory Window ${idx + 1}`,
      category: 'door_window',
      discipline: 'architectural',
      level: 'ground',
      levelElevation: 0.0,
      gridRef: `SOUTH-CW${idx + 1}`,
      dimensions: { length: Math.min(3.5, lengthM * 0.18), width: 0.22, height: 1.1 },
      position: { x: Number(wx.toFixed(2)), y: Number((eaveHeightM - 1.3).toFixed(2)), z: Number((widthM / 2 + 0.02).toFixed(2)) },
      volume: 0.75,
      surfaceArea: 3.5,
      material: 'بولي كربونيت / ألمنيوم علوي للإضاءة الطبيعية',
      complianceCode: 'Industrial Daylighting',
      status,
      sourceType,
      confidence,
      provenance,
      completenessPct,
      boqConfirmed,
      openingType: 'window',
      drawingRef: opts.fileName,
      properties: { Sill: `${(eaveHeightM - 1.85).toFixed(2)} m` },
    });
  });

  const levels: BimLevel[] = [
    {
      id: 'foundation',
      name: 'منسوب الأساسات (-1.20 م)',
      nameEn: 'Foundation Level (-1.20m)',
      elevation: -1.2,
      storeyHeight: 1.2,
    },
    {
      id: 'ground',
      name: 'أرضية المستودع (±0.00 م)',
      nameEn: 'Warehouse Floor (±0.00m)',
      elevation: 0.0,
      storeyHeight: eaveHeightM,
    },
    {
      id: 'roof',
      name: `سقف الشبرة (+${eaveHeightM.toFixed(2)} م)`,
      nameEn: `Roof Eave (+${eaveHeightM.toFixed(2)}m)`,
      elevation: eaveHeightM,
      storeyHeight: 0.14,
    },
  ];

  const notes = opts.extractedNotes || [
    `تم توليد نموذج مستودع / شبرة صناعية (WAREHOUSE) ببحر صافٍ ${widthM}م وطول ${lengthM}م وارتفاع ${eaveHeightM}م.`,
    'الهيكل خالٍ من الأعمدة الوسطية لتوفير مساحة تخزين مفتوحة بالكامل مع باب تحميل رول شتر.',
  ];

  return finalizeCategoryReport({
    elements,
    fileName: opts.fileName,
    sourceType,
    buildingCategory: 'WAREHOUSE',
    typology: 'industrial_building',
    lengthM,
    widthM,
    floorCount,
    storeyHeightM: eaveHeightM,
    aboveGroundHeightM: eaveHeightM,
    foundationDepthM: 1.2,
    levels,
    xAxes: xCoords.map((coord, idx) => ({
      tag: xTags[idx],
      spacing: idx === 0 ? 0 : Number((coord - xCoords[idx - 1]).toFixed(2)),
      coord,
    })),
    zAxes: zCoords.map((coord, idx) => ({
      tag: zTags[idx],
      spacing: idx === 0 ? 0 : Number((coord - zCoords[idx - 1]).toFixed(2)),
      coord,
    })),
    hasReliableScale,
    scaleLabel: opts.scaleLabel || `Warehouse ${lengthM}m × ${widthM}m (Clear Span ${eaveHeightM}m)`,
    projectId: opts.projectId,
    projectName: opts.projectName,
    extractedNotes: notes,
    colSchedule: [
      {
        tag: 'WH-Portal Col',
        section: '400 × 550 mm (Portal)',
        rebar: 'Steel IPE / 10 T20',
        count: elements.filter((e) => e.category === 'column').length,
        levels: `Clear Height ${eaveHeightM}m`,
      },
    ],
    footingSchedule: [
      {
        tag: 'WH-F1',
        section: '2000 × 2000 × 500 mm',
        depth: '-1.20 m',
        count: elements.filter((e) => e.category === 'foundation').length,
        rebar: 'T16 @ 150mm B/W',
      },
    ],
    slabNote: 'Heavy-Duty 200mm Industrial Slab on Grade + Insulated Roof',
  });
}

/**
 * Generates a COMMERCIAL_BUILDING (Ground retail curtain-wall storefronts + multi-storey frame).
 */
export function generateCommercialBuildingModel(opts: CategoryGenerationOptions): {
  elements: BimElement[];
  report: DrawingAnalysisReport;
} {
  const lengthM = Math.max(12, Math.min(80, Number((opts.lengthM ?? 22).toFixed(2))));
  const widthM = Math.max(10, Math.min(50, Number((opts.widthM ?? 14).toFixed(2))));
  const floorCount = Math.max(2, Math.min(20, Math.round(opts.floorCount ?? 3)));
  const storeyHeightM = Math.max(3.2, Math.min(5.0, Number((opts.storeyHeightM ?? 3.6).toFixed(2))));
  const sourceType = opts.sourceType || 'project_params';
  const status = opts.verifiedStatus || 'estimated';
  const provenance = opts.provenance || 'inferred_parametric';

  const base = buildCalibratedEnvelopeModel({
    fileName: opts.fileName,
    sourceType,
    lengthM,
    widthM,
    floorCount,
    storeyHeightM,
    typology: 'commercial_building',
    hasReliableScale: opts.hasReliableScale ?? true,
    scaleLabel:
      opts.scaleLabel ||
      `Commercial Building ${lengthM}m × ${widthM}m (${floorCount} Floors)`,
    verifiedStatus: status,
    provenance,
    extractedNotes: opts.extractedNotes || [
      `تم توليد نموذج مبنى تجاري (${floorCount} طوابق) بأبعاد ${lengthM}×${widthM} م مع واجهات محلات زجاجية بالدور الأرضي.`,
    ],
  });

  // Add ground-floor commercial storefront glazing panels along South facade
  const confidence = status === 'verified' ? 'confirmed' : 'inferred';
  const boqConfirmed = status === 'verified';
  const completenessPct = status === 'verified' ? 100 : 75;

  const storefrontW = Math.min(lengthM * 0.28, 5.2);
  const storefrontPanels: BimElement[] = [-lengthM * 0.26, lengthM * 0.26].map((sx, idx) => ({
    id: `COMM-STOREFRONT-${idx + 1}`,
    name: `واجهة محلات تجارية زجاجية (${idx + 1})`,
    nameEn: `Commercial Storefront Glazing ${idx + 1}`,
    category: 'glass',
    discipline: 'architectural',
    level: 'ground',
    levelElevation: 0.0,
    gridRef: `SOUTH-SHOP-${idx + 1}`,
    dimensions: {
      length: Number(storefrontW.toFixed(2)),
      width: 0.14,
      height: Number(Math.min(3.2, storeyHeightM - 0.5).toFixed(2)),
    },
    position: {
      x: Number(sx.toFixed(2)),
      y: Number((Math.min(3.2, storeyHeightM - 0.5) / 2).toFixed(3)),
      z: Number((widthM / 2 + 0.08).toFixed(2)),
    },
    volume: Number((storefrontW * 0.14 * 3.0).toFixed(3)),
    surfaceArea: Number((storefrontW * 3.0).toFixed(2)),
    material: 'زجاج واجهات تجارية سيكوريت معزول 12 مم + مقاطع ألمنيوم Curtain Wall',
    complianceCode: 'UAE Green Building Commercial Facade',
    status,
    sourceType,
    confidence,
    provenance,
    completenessPct,
    boqConfirmed,
    openingType: 'curtain',
    drawingRef: opts.fileName,
    properties: { FacadeType: 'Commercial Curtain Wall Storefront' },
  }));

  const combined = applyOpeningDeductions(
    [...base.elements, ...storefrontPanels].map((el) => ({
      ...el,
      projectId: opts.projectId ?? el.projectId,
    }))
  );
  const counts = buildReportCounts(combined);
  const provenanceBreakdown = buildProvenanceBreakdown(combined);

  return {
    elements: combined,
    report: {
      ...base.report,
      projectId: opts.projectId,
      projectName: opts.projectName,
      buildingTypology: 'commercial_building',
      buildingCategory: 'COMMERCIAL_BUILDING',
      drawingTitle: `${opts.projectName || opts.fileName} — بناية تجارية (${floorCount} طوابق)`,
      ...counts,
      complianceScore: counts.realVerificationRatio,
      provenanceBreakdown,
    },
  };
}

/**
 * Generates a residential VILLA BIM model (1F or G+1).
 */
export function generateVillaModel(opts: CategoryGenerationOptions): {
  elements: BimElement[];
  report: DrawingAnalysisReport;
} {
  const floorCount = Math.max(1, Math.min(3, Math.round(opts.floorCount ?? 1)));
  const lengthM = Math.max(7, Math.min(50, Number((opts.lengthM ?? 16).toFixed(2))));
  const widthM = Math.max(7, Math.min(45, Number((opts.widthM ?? 13).toFixed(2))));
  const storeyHeightM = Math.max(3.0, Math.min(4.5, Number((opts.storeyHeightM ?? 3.5).toFixed(2))));
  const sourceType = opts.sourceType || 'project_params';
  const status = opts.verifiedStatus || 'estimated';
  const provenance = opts.provenance || 'inferred_parametric';

  const typology: BuildingTypology =
    floorCount === 1 ? 'villa_1f' : floorCount === 2 ? 'villa_2f' : 'villa_multi';

  const built = buildCalibratedEnvelopeModel({
    fileName: opts.fileName,
    sourceType,
    lengthM,
    widthM,
    floorCount,
    storeyHeightM,
    typology,
    hasReliableScale: opts.hasReliableScale ?? true,
    scaleLabel: opts.scaleLabel,
    verifiedStatus: status,
    provenance,
    extractedNotes: opts.extractedNotes,
  });

  const taggedElements = built.elements.map((el) => ({
    ...el,
    projectId: opts.projectId ?? el.projectId,
    provenance: el.provenance || provenance,
    boqConfirmed: status === 'verified' ? el.boqConfirmed : false,
  }));

  return {
    elements: taggedElements,
    report: {
      ...built.report,
      projectId: opts.projectId,
      projectName: opts.projectName,
      buildingTypology: typology,
      buildingCategory: 'VILLA',
      provenanceBreakdown: buildProvenanceBreakdown(taggedElements),
      modelVerificationStatus: classifyModelVerificationStatus(taggedElements, {
        hasReliableScale: built.report.calibration?.hasReliableScale,
        requiresUserCalibration: built.report.calibration?.requiresUserCalibration,
      }),
    },
  };
}

/**
 * Unified category-driven BIM model generator for all 4 building categories.
 */
export function generateBimForCategory(
  category: BuildingCategory,
  opts: CategoryGenerationOptions
): {
  elements: BimElement[];
  report: DrawingAnalysisReport;
} {
  switch (category) {
    case 'BOUNDARY_WALL_GUARD':
      return generateBoundaryWallAndGuardModel(opts);
    case 'WAREHOUSE':
      return generateWarehouseModel(opts);
    case 'COMMERCIAL_BUILDING':
      return generateCommercialBuildingModel(opts);
    case 'VILLA':
    default:
      return generateVillaModel(opts);
  }
}
