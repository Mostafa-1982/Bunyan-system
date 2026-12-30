import { create } from 'zustand';
import {
  CadastralResolutionResult,
  CoordinateChangeLog,
  MunicipalityRefId,
  MunicipalityReferencePoint,
  SharjahPlotRecord,
} from '../types';
import {
  MUNICIPALITY_REFERENCE_DEFAULTS,
} from '../data/coordinateRegistry';
import { SHARJAH_MUNICIPALITIES_DATA } from '../data/sharjahData';
import { resolveCadastralSearch } from '../services/cadastralResolver';
import { isValidSharjahCoord, wgs84ToUtm40N } from '../utils/coordinateConversion';
import { verifySharjahBoundary } from '../utils/sharjahBoundaries';
import {
  appendCoordinateChangeLogToCloud,
  deletePlotFromCloud,
  fetchCoordinateChangeLogsFromCloud,
  fetchMunicipalityRefsFromCloud,
  fetchUserPlotsFromCloud,
  getActiveCloudUid,
  saveMunicipalityRefToCloud,
  savePlotToCloud,
} from '../services/firestoreStorage';
import {
  enqueueOfflineOp,
  readOfflineChangeLogs,
  readOfflineMunicipalityRefs,
  readOfflinePlots,
  readOfflineQueue,
  writeOfflineChangeLogs,
  writeOfflineMunicipalityRefs,
  writeOfflinePlots,
  writeOfflineQueue,
} from '../utils/offlineSyncQueue';
import {
  buildValidatedChangeLogPayload,
  buildValidatedMunicipalityRefPayload,
  buildValidatedPlotPayload,
} from '../utils/firestoreValidation';
import { auth } from '../../../lib/firebase';
import { Project } from '../../../types';

interface SharjahGisState {
  selectedMunicipality: string;
  selectedCommunity: string;
  plotNumberInput: string;
  activeResolution: CadastralResolutionResult | null;
  savedPlots: SharjahPlotRecord[];
  selectedSavedPlotId: string | null;
  municipalityRefs: MunicipalityReferencePoint[];
  changeLogs: CoordinateChangeLog[];
  isSyncing: boolean;
  offlineQueueCount: number;
  lastError: string | null;

  setSearchInputs: (municipality: string, community: string, plotNumber: string) => void;
  executeSearch: (municipality?: string, community?: string, plotNumber?: string) => CadastralResolutionResult;
  loadUserState: (uid?: string | null) => Promise<void>;
  syncOfflineQueue: (uid?: string | null) => Promise<number>;
  saveResolvedPlot: (metadata?: {
    ownerName?: string;
    landAreaSqFt?: string;
    landAreaSqM?: string;
    deedNumber?: string;
    contractorNotes?: string;
  }) => Promise<SharjahPlotRecord | null>;
  selectSavedPlot: (plotId: string | null) => void;
  deleteSavedPlot: (plotId: string) => Promise<void>;
  updatePlotCoordinates: (params: {
    plotId: string;
    lat: number;
    lng: number;
    reason: string;
  }) => Promise<SharjahPlotRecord | null>;
  updateMunicipalityReference: (params: {
    refId: MunicipalityRefId;
    lat: number;
    lng: number;
    reason: string;
  }) => Promise<MunicipalityReferencePoint | null>;
  revertCoordinateChange: (logId: string, reason?: string) => Promise<boolean>;
  syncFromProject: (project: Project | null) => void;
}

function buildDefaultMunicipalityRefs(uid: string): MunicipalityReferencePoint[] {
  const now = new Date().toISOString();
  return MUNICIPALITY_REFERENCE_DEFAULTS.map((item) => ({
    id: item.id,
    canonicalMunicipality: item.canonicalMunicipality,
    nameAr: item.nameAr,
    nameEn: item.nameEn,
    latitude: item.latitude,
    longitude: item.longitude,
    easting: item.easting,
    northing: item.northing,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    sourceUrl: item.sourceUrl,
    sourceStatus: 'google_maps_link_matched',
    isUserModified: false,
    userId: uid,
    updatedAt: now,
    synced: false,
  }));
}

