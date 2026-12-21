import { useCallback, useEffect, useRef, useState } from 'react';

export interface CameraNumericRange {
  min: number;
  max: number;
  step: number;
}

export interface MobileCameraFocusCapability {
  autoMode: 'continuous' | 'single-shot' | null;
  supportsManual: boolean;
  distance: CameraNumericRange | null;
}

export interface MobileCameraCapabilities {
  zoom: CameraNumericRange | null;
  focus: MobileCameraFocusCapability | null;
  exposure: CameraNumericRange | null;
  torch: boolean;
}

export interface MobileCameraOpticsValues {
  zoom: number;
  focusMode: 'auto' | 'manual';
  focusDistance: number;
  exposure: number;
  torch: boolean;
}

interface ExtendedNumericCapability {
  min?: number;
  max?: number;
  step?: number;
}

interface ExtendedMediaTrackCapabilities extends MediaTrackCapabilities {
  zoom?: ExtendedNumericCapability;
  focusMode?: string[];
  focusDistance?: ExtendedNumericCapability;
  exposureCompensation?: ExtendedNumericCapability;
  torch?: boolean;
}

interface ExtendedMediaTrackSettings extends MediaTrackSettings {
  zoom?: number;
  focusMode?: string;
  focusDistance?: number;
  exposureCompensation?: number;
  torch?: boolean;
}

interface ExtendedMediaTrackConstraintSet extends MediaTrackConstraintSet {
  zoom?: number;
  focusMode?: string;
  focusDistance?: number;
  exposureCompensation?: number;
  torch?: boolean;
}

const EMPTY_CAPABILITIES: MobileCameraCapabilities = {
  zoom: null,
  focus: null,
  exposure: null,
  torch: false,
};

const DEFAULT_VALUES: MobileCameraOpticsValues = {
  zoom: 1,
  focusMode: 'auto',
  focusDistance: 0,
  exposure: 0,
  torch: false,
};

function parseRange(
  raw: ExtendedNumericCapability | undefined,
  defaultStep: number
): CameraNumericRange | null {
  if (
    !raw ||
    typeof raw.min !== 'number' ||
    typeof raw.max !== 'number' ||
    !Number.isFinite(raw.min) ||
    !Number.isFinite(raw.max) ||
    raw.max <= raw.min
  ) {
    return null;
  }
  const step =
    typeof raw.step === 'number' && Number.isFinite(raw.step) && raw.step > 0
      ? raw.step
      : defaultStep;
  return { min: raw.min, max: raw.max, step };
}

function clampToRange(val: number, range: CameraNumericRange): number {
  const clamped = Math.max(range.min, Math.min(range.max, val));
  if (range.step <= 0) return clamped;
  const steps = Math.round((clamped - range.min) / range.step);
  const snapped = range.min + steps * range.step;
  return Math.max(range.min, Math.min(range.max, Number(snapped.toFixed(4))));
}

function readTrackCapabilities(track: MediaStreamTrack): {
  caps: MobileCameraCapabilities;
  values: MobileCameraOpticsValues;
} {
  let rawCaps: ExtendedMediaTrackCapabilities = {};
  let rawSettings: ExtendedMediaTrackSettings = {};

  try {
    if (typeof track.getCapabilities === 'function') {
      rawCaps = (track.getCapabilities() ?? {}) as ExtendedMediaTrackCapabilities;
    }
  } catch {
    rawCaps = {};
  }

  try {
    if (typeof track.getSettings === 'function') {
      rawSettings = (track.getSettings() ?? {}) as ExtendedMediaTrackSettings;
    }
  } catch {
    rawSettings = {};
  }

  const zoomRange = parseRange(rawCaps.zoom, 0.1);
  const exposureRange = parseRange(rawCaps.exposureCompensation, 0.25);
  const focusModes = Array.isArray(rawCaps.focusMode) ? rawCaps.focusMode : [];
  const autoMode: 'continuous' | 'single-shot' | null = focusModes.includes('continuous')
    ? 'continuous'
    : focusModes.includes('single-shot')
      ? 'single-shot'
      : null;
  const supportsManual = focusModes.includes('manual');
  const focusDistanceRange = supportsManual ? parseRange(rawCaps.focusDistance, 0.05) : null;
  const focusCap: MobileCameraFocusCapability | null =
    focusDistanceRange || (autoMode && supportsManual)
      ? { autoMode, supportsManual, distance: focusDistanceRange }
      : null;

  const zoomVal = zoomRange
    ? clampToRange(
        typeof rawSettings.zoom === 'number' ? rawSettings.zoom : Math.max(zoomRange.min, 1),
        zoomRange
      )
    : 1;

  const exposureVal = exposureRange
    ? clampToRange(
        typeof rawSettings.exposureCompensation === 'number'
          ? rawSettings.exposureCompensation
          : 0,
        exposureRange
      )
    : 0;

  const initialFocusMode: 'auto' | 'manual' =
    focusCap?.supportsManual && rawSettings.focusMode === 'manual' ? 'manual' : 'auto';

  const focusDistVal = focusDistanceRange
    ? clampToRange(
        typeof rawSettings.focusDistance === 'number'
          ? rawSettings.focusDistance
          : (focusDistanceRange.min + focusDistanceRange.max) / 2,
        focusDistanceRange
      )
    : 0;

  return {
    caps: {
      zoom: zoomRange,
      focus: focusCap,
      exposure: exposureRange,
      torch: Boolean(rawCaps.torch),
    },
    values: {
      zoom: zoomVal,
      focusMode: initialFocusMode,
      focusDistance: focusDistVal,
      exposure: exposureVal,
      torch: Boolean(rawCaps.torch && rawSettings.torch),
    },
  };
}

