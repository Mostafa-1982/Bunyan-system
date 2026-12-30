import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Compass,
  Edit3,
  History,
  Layers,
  MapPin,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Undo2,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { getAllMunicipalityReferences } from '../data/municipalityReferencePoints';
import {
  canUserRevertChangeLog,
  convertCoordinateWithEngine,
  previewCoordinateEdit,
} from '../services/coordinateEditorEngine';
import {
  CoordinateEditReviewStatus,
  EditableCoordinateRecordType,
  MunicipalityReferenceId,
} from '../types';

interface SelectableTargetRecord {
  recordType: EditableCoordinateRecordType;
  recordId: string;
  recordLabel: string;
  municipality: string;
  community?: string;
  plotNumber?: string;
  classification: 'cadastral_plot' | 'community_centroid' | 'municipality_building_reference';
  lat: number;
  lng: number;
}

const EDITOR_MAP_CONTAINER_ID = 'leaflet-coordinate-editor-map';

export const CoordinateEditor: React.FC = () => {
  const {
    language,
    user,
    officeName,
    activeResult,
    history,
    municipalityOverrides,
    coordinateChangeLog,
    isCoordinateEditorOpen,
    coordinateEditorTarget,
    closeCoordinateEditor,
    applyCoordinateEdit,
    revertCoordinateEdit,
  } = useAppStore();

  const isAr = language === 'ar';

  const municipalityRefs = useMemo(
    () => getAllMunicipalityReferences(municipalityOverrides),
    [municipalityOverrides]
  );

  // Build unified selectable records list (plots + 9 municipality HQs)
  const plotOptions = useMemo<SelectableTargetRecord[]>(() => {
    const items: SelectableTargetRecord[] = [];
    const seenKeys = new Set<string>();

    if (activeResult) {
      const existingMatch = history.find(
        (h) =>
          h.plotNumber === activeResult.plotNumber &&
          h.community === activeResult.community &&
          h.municipality === activeResult.municipality
      );
      const id = existingMatch?.id || 'active-plot';
      const key = `${activeResult.municipality}|${activeResult.community}|${activeResult.plotNumber}`;
      seenKeys.add(key);
      items.push({
        recordType: 'plot',
        recordId: id,
        recordLabel: isAr
          ? `قطعة ${activeResult.plotNumber} — ${activeResult.community} (${activeResult.municipality})`
          : `Plot ${activeResult.plotNumber} — ${activeResult.community} (${activeResult.municipality})`,
        municipality: activeResult.municipality,
        community: activeResult.community,
        plotNumber: activeResult.plotNumber,
        classification:
          activeResult.classification === 'cadastral_plot'
            ? 'cadastral_plot'
            : 'community_centroid',
        lat: existingMatch?.lat ?? activeResult.lat,
        lng: existingMatch?.lng ?? activeResult.lng,
      });
    }

    for (const h of history) {
      const key = `${h.municipality}|${h.community}|${h.plotNumber}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      items.push({
        recordType: 'plot',
        recordId: h.id,
        recordLabel: isAr
          ? `قطعة ${h.plotNumber} — ${h.community} (${h.municipality})`
          : `Plot ${h.plotNumber} — ${h.community} (${h.municipality})`,
        municipality: h.municipality,
        community: h.community,
        plotNumber: h.plotNumber,
        classification:
          h.classification === 'cadastral_plot'
            ? 'cadastral_plot'
            : 'community_centroid',
        lat: h.lat,
        lng: h.lng,
      });
    }
    return items;
  }, [activeResult, history, isAr]);

  const munOptions = useMemo<SelectableTargetRecord[]>(
    () =>
      municipalityRefs.map((ref) => ({
        recordType: 'municipality_reference',
        recordId: ref.id,
        recordLabel: isAr ? `${ref.nameAr} (${ref.id})` : `${ref.nameEn} (${ref.id})`,
        municipality: ref.canonicalMunicipality,
        classification: 'municipality_building_reference',
        lat: ref.latitude,
        lng: ref.longitude,
      })),
    [municipalityRefs, isAr]
  );

  const [selectedType, setSelectedType] =
    useState<EditableCoordinateRecordType>('plot');
  const [selectedRecordId, setSelectedRecordId] = useState<string>('');

  // Form states
  const [latInput, setLatInput] = useState<string>('');
  const [lngInput, setLngInput] = useState<string>('');
  const [utmEastingInput, setUtmEastingInput] = useState<string>('');
  const [utmNorthingInput, setUtmNorthingInput] = useState<string>('');
  const [utmError, setUtmError] = useState<string | null>(null);
  const [reason, setReason] = useState<string>('');
  const [editSource, setEditSource] = useState<string>('map_picker');
  const [reviewStatus, setReviewStatus] =
    useState<CoordinateEditReviewStatus>('pending_review');
  const [showConfirmStep, setShowConfirmStep] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [showAllLogs, setShowAllLogs] = useState<boolean>(false);

  // Determine active record object
  const activeTarget = useMemo<SelectableTargetRecord | null>(() => {
    const pool = selectedType === 'plot' ? plotOptions : munOptions;
    return pool.find((r) => r.recordId === selectedRecordId) || pool[0] || null;
  }, [selectedType, selectedRecordId, plotOptions, munOptions]);

  // Sync incoming target when modal opens
  useEffect(() => {
    if (!isCoordinateEditorOpen) return;
    setStatusFeedback(null);
    setShowConfirmStep(false);
    setUtmError(null);

    if (coordinateEditorTarget?.recordType === 'plot' && plotOptions.length > 0) {
      setSelectedType('plot');
      const requestedId =
        coordinateEditorTarget.plotId ||
        (coordinateEditorTarget.plot
          ? plotOptions.find(
              (p) =>
                p.plotNumber === coordinateEditorTarget.plot?.plotNumber &&
                p.community === coordinateEditorTarget.plot?.community &&
                p.municipality === coordinateEditorTarget.plot?.municipality
            )?.recordId
          : undefined);
      setSelectedRecordId(requestedId || plotOptions[0].recordId);
    } else if (coordinateEditorTarget?.recordType === 'municipality_reference') {
      setSelectedType('municipality_reference');
      const refId: MunicipalityReferenceId =
        coordinateEditorTarget.municipalityRefId || 'mun_sharjah_city';
      setSelectedRecordId(refId);
    } else if (plotOptions.length > 0) {
      setSelectedType('plot');
      setSelectedRecordId(plotOptions[0].recordId);
    } else {
      setSelectedType('municipality_reference');
      setSelectedRecordId('mun_sharjah_city');
    }
  }, [isCoordinateEditorOpen, coordinateEditorTarget, plotOptions]);

  // Sync lat/lng inputs when selected target changes
  useEffect(() => {
    if (!activeTarget) return;
    setLatInput(activeTarget.lat.toFixed(6));
    setLngInput(activeTarget.lng.toFixed(6));
    const utmConv = convertCoordinateWithEngine('wgs84_to_utm', {
      lat: activeTarget.lat,
      lng: activeTarget.lng,
    });
    if (utmConv.ok) {
      setUtmEastingInput(utmConv.easting.toFixed(2));
      setUtmNorthingInput(utmConv.northing.toFixed(2));
    }
    setUtmError(null);
    setShowConfirmStep(false);
  }, [activeTarget?.recordId, activeTarget?.lat, activeTarget?.lng]);

  // Live preview calculation
  const preview = useMemo(() => {
    if (!activeTarget) return null;
    return previewCoordinateEdit({
      recordType: activeTarget.recordType,
      recordId: activeTarget.recordId,
      recordLabel: activeTarget.recordLabel,
      municipality: activeTarget.municipality,
      community: activeTarget.community,
      plotNumber: activeTarget.plotNumber,
      classification: activeTarget.classification,
      previousLat: activeTarget.lat,
      previousLng: activeTarget.lng,
      candidateLat: latInput,
      candidateLng: lngInput,
      overrides: municipalityOverrides,
    });
  }, [activeTarget, latInput, lngInput, municipalityOverrides]);

  // Interactive Leaflet Map inside Editor Modal
  const mapRef = useRef<L.Map | null>(null);
  const candidateMarkerRef = useRef<L.Marker | null>(null);
  const lineRef = useRef<L.Polyline | null>(null);

  useEffect(() => {
    if (!isCoordinateEditorOpen || !activeTarget) return;
    const container = document.getElementById(EDITOR_MAP_CONTAINER_ID) as
      | (HTMLElement & { _leaflet_id?: number | null })
      | null;
    if (!container) return;

    if (mapRef.current) {
      try {
        mapRef.current.remove();
      } catch (_) {}
      mapRef.current = null;
    }
    if (container._leaflet_id) {
      container._leaflet_id = null;
    }

    const startLat = preview?.newLat ?? activeTarget.lat;
    const startLng = preview?.newLng ?? activeTarget.lng;

    const map = L.map(container, {
      center: [startLat, startLng],
      zoom: 15,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    // Original coordinate fixed pin
    const origIcon = L.divIcon({
      className: 'editor-orig-pin',
      html: `<div style="background:#334155;color:#F8FAFC;border:2px solid #94A3B8;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700;white-space:nowrap;transform:translate(-50%,-100%);">الحالي</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker([activeTarget.lat, activeTarget.lng], { icon: origIcon }).addTo(map);

    // Candidate draggable pin
    const candIcon = L.divIcon({
      className: 'editor-cand-pin',
      html: `<div style="background:#D97706;color:#FFFFFF;border:2px solid #FEF3C7;padding:4px 9px;border-radius:7px;font-size:11px;font-weight:800;white-space:nowrap;transform:translate(-50%,-100%);box-shadow:0 4px 12px rgba(0,0,0,0.35);">الموقع الجديد ✎</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    const candMarker = L.marker([startLat, startLng], {
      icon: candIcon,
      draggable: true,
    }).addTo(map);

    const comparisonLine = L.polyline(
      [
        [activeTarget.lat, activeTarget.lng],
        [startLat, startLng],
      ],
      {
        color: '#D97706',
        weight: 2,
        dashArray: '5, 6',
      }
    ).addTo(map);

    const updateFromLatLng = (newLat: number, newLng: number) => {
      const fixedLat = newLat.toFixed(6);
      const fixedLng = newLng.toFixed(6);
      setLatInput(fixedLat);
      setLngInput(fixedLng);
      const utmRes = convertCoordinateWithEngine('wgs84_to_utm', {
        lat: Number(fixedLat),
        lng: Number(fixedLng),
      });
      if (utmRes.ok) {
        setUtmEastingInput(utmRes.easting.toFixed(2));
        setUtmNorthingInput(utmRes.northing.toFixed(2));
        setUtmError(null);
      }
      setEditSource('map_picker');
      setShowConfirmStep(false);
      setStatusFeedback(null);
    };

    candMarker.on('dragend', () => {
      const pos = candMarker.getLatLng();
      updateFromLatLng(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      updateFromLatLng(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    candidateMarkerRef.current = candMarker;
    lineRef.current = comparisonLine;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      clearTimeout(timer);
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch (_) {}
        mapRef.current = null;
      }
      if (container && container._leaflet_id) {
        container._leaflet_id = null;
      }
    };
  }, [isCoordinateEditorOpen, activeTarget?.recordId]);

  // Synchronize marker & polyline when WGS84 inputs update
  useEffect(() => {
    if (!mapRef.current || !candidateMarkerRef.current || !lineRef.current || !activeTarget) {
      return;
    }
    if (preview?.valid && preview.newLat !== null && preview.newLng !== null) {
      candidateMarkerRef.current.setLatLng([preview.newLat, preview.newLng]);
      lineRef.current.setLatLngs([
        [activeTarget.lat, activeTarget.lng],
        [preview.newLat, preview.newLng],
      ]);
      mapRef.current.panTo([preview.newLat, preview.newLng]);
    }
  }, [preview?.newLat, preview?.newLng, preview?.valid, activeTarget?.lat, activeTarget?.lng]);

  // Bidirectional WGS84 -> UTM sync when typing lat/lng manually
  const handleManualLatLngChange = (nextLat: string, nextLng: string) => {
    setLatInput(nextLat);
    setLngInput(nextLng);
    setShowConfirmStep(false);
    setStatusFeedback(null);
    const res = convertCoordinateWithEngine('wgs84_to_utm', {
      lat: nextLat,
      lng: nextLng,
    });
    if (res.ok) {
      setUtmEastingInput(res.easting.toFixed(2));
      setUtmNorthingInput(res.northing.toFixed(2));
      setUtmError(null);
    }
  };

  // Convert UTM Zone 40N -> WGS84 using verified coordinateConversion engine
  const handleConvertFromUtm = () => {
    const res = convertCoordinateWithEngine('utm_to_wgs84', {
      easting: utmEastingInput,
      northing: utmNorthingInput,
      zoneNumber: 40,
    });
    if (!res.ok) {
      setUtmError(isAr ? res.errorAr : res.errorEn);
      return;
    }
    setUtmError(null);
    setLatInput(res.lat.toFixed(6));
    setLngInput(res.lng.toFixed(6));
    setEditSource('utm_40n_conversion');
    setShowConfirmStep(false);
    setStatusFeedback(null);
  };

  const handleResetInputs = () => {
    if (!activeTarget) return;
    handleManualLatLngChange(
      activeTarget.lat.toFixed(6),
      activeTarget.lng.toFixed(6)
    );
    setReason('');
    setShowConfirmStep(false);
    setStatusFeedback(null);
  };

  const handleProceedToConfirm = () => {
    setStatusFeedback(null);
    if (!preview || !preview.valid || !preview.canSave) {
      setStatusFeedback({
        type: 'error',
        message:
          (isAr ? preview?.errorAr : preview?.errorEn) ||
          (isAr ? 'يرجى التحقق من صحة الإحداثيات أولاً.' : 'Invalid candidate coordinates.'),
      });
      return;
    }
    if (!reason.trim() || reason.trim().length < 3) {
      setStatusFeedback({
        type: 'error',
        message: isAr
          ? 'يرجى إدخال سبب التعديل (3 أحرف على الأقل) لتوثيقه في سجل التغييرات.'
          : 'Please provide an edit reason (minimum 3 characters) for audit logging.',
      });
      return;
    }
    setShowConfirmStep(true);
  };

  const handleConfirmSave = async () => {
    if (!activeTarget || !preview || !preview.canSave) return;
    setIsSaving(true);
    setStatusFeedback(null);
    try {
      const { changeLog, syncedToCloud } = await applyCoordinateEdit({
        recordType: activeTarget.recordType,
        recordId: activeTarget.recordId,
        recordLabel: activeTarget.recordLabel,
        municipality: activeTarget.municipality,
        community: activeTarget.community,
        plotNumber: activeTarget.plotNumber,
        preview,
        reason,
        editSource,
        reviewStatus,
      });

      setShowConfirmStep(false);
      setReason('');
      setStatusFeedback({
        type: 'success',
        message: syncedToCloud
          ? isAr
            ? `تم حفظ التعديل وتوثيق سجل المراجعة (${changeLog.id}) ومزامنته.`
            : `Edit saved and logged (${changeLog.id}).`
          : isAr
          ? `تم حفظ التعديل محلياً وإدراجه في طابور المزامنة السحابية (${changeLog.id}).`
          : `Edit saved locally and queued for cloud sync (${changeLog.id}).`,
      });
    } catch (err) {
      setStatusFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : isAr
            ? 'تعذر حفظ التعديل.'
            : 'Failed to save edit.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRevertEntry = async (logId: string) => {
    setStatusFeedback(null);
    try {
      const { revertLog } = await revertCoordinateEdit(logId);
      setStatusFeedback({
        type: 'success',
        message: isAr
          ? `تمت استعادة الإحداثي السابق بنجاح وإضافة سجل تدقيق جديد (${revertLog.id}).`
          : `Coordinates reverted and logged (${revertLog.id}).`,
      });
    } catch (err) {
      setStatusFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : isAr
            ? 'تعذر تنفيذ التراجع عن التعديل.'
            : 'Failed to revert coordinate change.',
      });
    }
  };

  const visibleLogs = useMemo(() => {
    if (showAllLogs || !activeTarget) return coordinateChangeLog;
    return coordinateChangeLog.filter(
      (entry) =>
        entry.recordId === activeTarget.recordId ||
        (activeTarget.plotNumber &&
          entry.plotNumber === activeTarget.plotNumber &&
          entry.community === activeTarget.community &&
          entry.municipality === activeTarget.municipality)
    );
  }, [coordinateChangeLog, activeTarget, showAllLogs]);

  if (!isCoordinateEditorOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
      onClick={closeCoordinateEditor}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'محرر وتوثيق الإحداثيات' : 'Coordinate Editor'}
        className="w-full max-w-5xl bg-white dark:bg-[#10192A] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#002B49] dark:bg-blue-600/20 text-[#D97706] flex items-center justify-center border border-[#002B49]/20">
              <Edit3 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#002B49] dark:text-[#F8FAFC]">
                {isAr ? 'محرر وتوثيق الإحداثيات المساحية' : 'Coordinate Editor & Audit Engine'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAr
                  ? 'تعديل خاضع للتحقق من حدود الشارقة وUTM Zone 40N مع سجل تغييرات غير قابل للحذف'
                  : 'Sharjah boundary-checked editing & UTM 40N conversion with immutable audit log'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              {user ? user.email || user.displayName : officeName || (isAr ? 'مستخدم ضيف' : 'Guest')}
            </span>
            <button
              type="button"
              onClick={closeCoordinateEditor}
              aria-label={isAr ? 'إغلاق محرر الإحداثيات' : 'Close Coordinate Editor'}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
          {/* Status Feedback Toast Banner */}
          {statusFeedback && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold flex items-start gap-2 ${
                statusFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-red-50 dark:bg-red-950/50 border-red-300 dark:border-red-800 text-red-900 dark:text-red-200'
              }`}
            >
              {statusFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <span>{statusFeedback.message}</span>
            </div>
          )}

          {/* Target Record Selector */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={plotOptions.length === 0}
                  onClick={() => {
                    setSelectedType('plot');
                    if (plotOptions[0]) setSelectedRecordId(plotOptions[0].recordId);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                    selectedType === 'plot'
                      ? 'bg-[#002B49] text-white border-[#002B49] dark:bg-blue-600 dark:border-blue-600'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  } ${plotOptions.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {isAr ? `قطع الأراضي (${plotOptions.length})` : `Land Plots (${plotOptions.length})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedType('municipality_reference');
                    setSelectedRecordId(munOptions[0]?.recordId || 'mun_sharjah_city');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                    selectedType === 'municipality_reference'
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>
                    {isAr ? 'مراجع البلديات التسع (9)' : '9 Municipality HQs'}
                  </span>
                </button>
              </div>

              {activeTarget && (
                <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                  {activeTarget.classification}
                </span>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                {selectedType === 'plot'
                  ? isAr
                    ? 'اختر قطعة الأرض المراد تعديل إحداثياتها'
                    : 'Select Plot to Edit'
                  : isAr
                  ? 'اختر مبنى البلدية المرجعي'
                  : 'Select Municipality HQ Reference'}
              </label>
              <select
                value={activeTarget?.recordId || ''}
                onChange={(e) => setSelectedRecordId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100"
              >
                {(selectedType === 'plot' ? plotOptions : munOptions).map((opt) => (
                  <option key={opt.recordId} value={opt.recordId}>
                    {opt.recordLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeTarget && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left Column: Manual WGS84 + UTM 40N + Metadata */}
              <div className="lg:col-span-6 space-y-4">
                {/* WGS84 Input Box */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#002B49] dark:text-[#38BDF8] flex items-center gap-1.5">
                      <Compass className="w-4 h-4 text-[#0D9488]" />
                      <span>{isAr ? 'الإدخال اليدوي (WGS84 Lat/Lng)' : 'Manual WGS84 Input'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleResetInputs}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{isAr ? 'استعادة القيمة الحالية' : 'Reset'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 direction-ltr">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Latitude (N)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label="New Latitude WGS84"
                        value={latInput}
                        onChange={(e) => {
                          setEditSource('manual_wgs84');
                          handleManualLatLngChange(e.target.value, lngInput);
                        }}
                        className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-mono font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Longitude (E)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label="New Longitude WGS84"
                        value={lngInput}
                        onChange={(e) => {
                          setEditSource('manual_wgs84');
                          handleManualLatLngChange(latInput, e.target.value);
                        }}
                        className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-mono font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {/* UTM Zone 40N Converter Box */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-[#D97706]" />
                      <span>
                        {isAr ? 'التحويل المساحي من/إلى UTM Zone 40N' : 'UTM Zone 40N Conversion'}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      EPSG:32640
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 direction-ltr">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Easting (X) m
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label="UTM Easting X"
                        value={utmEastingInput}
                        onChange={(e) => setUtmEastingInput(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Northing (Y) m
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label="UTM Northing Y"
                        value={utmNorthingInput}
                        onChange={(e) => setUtmNorthingInput(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleConvertFromUtm}
                      className="px-3 py-1.5 rounded-lg bg-[#002B49] hover:bg-[#001D38] dark:bg-blue-600 text-white text-xs font-bold transition cursor-pointer"
                    >
                      {isAr ? 'تحويل UTM 40N ➔ WGS84' : 'Convert UTM 40N ➔ WGS84'}
                    </button>
                    {utmError && (
                      <span className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                        {utmError}
                      </span>
                    )}
                  </div>
                </div>

                {/* Before / After Preview Diff & Boundary Screening */}
                {preview && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                      preview.canSave
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                        : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/70'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                        <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
                        <span>{isAr ? 'مقارنة الإحداثيات الحالية والجديدة' : 'Before vs After Diff'}</span>
                      </span>
                      {preview.shiftDistanceMeters !== null && (
                        <span className="font-mono text-[11px] font-extrabold text-[#D97706]">
                          Δ {preview.shiftDistanceMeters.toLocaleString('en-US')} m
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] font-mono direction-ltr">
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700">
                        <div className="text-slate-400 font-sans font-bold">
                          {isAr ? 'الإحداثي الحالي' : 'Previous'}
                        </div>
                        <div className="font-bold text-slate-800 dark:text-slate-200">
                          {preview.previousLat.toFixed(6)}, {preview.previousLng.toFixed(6)}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          E {preview.previousEasting.toFixed(1)} / N {preview.previousNorthing.toFixed(1)}
                        </div>
                      </div>

                      <div className="p-2 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700">
                        <div className="text-[#D97706] font-sans font-bold">
                          {isAr ? 'الإحداثي الجديد' : 'New Candidate'}
                        </div>
                        <div className="font-bold text-slate-900 dark:text-white">
                          {preview.newLat !== null && preview.newLng !== null
                            ? `${preview.newLat.toFixed(6)}, ${preview.newLng.toFixed(6)}`
                            : 'Invalid'}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {preview.newEasting !== null && preview.newNorthing !== null
                            ? `E ${preview.newEasting.toFixed(1)} / N ${preview.newNorthing.toFixed(1)}`
                            : '—'}
                        </div>
                      </div>
                    </div>

                    {preview.nearestMunicipalityNameAr && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        {isAr ? 'أقرب مبنى بلدية للموقع الجديد:' : 'Nearest municipality HQ:'}{' '}
                        <strong>{preview.nearestMunicipalityNameAr}</strong> (
                        {preview.nearestMunicipalityDistanceKm?.toFixed(2)} km)
                      </div>
                    )}

                    {(isAr ? preview.warningsAr : preview.warningsEn).map((w, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Edit Metadata & Justification */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isAr ? 'مصدر التعديل' : 'Edit Source'} *
                      </label>
                      <select
                        value={editSource}
                        onChange={(e) => setEditSource(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                      >
                        <option value="map_picker">
                          {isAr ? 'تحديد تفاعلي على الخريطة' : 'Interactive Map Picker'}
                        </option>
                        <option value="manual_wgs84">
                          {isAr ? 'إدخال يدوي WGS84' : 'Manual WGS84 Entry'}
                        </option>
                        <option value="utm_40n_conversion">
                          {isAr ? 'تحويل UTM Zone 40N' : 'UTM Zone 40N Conversion'}
                        </option>
                        <option value="field_gps_check">
                          {isAr ? 'مطابقة ميدانية GPS' : 'Field GPS Check'}
                        </option>
                        <option value="official_sketch_ref">
                          {isAr ? 'مرجع مخطط مساحي مرفق' : 'Survey Sketch Reference'}
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isAr ? 'حالة المراجعة' : 'Review Status'}
                      </label>
                      <select
                        value={reviewStatus}
                        onChange={(e) =>
                          setReviewStatus(e.target.value as CoordinateEditReviewStatus)
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                      >
                        <option value="pending_review">
                          {isAr ? 'قيد المراجعة (pending_review)' : 'Pending Review'}
                        </option>
                        <option value="reviewed">
                          {isAr ? 'تمت المراجعة (reviewed)' : 'Reviewed'}
                        </option>
                        <option value="approved">
                          {isAr ? 'معتمد داخلياً (approved)' : 'Approved'}
                        </option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {isAr ? 'سبب التعديل (إلزامي للتوثيق)' : 'Edit Reason (Required)'} *
                    </label>
                    <input
                      type="text"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder={
                        isAr
                          ? 'مثال: تصحيح تمركز المدخل وفق المعاينة الميدانية...'
                          : 'e.g., Field alignment adjustment based on site check...'
                      }
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {/* Action Buttons with Confirmation Gate */}
                  {!showConfirmStep ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleProceedToConfirm}
                        className="flex-1 min-w-[180px] h-10 px-4 rounded-xl bg-[#002B49] hover:bg-[#001D38] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
                      >
                        <Save className="w-4 h-4 text-[#D97706]" />
                        <span>
                          {isAr ? 'معاينة قبل الحفظ والتوثيق' : 'Preview & Confirm Save'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={closeCoordinateEditor}
                        className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 space-y-2.5">
                      <div className="text-xs font-bold text-amber-950 dark:text-amber-200 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                        <span>
                          {isAr
                            ? 'تأكيد قبل الحفظ: سيتم تحديث الإحداثيات وإنشاء سجل تدقيق غير قابل للحذف في CoordinateChangeLog. لا يرفع هذا التعديل صفة الاعتماد الرسمي دون مستند مساحي.'
                            : 'Pre-save confirmation: Coordinates will be updated with an immutable audit entry in CoordinateChangeLog.'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={handleConfirmSave}
                          className="flex-1 h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {isSaving
                              ? isAr
                                ? 'جارٍ الحفظ...'
                                : 'Saving...'
                              : isAr
                              ? 'تأكيد وحفظ التعديل نهائياً'
                              : 'Confirm & Save Edit'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowConfirmStep(false)}
                          className="h-9 px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          {isAr ? 'تراجع' : 'Back'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Interactive Map Picker + Immutable Change Log */}
              <div className="lg:col-span-6 space-y-4">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {isAr
                        ? 'التحديد التفاعلي على الخريطة (اضغط أو اسحب المؤشر البرتقالي)'
                        : 'Interactive Map Picker (Click or drag marker)'}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">WGS84 / 40N</span>
                  </div>
                  <div
                    id={EDITOR_MAP_CONTAINER_ID}
                    className="w-full h-[270px] sm:h-[310px] rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-900"
                  />
                </div>

                {/* Immutable Audit Log Panel */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#002B49] dark:text-[#38BDF8]">
                      <History className="w-4 h-4 text-[#D97706]" />
                      <span>
                        {isAr
                          ? `سجل التعديلات غير القابل للحذف (${visibleLogs.length})`
                          : `Immutable Audit Log (${visibleLogs.length})`}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAllLogs(!showAllLogs)}
                      className="text-[11px] font-bold text-[#0F766E] dark:text-[#5EEAD4] hover:underline cursor-pointer"
                    >
                      {showAllLogs
                        ? isAr
                          ? 'تصفية لهذا السجل فقط'
                          : 'Filter Current'
                        : isAr
                        ? 'عرض كامل السجل'
                        : 'Show All'}
                    </button>
                  </div>

                  {visibleLogs.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
                      {isAr
                        ? 'لا توجد تعديلات إحداثيات مسجلة لهذا السجل بعد.'
                        : 'No coordinate edits recorded for this item yet.'}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                      {visibleLogs.map((entry) => {
                        const revertPerm = canUserRevertChangeLog(
                          entry,
                          user?.uid ?? null
                        );
                        return (
                          <div
                            key={entry.id}
                            className="p-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-slate-100">
                                {entry.recordLabel}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                    entry.actionType === 'revert'
                                      ? 'bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-200'
                                      : 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200'
                                  }`}
                                >
                                  {entry.actionType}
                                </span>
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                  {entry.reviewStatus}
                                </span>
                              </div>
                            </div>

                            <div className="font-mono text-[10px] text-slate-600 dark:text-slate-300 direction-ltr">
                              {entry.previousLat.toFixed(6)}, {entry.previousLng.toFixed(6)}{' '}
                              ➔{' '}
                              <strong className="text-[#D97706]">
                                {entry.newLat.toFixed(6)}, {entry.newLng.toFixed(6)}
                              </strong>
                            </div>

                            <div className="text-slate-700 dark:text-slate-300">
                              <strong>{isAr ? 'السبب:' : 'Reason:'}</strong> {entry.reason}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-slate-500 flex-wrap">
                              <span>
                                {entry.editedByLabel} • {entry.editSource} •{' '}
                                {new Date(entry.editedAt).toLocaleString(
                                  isAr ? 'ar-AE' : 'en-US'
                                )}
                              </span>

                              {revertPerm.allowed && (
                                <button
                                  type="button"
                                  onClick={() => handleRevertEntry(entry.id)}
                                  className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                                >
                                  <Undo2 className="w-3 h-3" />
                                  <span>
                                    {isAr ? 'التراجع عن هذا التعديل' : 'Revert'}
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
