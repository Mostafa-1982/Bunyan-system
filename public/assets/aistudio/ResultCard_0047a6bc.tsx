import React, { useEffect, useRef, useState, useMemo } from 'react';
import { LocationResult } from '../types';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import { LeafletMap } from './LeafletMap';
import { GoogleMapsView } from './GoogleMapsView';
import { PlotSurroundingsCard } from './PlotSurroundingsCard';
import { exportPlotToPDF, printDocumentIsolated } from '../services/pdfExport';
import { latLngToUTM, toDMS } from '../utils/coordinateConversion';
import { getZoningInfo } from '../data/zoningData';
import {
  ExternalLink,
  Share2,
  FileDown,
  Printer,
  Check,
  Compass,
  Info,
  Building2,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Layers,
  Copy,
  MessageSquare,
  FileText,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Edit3,
  AlertTriangle,
} from 'lucide-react';
import logoIcon from '../assets/images/logo-icon.png';

interface ResultCardProps {
  result: LocationResult;
}

export const ResultCard: React.FC<ResultCardProps> = ({ result }) => {
  const {
    language,
    officeName,
    defaultMapApp,
    resetPlotSearch,
    addPlotToHistory,
    openCoordinateEditor,
  } = useAppStore();
  const t = translations[language];
  const isAr = language === 'ar';

  const [copied, setCopied] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfSuccess, setPdfSuccess] = useState(false);
  const [showDocumentation, setShowDocumentation] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [mapEngine, setMapEngine] = useState<'google' | 'leaflet'>(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY ? 'google' : 'leaflet'
  );

  useEffect(() => {
    if (!showPrintModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPrintModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPrintModal]);

  // In-session editable fields for contractor statement
  const [ownerName, setOwnerName] = useState(result.ownerName || '');
  const [landAreaSqFt, setLandAreaSqFt] = useState(result.landAreaSqFt || '');
  const [landAreaSqM, setLandAreaSqM] = useState(result.landAreaSqM || '');
  const [deedNumber, setDeedNumber] = useState(result.deedNumber || '');
  const [contractorNotes, setContractorNotes] = useState(result.contractorNotes || '');

  useEffect(() => {
    setOwnerName(result.ownerName || '');
    setLandAreaSqFt(result.landAreaSqFt || '');
    setLandAreaSqM(result.landAreaSqM || '');
    setDeedNumber(result.deedNumber || '');
    setContractorNotes(result.contractorNotes || '');
  }, [
    result.municipality,
    result.community,
    result.plotNumber,
    result.ownerName,
    result.landAreaSqFt,
    result.landAreaSqM,
    result.deedNumber,
    result.contractorNotes,
  ]);

  const printContainerRef = useRef<HTMLDivElement>(null);

  // Geodetic calculations
  const utm = useMemo(
    () => latLngToUTM(result.lat, result.lng),
    [result.lat, result.lng]
  );
  const dmsLat = useMemo(() => toDMS(result.lat, true), [result.lat]);
  const dmsLng = useMemo(() => toDMS(result.lng, false), [result.lng]);
  const zoning = useMemo(
    () => getZoningInfo(result.municipality, result.community),
    [result.municipality, result.community]
  );

  const formattedCoords = `${result.lat.toFixed(6)}, ${result.lng.toFixed(6)}`;

  // Determine iOS device
  const isIOS =
    typeof navigator !== 'undefined' &&
    /iphone|ipad|ipod/.test(navigator.userAgent.toLowerCase());

  // Apple Maps URL
  const appleMapsUrl = isIOS
    ? `maps://?ll=${result.lat},${result.lng}&q=${encodeURIComponent(
        `قطعة ${result.plotNumber} - ${result.community}`
      )}&z=17`
    : `https://maps.apple.com/?ll=${result.lat},${result.lng}&q=${encodeURIComponent(
        `قطعة ${result.plotNumber} - ${result.community}`
      )}&z=17`;

  // Google Maps URL
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${result.lat},${result.lng}`;

  // WhatsApp official inquiry to Sharjah Town Planning and Survey (SDTPS)
  const whatsappQueryText = `السلام عليكم، استفسار عن موقع قطعة أرض:\n• بلدية: ${result.municipality}\n• منطقة: ${result.community}\n• رقم القطعة: ${result.plotNumber}\n• إحداثيات: ${formattedCoords}`;
  const sdtpsWhatsAppUrl = `https://wa.me/97165123333?text=${encodeURIComponent(
    whatsappQueryText
  )}`;

  // Share text
  const shareText = `قطعة ${result.plotNumber} - ${result.community}, ${result.municipality}\nإحداثيات GPS: ${formattedCoords}\nنظام UTM 40N: E ${utm.easting.toFixed(2)} / N ${utm.northing.toFixed(2)}\nرابط الخريطة: https://www.google.com/maps/search/?api=1&query=${result.lat},${result.lng}`;

  const handleShare = async () => {
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleCopyCoords = async () => {
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(formattedCoords);
        setCopiedCoords(true);
        setTimeout(() => setCopiedCoords(false), 2000);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleAreaSqFtChange = (val: string) => {
    setLandAreaSqFt(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      setLandAreaSqM((num / 10.7639).toFixed(1));
    } else {
      setLandAreaSqM('');
    }
  };

  const handleAreaSqMChange = (val: string) => {
    setLandAreaSqM(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      setLandAreaSqFt((num * 10.7639).toFixed(0));
    } else {
      setLandAreaSqFt('');
    }
  };

  const handlePrint = () => {
    setShowPrintModal(true);
    setTimeout(() => {
      const el = document.getElementById('printable-statement-container') || printContainerRef.current;
      printDocumentIsolated(el);
    }, 250);
  };

  const handlePdfExport = async () => {
    setIsExportingPdf(true);
    const updatedResult: LocationResult = {
      ...result,
      ownerName: ownerName.trim() || undefined,
      landAreaSqFt: landAreaSqFt.trim() || undefined,
      landAreaSqM: landAreaSqM.trim() || undefined,
      deedNumber: deedNumber.trim() || undefined,
      contractorNotes: contractorNotes.trim() || undefined,
    };

    try {
      await addPlotToHistory(updatedResult, {
        ownerName: ownerName.trim() || undefined,
        landAreaSqFt: landAreaSqFt.trim() || undefined,
        landAreaSqM: landAreaSqM.trim() || undefined,
        deedNumber: deedNumber.trim() || undefined,
        contractorNotes: contractorNotes.trim() || undefined,
      });
    } catch (e) {
      console.warn('Could not update history on export:', e);
    }

    try {
      const el = document.getElementById('printable-statement-container') || printContainerRef.current;
      const ok = await exportPlotToPDF(updatedResult, officeName, el);
      if (ok) {
        setPdfSuccess(true);
        setTimeout(() => setPdfSuccess(false), 3000);
      }
    } catch (e) {
      console.error('PDF export error:', e);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const currentDateFormatted = new Date().toLocaleDateString(
    language === 'ar' ? 'ar-AE' : 'en-US',
    {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }
  );

  return (
    <div id="results-section" className="scroll-mt-20 space-y-4 animate-in fade-in duration-300">
      {/* Main Inspection Console Card */}
      <div className="bg-white dark:bg-[#071124]/90 twin-glass twin-glass-accent-top rounded-2xl shadow-sm border border-slate-200/90 dark:border-cyan-500/25 p-5 sm:p-6 md:p-7">
        {/* Top Identification Dossier */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-cyan-500/15">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-[11px] font-mono font-bold tracking-wider text-slate-600 dark:text-cyan-400">
                PARCEL DOSSIER
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>

              {/* Exact Cadastral Precision Badge */}
              {result.classification === 'cadastral_plot' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold bg-[#D97706]/10 dark:bg-amber-500/15 text-[#D97706] dark:text-[#F59E0B] border border-[#D97706]/30 dark:border-amber-400/35">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>مرجع مقدّم للقطعة (User-Provided Plot Ref)</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold bg-blue-50 dark:bg-cyan-500/15 text-blue-700 dark:text-cyan-300 border border-blue-200 dark:border-cyan-400/35">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>مركز منطقة استرشادي (Community Centroid)</span>
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-3xl sm:text-4xl font-black text-[#002B49] dark:text-[#38BDF8] font-mono tracking-tight tabular-nums dark:drop-shadow-[0_0_14px_rgba(56,189,248,0.28)]">
                {result.plotNumber}
              </span>
              <span className="text-base sm:text-lg font-bold text-slate-700 dark:text-slate-100">
                {result.community} · {result.municipality}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => openCoordinateEditor({ recordType: 'plot', plot: result })}
              className="flex items-center gap-1.5 text-xs font-bold text-[#002B49] dark:text-cyan-200 px-3 py-1.5 rounded-lg border border-[#002B49]/25 dark:border-cyan-500/35 bg-[#002B49]/5 dark:bg-cyan-500/10 hover:bg-[#002B49]/10 dark:hover:bg-cyan-500/20 transition cursor-pointer whitespace-nowrap"
              title={t.editCoordinatesBtn}
            >
              <Edit3 className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
              <span>{t.editCoordinatesBtn}</span>
            </button>

            <button
              onClick={resetPlotSearch}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0A1730] hover:bg-slate-100 dark:hover:bg-[#0F2042] transition cursor-pointer whitespace-nowrap"
              title={t.resetForm}
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>{t.resetForm}</span>
            </button>
          </div>
        </div>

        {/* Honest Provenance & Limitations Banner */}
        <div className="my-4">
          {result.classification === 'cadastral_plot' ? (
            <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-300/80 dark:border-amber-500/35 text-xs text-amber-950 dark:text-amber-100 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-amber-900 dark:text-amber-300">
                <Info className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
                <span>مرجع إحداثي مقدّم من المستخدم (User-Provided Coordinate Reference)</span>
              </div>
              <p className="text-[11px] leading-relaxed opacity-95">
                هذه الإحداثيات تمثل مرجعاً مقدّماً سابقاً خاصاً بالقطعة 783 بالمعاشي، وهي غير متحققة بشكل مستقل مقابل مستند مساحي رسمي، ولا تُعد إثباتاً مستقلاً أو معتمداً لحدود القطعة أو موقعها المساحي.
              </p>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-blue-50/80 dark:bg-cyan-950/30 border border-blue-200 dark:border-cyan-500/30 text-xs text-blue-950 dark:text-cyan-100 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-[#002B49] dark:text-cyan-300">
                <MapPin className="w-4 h-4 text-blue-600 dark:text-[#22D3EE] shrink-0" />
                <span>إشعار استرشادي: مركز الضاحية (Community Centroid)</span>
              </div>
              <p className="text-[11px] leading-relaxed opacity-95">
                يمثل هذا الموقع المركز الجغرافي العام للضاحية للاسترشاد فقط، ولا يمثل إطلاقاً موقع قطعة الأرض الفعلي أو حدودها الهندسية.
              </p>
            </div>
          )}
        </div>

        {/* Dual Geodetic Coordinates Telemetry Grid */}
        <div className="my-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* GPS WGS84 Datum */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#050C1B]/85 border border-slate-200 dark:border-cyan-500/25 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-bold text-slate-700 dark:text-cyan-200 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#22D3EE]" />
                <span>{t.coordinatesLabel} (GPS WGS84)</span>
              </span>
              <button
                type="button"
                onClick={handleCopyCoords}
                className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-cyan-300 transition cursor-pointer"
              >
                {copiedCoords ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-500" />
                    <span className="text-emerald-500">تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>نسخ</span>
                  </>
                )}
              </button>
            </div>

            <div className="font-mono font-black text-lg text-slate-900 dark:text-white select-all direction-ltr tabular-nums">
              {formattedCoords}
            </div>

            <div className="text-xs font-mono text-slate-500 dark:text-cyan-300/75 mt-1 direction-ltr">
              {dmsLat} | {dmsLng}
            </div>
          </div>

          {/* UAE Official Projection: UTM Zone 40N */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#050C1B]/85 border border-slate-200 dark:border-amber-500/25 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-bold text-slate-700 dark:text-amber-200 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
                <span>{t.utmZone} (EPSG:32640)</span>
              </span>
              <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                Zone 40N
              </span>
            </div>

            <div className="font-mono text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 space-y-1 direction-ltr tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-normal">Easting (X):</span>
                <span className="font-black dark:text-amber-300">
                  {utm.easting.toLocaleString('en-US', { minimumFractionDigits: 2 })} m
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-normal">Northing (Y):</span>
                <span className="font-black dark:text-cyan-300">
                  {utm.northing.toLocaleString('en-US', { minimumFractionDigits: 2 })} m
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Embedded Interactive Map (Google Maps Platform + GIS Leaflet Switcher) */}
        <div className="my-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-cyan-300/80 uppercase tracking-wide">
              {isAr ? 'محرك العرض الجغرافي' : 'Map Engine'}
            </span>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#050C1B] border border-slate-200 dark:border-cyan-500/25">
              <button
                type="button"
                onClick={() => setMapEngine('google')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  mapEngine === 'google'
                    ? 'bg-[#002B49] text-white dark:bg-cyan-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {isAr ? 'خرائط Google' : 'Google Maps'}
              </button>
              <button
                type="button"
                onClick={() => setMapEngine('leaflet')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  mapEngine === 'leaflet'
                    ? 'bg-[#002B49] text-white dark:bg-cyan-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {isAr ? 'طبقات GIS (Leaflet)' : 'GIS Layers (Leaflet)'}
              </button>
            </div>
          </div>

          {mapEngine === 'google' ? (
            <GoogleMapsView
              lat={result.lat}
              lng={result.lng}
              plotNumber={result.plotNumber}
              community={result.community}
              municipality={result.municipality}
              classification={result.classification}
              municipalityReference={result.municipalityReference}
              onFallbackToLeaflet={() => setMapEngine('leaflet')}
            />
          ) : (
            <LeafletMap
              lat={result.lat}
              lng={result.lng}
              plotNumber={result.plotNumber}
              community={result.community}
              municipality={result.municipality}
              classification={result.classification}
              municipalityReference={result.municipalityReference}
            />
          )}
        </div>

        {/* Confirmed Municipality Building Reference & Advisory Distance Panel */}
        {result.municipalityReference && (
          <div
            className={`my-4 p-4 rounded-xl border text-xs space-y-2.5 ${
              result.municipalityReference.isUnusualDivergence
                ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-500/40'
                : 'bg-teal-50/60 dark:bg-cyan-950/25 border-teal-200 dark:border-cyan-500/30'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                <Building2 className="w-4 h-4 text-[#0F766E] dark:text-[#22D3EE] shrink-0" />
                <span>{t.municipalityRefTitle}</span>
              </div>

              {result.municipalityReference.hasReference &&
                result.municipalityReference.reference && (
                  <div className="flex items-center gap-2 flex-wrap font-mono text-[10px] font-bold">
                    <span className="text-slate-700 dark:text-slate-200">
                      {result.municipalityReference.reference.id}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-teal-800 dark:text-cyan-300">
                      {result.municipalityReference.reference.sourceStatus}
                    </span>
                  </div>
                )}
            </div>

            {result.municipalityReference.hasReference &&
            result.municipalityReference.reference ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-[#050C1B]/85 border border-slate-200/70 dark:border-cyan-500/20">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      {isAr ? 'مبنى البلدية المرتبط' : 'Linked Municipality HQ'}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {isAr
                        ? result.municipalityReference.reference.nameAr
                        : result.municipalityReference.reference.nameEn}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white dark:bg-[#050C1B]/85 border border-slate-200/70 dark:border-cyan-500/20">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      {isAr ? 'إحداثيات مبنى البلدية (WGS84)' : 'Municipality Coords (WGS84)'}
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-cyan-200 direction-ltr tabular-nums">
                      {result.municipalityReference.reference.latitude.toFixed(6)},{' '}
                      {result.municipalityReference.reference.longitude.toFixed(6)}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white dark:bg-[#050C1B]/85 border border-slate-200/70 dark:border-cyan-500/20">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      {t.advisoryDistanceLabel}
                    </span>
                    <span className="font-mono font-extrabold text-[#0F766E] dark:text-[#22D3EE] tabular-nums">
                      {result.municipalityReference.distanceKm !== null
                        ? `${result.municipalityReference.distanceKm.toFixed(2)} km (${result.municipalityReference.distanceMeters?.toLocaleString(
                            'en-US'
                          )} m)`
                        : '—'}
                    </span>
                  </div>
                </div>

                {result.municipalityReference.isUnusualDivergence && (
                  <div className="p-2.5 rounded-lg bg-amber-100/80 dark:bg-amber-950/55 border border-amber-300 dark:border-amber-500/45 flex items-start gap-2 text-amber-950 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B] shrink-0 mt-0.5" />
                    <div className="text-[11px] leading-relaxed">
                      <span className="font-bold block">{t.spatialReviewAlertTitle}:</span>
                      <span>
                        {isAr
                          ? result.municipalityReference.warningMessageAr
                          : result.municipalityReference.warningMessageEn}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>{t.spatialComparisonLineNote}</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        openCoordinateEditor({
                          recordType: 'municipality_reference',
                          municipalityRefId: result.municipalityReference!.reference!.id,
                        })
                      }
                      className="font-bold text-[#002B49] dark:text-[#38BDF8] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{isAr ? 'تعديل مرجع البلدية' : 'Edit Municipality Ref'}</span>
                    </button>
                    <a
                      href={result.municipalityReference.reference.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[#0F766E] dark:text-[#22D3EE] hover:underline flex items-center gap-1"
                    >
                      <span>{isAr ? 'رابط Google Maps المرجعي' : 'Google Maps Source Link'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {isAr
                  ? result.municipalityReference.advisoryMessageAr
                  : result.municipalityReference.advisoryMessageEn}
              </p>
            )}
          </div>
        )}

        {/* Provenance Key & Offset Details */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#050C1B]/75 border border-slate-200/80 dark:border-cyan-500/20 text-xs">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
              <Info className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
              <span>
                {t.sourcePrefix} {result.source}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap font-mono text-[10px]">
              {result.classification && (
                <span className="text-slate-700 dark:text-cyan-300 font-bold">
                  {result.classification}
                </span>
              )}
              {result.sourceKey && (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Key: {result.sourceKey}
                  </span>
                </>
              )}
            </div>
          </div>
          {result.boundaryVerificationMessage && (
            <p className="text-slate-600 dark:text-slate-300 pr-6 mt-1.5 text-[11px]">
              {result.boundaryVerificationMessage}
            </p>
          )}
          {result.offsetApplied && (
            <p className="text-slate-500 dark:text-slate-400 pr-6 mt-1 text-[11px]">
              {t.offsetNote}
            </p>
          )}
        </div>

        {/* Action Buttons Toolbar */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Apple Maps */}
          <a
            href={appleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#002B49] hover:bg-[#001D38] dark:bg-gradient-to-l dark:from-cyan-500/90 dark:to-sky-500/90 dark:hover:brightness-110 text-white dark:text-slate-950 font-extrabold text-xs sm:text-sm shadow-sm transition active:scale-[0.99] whitespace-nowrap ${
              defaultMapApp === 'apple' ? 'ring-2 ring-[#F59E0B]/70' : ''
            }`}
          >
            <Compass className="w-4 h-4 text-[#D97706] dark:text-slate-950" />
            <span>{t.openInAppleMaps}</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-75" />
          </a>

          {/* Google Maps */}
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0A1730] border border-slate-300 dark:border-cyan-500/25 hover:bg-slate-50 dark:hover:bg-[#102447] text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm transition active:scale-[0.99] whitespace-nowrap ${
              defaultMapApp === 'google' ? 'ring-2 ring-cyan-400/60 border-cyan-400' : ''
            }`}
          >
            <MapPin className="w-4 h-4 text-rose-500 dark:text-rose-400" />
            <span>{t.openInGoogleMaps}</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
          </a>

          {/* Share */}
          <button
            onClick={handleShare}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#0A1730] border border-transparent dark:border-cyan-500/20 hover:bg-slate-200 dark:hover:bg-[#102447] text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm transition active:scale-[0.99] cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-600 dark:text-emerald-400">{t.shareSuccessToast}</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
                <span>{t.shareLocation}</span>
              </>
            )}
          </button>

          {/* Export PDF & Print */}
          <div className="flex gap-2">
            <button
              onClick={handlePdfExport}
              disabled={isExportingPdf}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition active:scale-[0.99] disabled:opacity-50 cursor-pointer whitespace-nowrap ${
                pdfSuccess
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-[#0A1730] border border-transparent dark:border-amber-500/25 hover:bg-slate-200 dark:hover:bg-[#102447] text-slate-800 dark:text-amber-200'
              }`}
            >
              {pdfSuccess ? (
                <>
                  <Check className="w-4 h-4 text-white" />
                  <span>{isAr ? 'تم التصدير!' : 'Exported!'}</span>
                </>
              ) : (
                <>
                  <FileDown className="w-4 h-4 text-[#0D9488] dark:text-[#F59E0B]" />
                  <span>{isExportingPdf ? t.generatingPdf : t.exportPdf}</span>
                </>
              )}
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center justify-center px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#0A1730] border border-transparent dark:border-cyan-500/20 hover:bg-slate-200 dark:hover:bg-[#102447] text-slate-800 dark:text-slate-200 font-bold transition active:scale-[0.99] cursor-pointer"
              title={t.printBtn}
            >
              <Printer className="w-4 h-4 text-slate-600 dark:text-cyan-300" />
            </button>
          </div>
        </div>

        {/* Live Google Maps Grounding & Surroundings Card */}
        <PlotSurroundingsCard result={result} />

        {/* Expandable Contractor & Owner Metadata Drawer */}
        <div className="mt-6 pt-5 border-t border-slate-200 dark:border-cyan-500/15">
          <button
            type="button"
            onClick={() => setShowDocumentation(!showDocumentation)}
            className="w-full flex items-center justify-between p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#050C1B]/85 dark:hover:bg-[#0A1730] border border-slate-200 dark:border-cyan-500/25 text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm transition cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
              <span>{t.contractorDocumentForm}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#0D9488] dark:text-[#38BDF8]">
              <span>{showDocumentation ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'تعديل وإضافة' : 'Edit & Add')}</span>
              {showDocumentation ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {showDocumentation && (
            <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-[#050C1B]/90 border border-slate-200 dark:border-cyan-500/20 space-y-3 animate-in fade-in duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Owner Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.ownerName}
                  </label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder={t.ownerNamePlaceholder}
                    className="w-full h-10 px-3 bg-white dark:bg-[#081327] border border-slate-300 dark:border-cyan-500/25 rounded-lg text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#002B49] dark:focus:ring-cyan-400/70"
                  />
                </div>

                {/* Deed Number */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.deedNumber}
                  </label>
                  <input
                    type="text"
                    value={deedNumber}
                    onChange={(e) => setDeedNumber(e.target.value)}
                    placeholder="مثال: 2026/8421"
                    className="w-full h-10 px-3 bg-white dark:bg-[#081327] border border-slate-300 dark:border-cyan-500/25 rounded-lg text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#002B49] dark:focus:ring-cyan-400/70"
                  />
                </div>

                {/* Area Sq Ft */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.landAreaSqFt}
                  </label>
                  <input
                    type="number"
                    value={landAreaSqFt}
                    onChange={(e) => handleAreaSqFtChange(e.target.value)}
                    placeholder="مثال: 10000"
                    className="w-full h-10 px-3 bg-white dark:bg-[#081327] border border-slate-300 dark:border-cyan-500/25 rounded-lg text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#002B49] dark:focus:ring-cyan-400/70"
                  />
                </div>

                {/* Area Sq M */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.landAreaSqM}
                  </label>
                  <input
                    type="number"
                    value={landAreaSqM}
                    onChange={(e) => handleAreaSqMChange(e.target.value)}
                    placeholder="مثال: 929"
                    className="w-full h-10 px-3 bg-white dark:bg-[#081327] border border-slate-300 dark:border-cyan-500/25 rounded-lg text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#002B49] dark:focus:ring-cyan-400/70"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.contractorNotes}
                </label>
                <textarea
                  value={contractorNotes}
                  onChange={(e) => setContractorNotes(e.target.value)}
                  placeholder={t.contractorNotesPlaceholder}
                  rows={2}
                  className="w-full p-2.5 bg-white dark:bg-[#081327] border border-slate-300 dark:border-cyan-500/25 rounded-lg text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#002B49] dark:focus:ring-cyan-400/70"
                />
              </div>
            </div>
          )}
        </div>

        {/* Preliminary Indicative Zoning Guidance Box */}
        <div className="mt-5 p-4 rounded-xl bg-slate-50 dark:bg-[#050C1B]/80 border border-slate-200 dark:border-cyan-500/20">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 font-bold text-xs sm:text-sm text-[#002B49] dark:text-[#38BDF8]">
              <Layers className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
              <span>{t.zoningTitle}</span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/35">
              {isAr ? zoning.classificationLabelAr : zoning.classificationLabelEn}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-2.5 rounded-lg bg-white dark:bg-[#081327] border border-slate-200/60 dark:border-cyan-500/20">
              <span className="text-slate-500 dark:text-slate-400 block font-medium mb-0.5">
                {t.landUse}:
              </span>
              <span className="font-bold text-slate-800 dark:text-slate-100">
                {isAr ? zoning.categoryAr : zoning.categoryEn}
              </span>
            </div>

            <div className="p-2.5 rounded-lg bg-white dark:bg-[#081327] border border-slate-200/60 dark:border-cyan-500/20">
              <span className="text-slate-500 dark:text-slate-400 block font-medium mb-0.5">
                {t.typicalArea}:
              </span>
              <span className="font-bold text-slate-800 dark:text-slate-100">
                {isAr ? zoning.typicalAreaAr : zoning.typicalAreaEn}
              </span>
            </div>

            <div className="p-2.5 rounded-lg bg-white dark:bg-[#081327] border border-slate-200/60 dark:border-cyan-500/20">
              <span className="text-slate-500 dark:text-slate-400 block font-medium mb-0.5">
                {t.heightPermit}:
              </span>
              <span className="font-bold text-slate-800 dark:text-slate-100">
                {isAr ? zoning.heightPermitAr : zoning.heightPermitEn}
              </span>
            </div>

            <div className="p-2.5 rounded-lg bg-white dark:bg-[#081327] border border-slate-200/60 dark:border-cyan-500/20">
              <span className="text-slate-500 dark:text-slate-400 block font-medium mb-0.5">
                {t.setbacks}:
              </span>
              <span className="font-bold text-slate-800 dark:text-slate-100">
                {isAr ? zoning.setbacksAr : zoning.setbacksEn}
              </span>
            </div>
          </div>

          <p className="mt-2.5 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            {isAr ? zoning.verificationStatusAr : zoning.verificationStatusEn}
          </p>
        </div>

        {/* Direct Official Government Verification Services */}
        <div className="mt-5 p-4 rounded-xl bg-slate-50 dark:bg-[#050C1B]/80 border border-slate-200 dark:border-cyan-500/20">
          <div className="flex items-center gap-2 font-bold text-xs sm:text-sm text-[#002B49] dark:text-[#38BDF8] mb-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t.officialVerification}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <a
              href={sdtpsWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-2.5 rounded-lg bg-white dark:bg-[#081327] border border-slate-200 dark:border-emerald-500/25 hover:border-emerald-400 dark:hover:border-emerald-400 text-slate-800 dark:text-slate-100 transition font-medium"
            >
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{t.sdtpsWhatsApp}</span>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            </a>

            <a
              href="https://www.sdtps.gov.ae/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-2.5 rounded-lg bg-white dark:bg-[#081327] border border-slate-200 dark:border-cyan-500/25 hover:border-blue-400 dark:hover:border-cyan-400 text-slate-800 dark:text-slate-100 transition font-medium"
            >
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#002B49] dark:text-[#38BDF8]" />
                <span>{t.sdtpsKnowSite}</span>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            </a>
          </div>
        </div>

        {/* Legal Privacy & Compliance Notice */}
        <div className="mt-5 p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="leading-relaxed w-full">
            <span className="font-bold block mb-0.5">{t.privacyDisclaimerTitle}</span>
            <p className="opacity-90 font-serif font-bold text-center text-xs">
              {t.privacyDisclaimerText}
            </p>
          </div>
        </div>
      </div>

      {/* Printable Statement Layout (Target for PDF & Window Print) */}
      <div
        className="fixed left-0 top-0 pointer-events-none opacity-0 z-[-100] print:static print:left-auto print:opacity-100 print:pointer-events-auto print:block"
        style={{ width: '794px' }}
      >
        <div
          ref={printContainerRef}
          id="printable-statement-container"
          className="print-card bg-white text-slate-900 p-8 rounded-xl border border-slate-300 font-sans"
          style={{ direction: 'rtl', textAlign: 'right', width: '794px' }}
        >
          {/* PDF Header with logo-icon.png 48x48 */}
          <div className="flex items-center justify-between border-b-2 border-slate-800 pb-4 mb-6">
            <div className="flex items-center gap-3">
              <img
                src={logoIcon}
                alt="Logo Icon"
                className="w-12 h-12 object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              <div>
                <h2 className="text-xl font-bold text-[#002B49]">
                  {t.pdfTitle}
                </h2>
                <p className="text-xs text-slate-600">
                  {t.issuedBy} <strong className="text-slate-900">{officeName}</strong>
                </p>
              </div>
            </div>
            <div className="text-left direction-ltr">
              <span className="text-xs text-slate-500 block">{t.pdfDate}</span>
              <span className="text-xs font-semibold text-slate-800">{currentDateFormatted}</span>
            </div>
          </div>

          {/* Details Table */}
          <div className="border border-slate-300 rounded-lg overflow-hidden mb-5">
            <table className="w-full text-sm text-right">
              <tbody>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-700 w-1/3">
                    {t.plotNumberLabel}
                  </td>
                  <td className="p-2.5 font-extrabold text-lg text-[#002B49]">
                    {result.plotNumber}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="p-2.5 font-bold text-slate-700">{t.municipalityLabel}</td>
                  <td className="p-2.5 font-semibold text-slate-900">{result.municipality}</td>
                </tr>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-700">{t.communityLabel}</td>
                  <td className="p-2.5 font-semibold text-slate-900">{result.community}</td>
                </tr>
                {ownerName && (
                  <tr className="border-b border-slate-200">
                    <td className="p-2.5 font-bold text-slate-700">{t.ownerName}</td>
                    <td className="p-2.5 font-bold text-slate-900">{ownerName}</td>
                  </tr>
                )}
                {deedNumber && (
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-700">{t.deedNumber}</td>
                    <td className="p-2.5 font-semibold text-slate-900">{deedNumber}</td>
                  </tr>
                )}
                {(landAreaSqFt || landAreaSqM) && (
                  <tr className="border-b border-slate-200">
                    <td className="p-2.5 font-bold text-slate-700">مساحة الأرض المدخلة</td>
                    <td className="p-2.5 font-bold text-[#002B49]">
                      {landAreaSqFt && `${landAreaSqFt} قدم²`}
                      {landAreaSqFt && landAreaSqM && ' / '}
                      {landAreaSqM && `${landAreaSqM} م²`}
                    </td>
                  </tr>
                )}
                <tr className="border-b border-slate-200 bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-700">{t.coordinatesLabel}</td>
                  <td className="p-2.5 font-mono font-bold text-slate-900 direction-ltr text-left">
                    {formattedCoords}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="p-2.5 font-bold text-slate-700">{t.utmZone}</td>
                  <td className="p-2.5 font-mono text-xs text-slate-900 direction-ltr text-left">
                    X: {utm.easting.toFixed(2)} m | Y: {utm.northing.toFixed(2)} m
                  </td>
                </tr>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-700">{t.landUse}</td>
                  <td className="p-2.5 text-slate-800">{zoning.categoryAr}</td>
                </tr>
                <tr className="border-b border-slate-200 bg-white">
                  <td className="p-2.5 font-bold text-slate-700">{t.sourcePrefix}</td>
                  <td className="p-2.5 text-slate-800">{result.source}</td>
                </tr>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-700">تصنيف دقة المصدر</td>
                  <td className="p-2.5 font-mono text-xs text-slate-800">{result.classification}</td>
                </tr>
                {result.verificationStatus && (
                  <tr className="bg-white">
                    <td className="p-2.5 font-bold text-slate-700">حالة التحقق</td>
                    <td className="p-2.5 text-xs text-slate-700">{result.verificationStatus}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Contractor Notes if present */}
          {contractorNotes && (
            <div className="mb-5 p-3 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-800">
              <span className="font-bold block mb-0.5">{t.contractorNotes}:</span>
              <p className="whitespace-pre-line">{contractorNotes}</p>
            </div>
          )}

          {/* Cadastral Survey Plot Diagram in PDF */}
          <div className="mb-5 p-4 rounded-xl border border-slate-300 bg-slate-50 flex flex-col items-center">
            <div className="w-full flex items-center justify-between pb-2 mb-3 border-b border-slate-200 text-xs">
              <span className="font-bold text-slate-800">
                مخطط مساحي استدلالي لموقع القطعة
              </span>
              <span className="font-mono text-slate-600 direction-ltr">
                UTM 40N: E {utm.easting.toFixed(1)} / N {utm.northing.toFixed(1)}
              </span>
            </div>

            <div className="relative w-full h-40 bg-white border border-dashed border-slate-300 rounded-lg flex items-center justify-center overflow-hidden">
              <div className="absolute top-2 left-3 flex flex-col items-center">
                <span className="text-xs font-bold text-[#002B49]">N ▲</span>
                <span className="text-[9px] text-slate-400">شمال</span>
              </div>

              <div className="relative z-10 px-8 py-4 rounded-xl bg-slate-50 border-2 border-[#002B49] text-center shadow-xs">
                <div className="text-xs font-bold text-slate-600 mb-0.5">
                  {result.community} • {result.municipality}
                </div>
                <div className="text-2xl font-extrabold text-[#002B49]">
                  قطعة رقم: {result.plotNumber}
                </div>
                <div className="text-[11px] font-mono text-slate-700 mt-1 direction-ltr">
                  GPS: {formattedCoords}
                </div>
              </div>
            </div>
          </div>

          {/* Required Disclaimers */}
          <div className="p-3 rounded-lg bg-slate-100 border border-slate-300 text-[11px] text-slate-700 mb-5 space-y-1">
            <p className="font-semibold text-slate-800">
              {t.pdfNote}
            </p>
          </div>

          {/* Mandatory Footer */}
          <div className="border-t border-slate-300 pt-3 text-center text-xs text-slate-500 font-medium">
            {t.pdfFooter}
          </div>
        </div>
      </div>

      {/* Print & PDF Preview Modal */}
      {showPrintModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setShowPrintModal(false)}
        >
          <div
            className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/90">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-[#002B49] dark:text-[#38BDF8]" />
                <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">
                  {isAr ? 'معاينة المستند المطبوع' : 'Document Print Preview'}
                </h3>
              </div>
              <button
                onClick={() => setShowPrintModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Document Preview */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-100 dark:bg-slate-950 flex justify-center">
              <div
                className="bg-white text-slate-900 p-6 sm:p-8 rounded-xl shadow border border-slate-300 w-full max-w-[680px] text-right font-sans"
                style={{ direction: 'rtl' }}
              >
                <div className="flex items-center justify-between border-b-2 border-slate-800 pb-3 mb-4">
                  <div className="flex items-center gap-3">
                    <img src={logoIcon} alt="Logo Icon" className="w-10 h-10 object-contain" />
                    <div>
                      <h4 className="text-base sm:text-lg font-bold text-[#002B49]">{t.pdfTitle}</h4>
                      <p className="text-xs text-slate-600">{t.issuedBy} <strong>{officeName}</strong></p>
                    </div>
                  </div>
                  <div className="text-left direction-ltr">
                    <span className="text-[11px] text-slate-500 block">{t.pdfDate}</span>
                    <span className="text-xs font-semibold text-slate-800">{currentDateFormatted}</span>
                  </div>
                </div>

                <table className="w-full text-xs text-right border border-slate-300 rounded mb-4">
                  <tbody>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <td className="p-2 font-bold text-slate-700 w-1/3">{t.plotNumberLabel}</td>
                      <td className="p-2 font-extrabold text-base text-[#002B49]">{result.plotNumber}</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="p-2 font-bold text-slate-700">{t.municipalityLabel}</td>
                      <td className="p-2 font-semibold text-slate-900">{result.municipality}</td>
                    </tr>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <td className="p-2 font-bold text-slate-700">{t.communityLabel}</td>
                      <td className="p-2 font-semibold text-slate-900">{result.community}</td>
                    </tr>
                    {ownerName && (
                      <tr className="border-b border-slate-200">
                        <td className="p-2 font-bold text-slate-700">{t.ownerName}</td>
                        <td className="p-2 font-bold text-slate-900">{ownerName}</td>
                      </tr>
                    )}
                    {deedNumber && (
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <td className="p-2 font-bold text-slate-700">{t.deedNumber}</td>
                        <td className="p-2 font-semibold text-slate-900">{deedNumber}</td>
                      </tr>
                    )}
                    {(landAreaSqFt || landAreaSqM) && (
                      <tr className="border-b border-slate-200">
                        <td className="p-2 font-bold text-slate-700">مساحة الأرض</td>
                        <td className="p-2 font-bold text-[#002B49]">
                          {landAreaSqFt && `${landAreaSqFt} قدم²`}
                          {landAreaSqFt && landAreaSqM && ' / '}
                          {landAreaSqM && `${landAreaSqM} م²`}
                        </td>
                      </tr>
                    )}
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <td className="p-2 font-bold text-slate-700">{t.coordinatesLabel}</td>
                      <td className="p-2 font-mono font-bold text-slate-900 direction-ltr text-left">{formattedCoords}</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="p-2 font-bold text-slate-700">{t.utmZone}</td>
                      <td className="p-2 font-mono text-xs text-slate-900 direction-ltr text-left">
                        X: {utm.easting.toFixed(2)} m | Y: {utm.northing.toFixed(2)} m
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <td className="p-2 font-bold text-slate-700">{t.landUse}</td>
                      <td className="p-2 text-slate-800">{zoning.categoryAr}</td>
                    </tr>
                    <tr className="border-b border-slate-200 bg-white">
                      <td className="p-2 font-bold text-slate-700">{t.sourcePrefix}</td>
                      <td className="p-2 text-slate-800">{result.source}</td>
                    </tr>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <td className="p-2 font-bold text-slate-700">تصنيف دقة المصدر</td>
                      <td className="p-2 font-mono text-xs text-slate-800">{result.classification}</td>
                    </tr>
                    {result.verificationStatus && (
                      <tr className="bg-white">
                        <td className="p-2 font-bold text-slate-700">حالة التحقق</td>
                        <td className="p-2 text-[11px] text-slate-700">{result.verificationStatus}</td>
                      </tr>
                    )}
                  </tbody>
                </table>

                <div className="p-3 rounded-lg border border-slate-300 bg-slate-50 text-center mb-3">
                  <div className="text-xs font-bold text-[#002B49] mb-0.5">
                    قطعة رقم {result.plotNumber} - {result.community} ({result.municipality})
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 direction-ltr">
                    UTM 40N: E {utm.easting.toFixed(1)} / N {utm.northing.toFixed(1)}
                  </div>
                </div>

                <p className="text-[10px] text-slate-600 mb-2 leading-relaxed">{t.pdfNote}</p>
                <div className="border-t border-slate-200 pt-2 text-center text-[10px] text-slate-500">{t.pdfFooter}</div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-slate-50 dark:bg-slate-800/90 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => setShowPrintModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                {t.close}
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const el = document.getElementById('printable-statement-container') || printContainerRef.current;
                    printDocumentIsolated(el);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>{isAr ? 'طباعة المستند' : 'Print Statement'}</span>
                </button>

                <button
                  onClick={async () => {
                    await handlePdfExport();
                  }}
                  disabled={isExportingPdf}
                  className="px-4 py-2.5 rounded-xl bg-[#002B49] dark:bg-blue-600 hover:opacity-90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition disabled:opacity-50 cursor-pointer"
                >
                  <FileDown className="w-4 h-4 text-[#D97706]" />
                  <span>{isExportingPdf ? t.generatingPdf : t.exportPdf}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