export function useMobileCameraOptics(stream: MediaStream | null, active: boolean) {
  const [capabilities, setCapabilities] = useState<MobileCameraCapabilities>(EMPTY_CAPABILITIES);
  const [values, setValues] = useState<MobileCameraOpticsValues>(DEFAULT_VALUES);

  const trackRef = useRef<MediaStreamTrack | null>(null);
  const capsRef = useRef<MobileCameraCapabilities>(EMPTY_CAPABILITIES);
  const valuesRef = useRef<MobileCameraOpticsValues>(DEFAULT_VALUES);
  const pendingPatchRef = useRef<ExtendedMediaTrackConstraintSet | null>(null);
  const applyingRef = useRef(false);

  capsRef.current = capabilities;
  valuesRef.current = values;

  const drainConstraints = useCallback(async () => {
    if (applyingRef.current) return;
    applyingRef.current = true;
    try {
      while (pendingPatchRef.current) {
        const track = trackRef.current;
        const patch = pendingPatchRef.current;
        pendingPatchRef.current = null;
        if (!track || track.readyState !== 'live' || typeof track.applyConstraints !== 'function') {
          break;
        }
        try {
          await track.applyConstraints({
            advanced: [patch as MediaTrackConstraintSet],
          });
        } catch {
          try {
            await track.applyConstraints(patch as MediaTrackConstraints);
          } catch {
            // Browser rejected a constraint combination on this sensor; keep remaining state safe
          }
        }
      }
    } finally {
      applyingRef.current = false;
      if (pendingPatchRef.current) {
        void drainConstraints();
      }
    }
  }, []);

  const enqueueConstraint = useCallback(
    (patch: ExtendedMediaTrackConstraintSet) => {
      pendingPatchRef.current = {
        ...(pendingPatchRef.current ?? {}),
        ...patch,
      };
      void drainConstraints();
    },
    [drainConstraints]
  );

  useEffect(() => {
    pendingPatchRef.current = null;
    const videoTrack = active && stream ? stream.getVideoTracks()[0] ?? null : null;
    trackRef.current = videoTrack;

    if (!videoTrack) {
      setCapabilities(EMPTY_CAPABILITIES);
      setValues(DEFAULT_VALUES);
      return;
    }

    const syncCapabilities = () => {
      if (trackRef.current !== videoTrack) return;
      const parsed = readTrackCapabilities(videoTrack);
      setCapabilities(parsed.caps);
      setValues(parsed.values);
    };

    syncCapabilities();
    // Re-read slightly after stream stabilization (some Android HAL drivers report full ranges after first frame)
    const retryTimer = window.setTimeout(syncCapabilities, 260);
    return () => {
      window.clearTimeout(retryTimer);
      pendingPatchRef.current = null;
    };
  }, [stream, active]);

  const setZoom = useCallback(
    (nextZoom: number) => {
      const range = capsRef.current.zoom;
      if (!range) return;
      const clamped = clampToRange(nextZoom, range);
      setValues((prev) => (prev.zoom === clamped ? prev : { ...prev, zoom: clamped }));
      enqueueConstraint({ zoom: clamped });
    },
    [enqueueConstraint]
  );

  const setFocusMode = useCallback(
    (mode: 'auto' | 'manual') => {
      const focusCap = capsRef.current.focus;
      if (!focusCap) return;
      if (mode === 'manual' && focusCap.supportsManual) {
        const dist = valuesRef.current.focusDistance;
        setValues((prev) => ({ ...prev, focusMode: 'manual' }));
        enqueueConstraint(
          focusCap.distance
            ? { focusMode: 'manual', focusDistance: dist }
            : { focusMode: 'manual' }
        );
      } else if (mode === 'auto' && focusCap.autoMode) {
        setValues((prev) => ({ ...prev, focusMode: 'auto' }));
        enqueueConstraint({ focusMode: focusCap.autoMode });
      }
    },
    [enqueueConstraint]
  );

  const setFocusDistance = useCallback(
    (nextDistance: number) => {
      const focusCap = capsRef.current.focus;
      if (!focusCap?.distance || !focusCap.supportsManual) return;
      const clamped = clampToRange(nextDistance, focusCap.distance);
      setValues((prev) => ({
        ...prev,
        focusMode: 'manual',
        focusDistance: clamped,
      }));
      enqueueConstraint({ focusMode: 'manual', focusDistance: clamped });
    },
    [enqueueConstraint]
  );

  const setExposure = useCallback(
    (nextEv: number) => {
      const range = capsRef.current.exposure;
      if (!range) return;
      const clamped = clampToRange(nextEv, range);
      setValues((prev) => (prev.exposure === clamped ? prev : { ...prev, exposure: clamped }));
      enqueueConstraint({ exposureCompensation: clamped });
    },
    [enqueueConstraint]
  );

  const toggleTorch = useCallback(() => {
    if (!capsRef.current.torch) return;
    const next = !valuesRef.current.torch;
    setValues((prev) => ({ ...prev, torch: next }));
    enqueueConstraint({ torch: next });
  }, [enqueueConstraint]);

  return {
    capabilities,
    values,
    setZoom,
    setFocusMode,
    setFocusDistance,
    setExposure,
    toggleTorch,
  };
}