function matchMunicipalityFromSector(sectorName: string, emirate: string): {
  municipality: string;
  community: string;
} {
  const text = `${sectorName || ''} ${emirate || ''}`;
  for (const [mun, communities] of Object.entries(SHARJAH_MUNICIPALITIES_DATA)) {
    for (const comm of communities) {
      if (text.includes(comm)) {
        return { municipality: mun, community: comm };
      }
    }
  }
  if (text.includes('الذيد') || text.toLowerCase().includes('dhaid')) {
    return { municipality: 'الذيد (Al Dhaid)', community: 'الذيد' };
  }
  if (text.includes('خورفكان') || text.toLowerCase().includes('khorfakkan')) {
    return { municipality: 'خورفكان (Khorfakkan)', community: 'حي الشرق' };
  }
  if (text.includes('كلباء') || text.toLowerCase().includes('kalba')) {
    return { municipality: 'كلباء (Kalba)', community: 'مدينة كلباء' };
  }
  if (text.includes('مليحة') || text.toLowerCase().includes('mleiha')) {
    return { municipality: 'مليحة (Mleiha)', community: 'مليحة المركزية' };
  }
  if (text.includes('البطائح') || text.toLowerCase().includes('bataeh')) {
    return { municipality: 'البطائح (Al Bataeh)', community: 'الرفيعة' };
  }
  if (text.includes('الشارقة') && !text.includes('المدام')) {
    return { municipality: 'الشارقة (Sharjah City)', community: 'ضاحية السيوح' };
  }
  return { municipality: 'المدام (Al Madam)', community: 'المعاشي' };
}

export const useSharjahGisStore = create<SharjahGisState>((set, get) => ({
  selectedMunicipality: 'المدام (Al Madam)',
  selectedCommunity: 'المعاشي',
  plotNumberInput: '783',
  activeResolution: resolveCadastralSearch({
    municipality: 'المدام (Al Madam)',
    community: 'المعاشي',
    plotNumber: '783',
  }),
  savedPlots: readOfflinePlots(getActiveCloudUid()),
  selectedSavedPlotId: null,
  municipalityRefs: buildDefaultMunicipalityRefs(getActiveCloudUid() || 'guest'),
  changeLogs: readOfflineChangeLogs(getActiveCloudUid()),
  isSyncing: false,
  offlineQueueCount: readOfflineQueue(getActiveCloudUid()).length,
  lastError: null,

  setSearchInputs: (municipality, community, plotNumber) => {
    set({
      selectedMunicipality: municipality,
      selectedCommunity: community,
      plotNumberInput: plotNumber,
    });
  },

  executeSearch: (munArg, commArg, plotArg) => {
    const state = get();
    const municipality = munArg ?? state.selectedMunicipality;
    const community = commArg ?? state.selectedCommunity;
    const plotNumber = plotArg ?? state.plotNumberInput;
    const result = resolveCadastralSearch({ municipality, community, plotNumber });

    set({
      selectedMunicipality: municipality,
      selectedCommunity: community,
      plotNumberInput: plotNumber,
      activeResolution: result,
      lastError: result.classification === 'search_failure' ? result.errorMessageAr || null : null,
    });

    return result;
  },

  loadUserState: async (uidArg) => {
    const uid = uidArg ?? getActiveCloudUid();
    const scopeUid = uid || 'guest';

    const localPlots = readOfflinePlots(scopeUid);
    const localRefs = readOfflineMunicipalityRefs(scopeUid);
    const localLogs = readOfflineChangeLogs(scopeUid);
    const defaultRefs = buildDefaultMunicipalityRefs(scopeUid);
    const mergedLocalRefs = defaultRefs.map(
      (def) => localRefs.find((r) => r.id === def.id) || def
    );

    set({
      savedPlots: localPlots,
      municipalityRefs: mergedLocalRefs,
      changeLogs: localLogs,
      offlineQueueCount: readOfflineQueue(scopeUid).length,
    });

    if (!uid) return;

    set({ isSyncing: true, lastError: null });
    try {
      await get().syncOfflineQueue(uid);

      const [cloudPlots, cloudRefs, cloudLogs] = await Promise.all([
        fetchUserPlotsFromCloud(uid),
        fetchMunicipalityRefsFromCloud(uid),
        fetchCoordinateChangeLogsFromCloud(uid),
      ]);

      const finalPlots = cloudPlots.length > 0 ? cloudPlots : localPlots;
      const finalRefs = defaultRefs.map(
        (def) => cloudRefs.find((r) => r.id === def.id) || mergedLocalRefs.find((r) => r.id === def.id) || def
      );
      const finalLogs = cloudLogs.length > 0 ? cloudLogs : localLogs;

      writeOfflinePlots(finalPlots, uid);
      writeOfflineMunicipalityRefs(finalRefs, uid);
      writeOfflineChangeLogs(finalLogs, uid);

      set({
        savedPlots: finalPlots,
        municipalityRefs: finalRefs,
        changeLogs: finalLogs,
        isSyncing: false,
      });
    } catch (err) {
      set({
        isSyncing: false,
        lastError: err instanceof Error ? err.message : 'Sync paused in offline mode',
      });
    }
  },

  syncOfflineQueue: async (uidArg) => {
    const uid = uidArg ?? getActiveCloudUid();
    if (!uid || (typeof navigator !== 'undefined' && !navigator.onLine)) return 0;

    const queue = readOfflineQueue(uid);
    if (queue.length === 0) return 0;

    const remaining = [];
    let processed = 0;

    for (const op of queue) {
      try {
        if (op.collection === 'plots') {
          if (op.action === 'delete') {
            await deletePlotFromCloud(uid, op.docId);
          } else if (op.payload) {
            await savePlotToCloud(op.payload as SharjahPlotRecord);
          }
        } else if (op.collection === 'municipalityReferencePoints' && op.payload) {
          await saveMunicipalityRefToCloud(op.payload as MunicipalityReferencePoint);
        } else if (op.collection === 'coordinateChangeLog' && op.payload) {
          await appendCoordinateChangeLogToCloud(op.payload as CoordinateChangeLog);
        }
        processed++;
      } catch {
        remaining.push(op);
      }
    }

    writeOfflineQueue(remaining, uid);
    set({ offlineQueueCount: remaining.length });
    return processed;
  },

  saveResolvedPlot: async (metadata) => {
    const state = get();
    const res = state.activeResolution;
    if (!res || res.classification === 'search_failure' || res.lat === null || res.lng === null) {
      set({
        lastError: 'لا يمكن حفظ سجل بدون إحداثيات صالحة (search_failure لا يُحفظ).',
      });
      return null;
    }

    const uid = getActiveCloudUid() || 'guest';
    const safePlotId = `plot_${res.normalizedPlotNumber || 'parcel'}_${Date.now()}`
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 80);

    const record = buildValidatedPlotPayload({
      id: safePlotId,
      plotNumber: res.plotNumber || res.normalizedPlotNumber || 'N/A',
      municipality: res.municipality,
      community: res.community,
      lat: res.lat,
      lng: res.lng,
      easting: res.easting ?? undefined,
      northing: res.northing ?? undefined,
      source: res.source,
      classification: res.classification,
      sourceKey: res.sourceKey,
      sourceDocument: res.sourceDocument,
      provenanceDescription: res.provenanceDescription,
      verificationStatus: res.verificationStatus,
      boundaryVerificationStatus: res.boundaryVerificationStatus,
      ownerName: metadata?.ownerName || '',
      landAreaSqFt: metadata?.landAreaSqFt || '',
      landAreaSqM: metadata?.landAreaSqM || '',
      deedNumber: metadata?.deedNumber || '',
      contractorNotes: metadata?.contractorNotes || '',
      userId: uid,
      synced: false,
    });

    const nextPlots = [record, ...state.savedPlots];
    writeOfflinePlots(nextPlots, uid);
    set({ savedPlots: nextPlots, selectedSavedPlotId: record.id, lastError: null });

    if (getActiveCloudUid()) {
      try {
        const syncedPlot = await savePlotToCloud(record);
        const updated = get().savedPlots.map((p) => (p.id === syncedPlot.id ? syncedPlot : p));
        writeOfflinePlots(updated, uid);
        set({ savedPlots: updated });
        return syncedPlot;
      } catch {
        const q = enqueueOfflineOp(
          {
            opId: `op_${Date.now()}`,
            collection: 'plots',
            action: 'upsert',
            docId: record.id,
            payload: record,
            createdAt: new Date().toISOString(),
          },
          uid
        );
        set({ offlineQueueCount: q.length });
      }
    }

    return record;
  },

  selectSavedPlot: (plotId) => {
    const state = get();
    if (!plotId) {
      set({ selectedSavedPlotId: null });
      return;
    }
    const found = state.savedPlots.find((p) => p.id === plotId);
    if (!found) return;
    const resolution = resolveCadastralSearch({
      municipality: found.municipality,
      community: found.community,
      plotNumber: found.plotNumber,
    });
    const boundary = verifySharjahBoundary(found.lat, found.lng, found.municipality);
    const utm = wgs84ToUtm40N(found.lat, found.lng);

    set({
      selectedSavedPlotId: found.id,
      selectedMunicipality: found.municipality,
      selectedCommunity: found.community,
      plotNumberInput: found.plotNumber,
      activeResolution: {
        ...resolution,
        classification: found.classification,
        lat: found.lat,
        lng: found.lng,
        easting: utm?.easting ?? found.easting ?? null,
        northing: utm?.northing ?? found.northing ?? null,
        source: found.source,
        sourceKey: found.sourceKey ?? null,
        sourceDocument: found.sourceDocument ?? null,
        provenanceDescription: found.provenanceDescription || resolution.provenanceDescription,
        verificationStatus: found.verificationStatus || resolution.verificationStatus,
        boundaryVerificationStatus: boundary.status,
        boundaryNoticeAr: boundary.noticeAr,
        boundaryNoticeEn: boundary.noticeEn,
      },
    });
  },

  deleteSavedPlot: async (plotId) => {
    const uid = getActiveCloudUid() || 'guest';
    const next = get().savedPlots.filter((p) => p.id !== plotId);
    writeOfflinePlots(next, uid);
    set({
      savedPlots: next,
      selectedSavedPlotId: get().selectedSavedPlotId === plotId ? null : get().selectedSavedPlotId,
    });

    if (getActiveCloudUid()) {
      try {
        await deletePlotFromCloud(uid, plotId);
      } catch {
        const q = enqueueOfflineOp(
          {
            opId: `op_${Date.now()}`,
            collection: 'plots',
            action: 'delete',
            docId: plotId,
            createdAt: new Date().toISOString(),
          },
          uid
        );
        set({ offlineQueueCount: q.length });
      }
    }
  },

  updatePlotCoordinates: async ({ plotId, lat, lng, reason }) => {
    if (!isValidSharjahCoord(lat, lng)) {
      set({ lastError: 'الإحداثيات خارج حدود إمارة الشارقة (Lat 22..26.5, Lng 51..57).' });
      return null;
    }
    const cleanReason = reason.trim();
    if (!cleanReason) {
      set({ lastError: 'يرجى إدخال سبب التعديل لتوثيق سجل التدقيق.' });
      return null;
    }

    const state = get();
    const existing = state.savedPlots.find((p) => p.id === plotId);
    if (!existing) return null;

    const uid = getActiveCloudUid() || existing.userId || 'guest';
    const prevUtm = wgs84ToUtm40N(existing.lat, existing.lng);
    const nextUtm = wgs84ToUtm40N(lat, lng);
    const boundary = verifySharjahBoundary(lat, lng, existing.municipality);

    const updatedPlot = buildValidatedPlotPayload({
      ...existing,
      lat,
      lng,
      easting: nextUtm?.easting,
      northing: nextUtm?.northing,
      boundaryVerificationStatus: boundary.status,
      notes: `${cleanReason} (${new Date().toLocaleDateString()})`.slice(0, 500),
      userId: uid,
      synced: false,
    });

    const logEntry = buildValidatedChangeLogPayload({
      id: `log_${Date.now()}`,
      recordId: existing.id,
      recordType: 'plot',
      recordLabel: `${existing.municipality} · ${existing.community} · #${existing.plotNumber}`,
      municipality: existing.municipality,
      community: existing.community,
      plotNumber: existing.plotNumber,
      previousLat: existing.lat,
      previousLng: existing.lng,
      newLat: updatedPlot.lat,
      newLng: updatedPlot.lng,
      previousEasting: prevUtm?.easting,
      previousNorthing: prevUtm?.northing,
      newEasting: nextUtm?.easting,
      newNorthing: nextUtm?.northing,
      editedAt: new Date().toISOString(),
      editSource: 'al_bunyan_coordinate_editor',
      editedByUid: auth.currentUser?.uid || null,
      editedByEmail: auth.currentUser?.email || null,
      editedByLabel: auth.currentUser?.displayName || 'Site Engineer',
      reason: cleanReason,
      reviewStatus: 'pending_review',
      actionType: 'edit',
      classification: existing.classification,
      userId: uid,
      synced: false,
    });

    const nextPlots = state.savedPlots.map((p) => (p.id === plotId ? updatedPlot : p));
    const nextLogs = [logEntry, ...state.changeLogs];
    writeOfflinePlots(nextPlots, uid);
    writeOfflineChangeLogs(nextLogs, uid);

    set({
      savedPlots: nextPlots,
      changeLogs: nextLogs,
      lastError: null,
    });

    if (state.selectedSavedPlotId === plotId) {
      get().selectSavedPlot(plotId);
    }

    if (getActiveCloudUid()) {
      try {
        const [syncedPlot, syncedLog] = await Promise.all([
          savePlotToCloud(updatedPlot),
          appendCoordinateChangeLogToCloud(logEntry),
        ]);
        set({
          savedPlots: get().savedPlots.map((p) => (p.id === syncedPlot.id ? syncedPlot : p)),
          changeLogs: get().changeLogs.map((l) => (l.id === syncedLog.id ? syncedLog : l)),
        });
      } catch {
        enqueueOfflineOp(
          {
            opId: `op_plot_${Date.now()}`,
            collection: 'plots',
            action: 'upsert',
            docId: updatedPlot.id,
            payload: updatedPlot,
            createdAt: new Date().toISOString(),
          },
          uid
        );
        const q = enqueueOfflineOp(
          {
            opId: `op_log_${Date.now()}`,
            collection: 'coordinateChangeLog',
            action: 'upsert',
            docId: logEntry.id,
            payload: logEntry,
            createdAt: new Date().toISOString(),
          },
          uid
        );
        set({ offlineQueueCount: q.length });
      }
    }

    return updatedPlot;
  },

  updateMunicipalityReference: async ({ refId, lat, lng, reason }) => {
    if (!isValidSharjahCoord(lat, lng)) {
      set({ lastError: 'الإحداثيات خارج نطاق الشارقة (Lat 22..26.5, Lng 51..57).' });
      return null;
    }
    const cleanReason = reason.trim();
    if (!cleanReason) {
      set({ lastError: 'يرجى كتابة سبب تعديل إحداثيات البلدية.' });
      return null;
    }

    const state = get();
    const existing = state.municipalityRefs.find((r) => r.id === refId);
    if (!existing) return null;

    const uid = getActiveCloudUid() || existing.userId || 'guest';
    const prevUtm = wgs84ToUtm40N(existing.latitude, existing.longitude);
    const nextUtm = wgs84ToUtm40N(lat, lng);

    const updatedRef = buildValidatedMunicipalityRefPayload({
      ...existing,
      latitude: lat,
      longitude: lng,
      easting: nextUtm?.easting,
      northing: nextUtm?.northing,
      isUserModified: true,
      userId: uid,
      updatedAt: new Date().toISOString(),
      synced: false,
    });

    const logEntry = buildValidatedChangeLogPayload({
      id: `log_mun_${Date.now()}`,
      recordId: existing.id,
      recordType: 'municipality_reference',
      recordLabel: existing.nameAr || existing.canonicalMunicipality,
      municipality: existing.canonicalMunicipality,
      previousLat: existing.latitude,
      previousLng: existing.longitude,
      newLat: updatedRef.latitude,
      newLng: updatedRef.longitude,
      previousEasting: prevUtm?.easting,
      previousNorthing: prevUtm?.northing,
      newEasting: nextUtm?.easting,
      newNorthing: nextUtm?.northing,
      editedAt: new Date().toISOString(),
      editSource: 'municipality_reference_editor',
      editedByUid: auth.currentUser?.uid || null,
      editedByEmail: auth.currentUser?.email || null,
      editedByLabel: auth.currentUser?.displayName || 'Site Engineer',
      reason: cleanReason,
      reviewStatus: 'pending_review',
      actionType: 'edit',
      classification: 'municipality_building_reference',
      userId: uid,
      synced: false,
    });

    const nextRefs = state.municipalityRefs.map((r) => (r.id === refId ? updatedRef : r));
    const nextLogs = [logEntry, ...state.changeLogs];
    writeOfflineMunicipalityRefs(nextRefs, uid);
    writeOfflineChangeLogs(nextLogs, uid);

    set({ municipalityRefs: nextRefs, changeLogs: nextLogs, lastError: null });

    if (getActiveCloudUid()) {
      try {
        const [syncedRef, syncedLog] = await Promise.all([
          saveMunicipalityRefToCloud(updatedRef),
          appendCoordinateChangeLogToCloud(logEntry),
        ]);
        set({
          municipalityRefs: get().municipalityRefs.map((r) =>
            r.id === syncedRef.id ? syncedRef : r
          ),
          changeLogs: get().changeLogs.map((l) => (l.id === syncedLog.id ? syncedLog : l)),
        });
      } catch {
        enqueueOfflineOp(
          {
            opId: `op_mun_${Date.now()}`,
            collection: 'municipalityReferencePoints',
            action: 'upsert',
            docId: updatedRef.id,
            payload: updatedRef,
            createdAt: new Date().toISOString(),
          },
          uid
        );
        const q = enqueueOfflineOp(
          {
            opId: `op_log_${Date.now()}`,
            collection: 'coordinateChangeLog',
            action: 'upsert',
            docId: logEntry.id,
            payload: logEntry,
            createdAt: new Date().toISOString(),
          },
          uid
        );
        set({ offlineQueueCount: q.length });
      }
    }

    return updatedRef;
  },

  revertCoordinateChange: async (logId, reason = 'Revert to previous verified coordinates') => {
    const state = get();
    const targetLog = state.changeLogs.find((l) => l.id === logId);
    if (!targetLog) return false;

    const uid = getActiveCloudUid() || targetLog.userId || 'guest';

    if (targetLog.recordType === 'plot') {
      const plot = state.savedPlots.find((p) => p.id === targetLog.recordId);
      if (!plot) return false;

      const nextUtm = wgs84ToUtm40N(targetLog.previousLat, targetLog.previousLng);
      const revertedPlot = buildValidatedPlotPayload({
        ...plot,
        lat: targetLog.previousLat,
        lng: targetLog.previousLng,
        easting: nextUtm?.easting,
        northing: nextUtm?.northing,
        userId: uid,
      });

      const revertLog = buildValidatedChangeLogPayload({
        id: `log_rev_${Date.now()}`,
        recordId: plot.id,
        recordType: 'plot',
        recordLabel: targetLog.recordLabel,
        municipality: plot.municipality,
        community: plot.community,
        plotNumber: plot.plotNumber,
        previousLat: plot.lat,
        previousLng: plot.lng,
        newLat: targetLog.previousLat,
        newLng: targetLog.previousLng,
        previousEasting: plot.easting,
        previousNorthing: plot.northing,
        newEasting: nextUtm?.easting,
        newNorthing: nextUtm?.northing,
        editedAt: new Date().toISOString(),
        editSource: 'audit_log_revert',
        editedByUid: auth.currentUser?.uid || null,
        editedByEmail: auth.currentUser?.email || null,
        reason,
        reviewStatus: 'reverted',
        actionType: 'revert',
        revertedFromLogId: targetLog.id,
        classification: plot.classification,
        userId: uid,
      });

      const nextPlots = state.savedPlots.map((p) => (p.id === plot.id ? revertedPlot : p));
      const nextLogs = [revertLog, ...state.changeLogs];
      writeOfflinePlots(nextPlots, uid);
      writeOfflineChangeLogs(nextLogs, uid);
      set({ savedPlots: nextPlots, changeLogs: nextLogs });

      if (getActiveCloudUid()) {
        try {
          await Promise.all([
            savePlotToCloud(revertedPlot),
            appendCoordinateChangeLogToCloud(revertLog),
          ]);
        } catch {
          // queued on next load
        }
      }
      return true;
    }

    if (targetLog.recordType === 'municipality_reference') {
      const ref = state.municipalityRefs.find((r) => r.id === targetLog.recordId);
      if (!ref) return false;
      const nextUtm = wgs84ToUtm40N(targetLog.previousLat, targetLog.previousLng);
      const revertedRef = buildValidatedMunicipalityRefPayload({
        ...ref,
        latitude: targetLog.previousLat,
        longitude: targetLog.previousLng,
        easting: nextUtm?.easting,
        northing: nextUtm?.northing,
        userId: uid,
      });
      const revertLog = buildValidatedChangeLogPayload({
        id: `log_rev_mun_${Date.now()}`,
        recordId: ref.id,
        recordType: 'municipality_reference',
        recordLabel: ref.nameAr || ref.canonicalMunicipality,
        municipality: ref.canonicalMunicipality,
        previousLat: ref.latitude,
        previousLng: ref.longitude,
        newLat: targetLog.previousLat,
        newLng: targetLog.previousLng,
        editedAt: new Date().toISOString(),
        editSource: 'audit_log_revert',
        editedByUid: auth.currentUser?.uid || null,
        editedByEmail: auth.currentUser?.email || null,
        reason,
        reviewStatus: 'reverted',
        actionType: 'revert',
        revertedFromLogId: targetLog.id,
        classification: 'municipality_building_reference',
        userId: uid,
      });

      const nextRefs = state.municipalityRefs.map((r) => (r.id === ref.id ? revertedRef : r));
      const nextLogs = [revertLog, ...state.changeLogs];
      writeOfflineMunicipalityRefs(nextRefs, uid);
      writeOfflineChangeLogs(nextLogs, uid);
      set({ municipalityRefs: nextRefs, changeLogs: nextLogs });

      if (getActiveCloudUid()) {
        try {
          await Promise.all([
            saveMunicipalityRefToCloud(revertedRef),
            appendCoordinateChangeLogToCloud(revertLog),
          ]);
        } catch {
          // ignore
        }
      }
      return true;
    }

    return false;
  },

  syncFromProject: (project) => {
    if (!project) return;
    const rawSector = project.gisData?.sectorName || '';
    const rawEmirate = project.gisData?.emirate || project.licensingAuthority || 'الشارقة';
    const { municipality, community } = matchMunicipalityFromSector(rawSector, rawEmirate);
    const plotNum = project.gisData?.plotNumber || '';
    const baseRes = resolveCadastralSearch({
      municipality,
      community,
      plotNumber: plotNum || '783',
    });

    const projectLat = Number(project.gisData?.latitude);
    const projectLng = Number(project.gisData?.longitude);
    const hasValidProjectCoord = isValidSharjahCoord(projectLat, projectLng);
    const utm = hasValidProjectCoord ? wgs84ToUtm40N(projectLat, projectLng) : null;

    if (hasValidProjectCoord) {
      const boundary = verifySharjahBoundary(projectLat, projectLng, municipality);
      const isOfficial =
        project.gisData?.coordinateSource === 'survey_croquis' ||
        project.gisData?.coordinateSource === 'municipality_gis';

      set({
        selectedMunicipality: municipality,
        selectedCommunity: community,
        plotNumberInput: plotNum,
        activeResolution: {
          ...baseRes,
          plotNumber: plotNum,
          classification: isOfficial ? 'cadastral_plot' : baseRes.classification === 'search_failure' ? 'community_centroid' : baseRes.classification,
          lat: projectLat,
          lng: projectLng,
          easting: utm?.easting ?? baseRes.easting,
          northing: utm?.northing ?? baseRes.northing,
          source: isOfficial ? 'Project Survey Croquis / Municipality GIS' : baseRes.source,
          verificationStatus:
            project.gisData?.reliabilityStatus || baseRes.verificationStatus,
          boundaryVerificationStatus: boundary.status,
          boundaryNoticeAr: boundary.noticeAr,
          boundaryNoticeEn: boundary.noticeEn,
          zoningLabelAr: project.gisData?.zoning || baseRes.zoningLabelAr,
          setbacks: project.gisData?.setbacks || baseRes.setbacks,
        },
        lastError: null,
      });
    } else {
      set({
        selectedMunicipality: municipality,
        selectedCommunity: community,
        plotNumberInput: plotNum,
        activeResolution: baseRes,
      });
    }
  },
}));
