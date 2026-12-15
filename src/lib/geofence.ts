import type { GeoReading } from './db';

export const DEFAULT_GEOFENCE_RADIUS_METERS = 15;
export const LOW_GPS_ACCURACY_THRESHOLD_METERS = 50;

export const HIGH_ACCURACY_GPS_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10000,
  maximumAge: 0,
};

/**
 * Computes exact great-circle distance in meters using the Haversine formula.
 */
export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const EARTH_RADIUS_METERS = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

function formatDistanceLabel(exactMeters: number, radiusMeters: number): string {
  const rounded = Math.round(exactMeters);
  if (exactMeters > radiusMeters && rounded <= radiusMeters) {
    return `${exactMeters.toFixed(1)}m`;
  }
  return `${rounded}m`;
}

export interface GeofenceCheckResult {
  allowed: boolean;
  distanceMeters: number | null;
  exactDistanceMeters: number | null;
  accuracyMeters: number | null;
  poorAccuracy: boolean;
  poorAccuracyWarning: string | null;
  message: string;
  geo: GeoReading | null;
  errorCode?: 'unsupported' | 'permission_denied' | 'position_unavailable' | 'timeout' | 'outside_radius';
}

export function verifyStudentGeofence(target: {
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
}): Promise<GeofenceCheckResult> {
  const allowedRadius =
    Number.isFinite(target.geofenceRadiusMeters) && target.geofenceRadiusMeters > 0
      ? target.geofenceRadiusMeters
      : DEFAULT_GEOFENCE_RADIUS_METERS;

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return Promise.resolve({
      allowed: false,
      distanceMeters: null,
      exactDistanceMeters: null,
      accuracyMeters: null,
      poorAccuracy: false,
      poorAccuracyWarning: null,
      message:
        'Your browser does not support GPS location services. Please open InnoLab on a mobile browser with GPS enabled.',
      geo: null,
      errorCode: 'unsupported',
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const exactMeters = haversineDistanceMeters(
          latitude,
          longitude,
          target.latitude,
          target.longitude
        );
        const roundedMeters = Math.round(exactMeters);
        const accuracyMeters = Math.round(accuracy || 0);
        const poorAccuracy = accuracyMeters > LOW_GPS_ACCURACY_THRESHOLD_METERS;
        const poorAccuracyWarning = poorAccuracy
          ? `GPS accuracy is low (±${accuracyMeters}m, common on desktop Wi-Fi). Enable Precise Location / GPS on a mobile device for accurate ${allowedRadius}m verification.`
          : null;

        const verifiedAt = new Date().toISOString();
        const withinGeofence = exactMeters <= allowedRadius;
        const geo: GeoReading = {
          lat: Number(latitude.toFixed(6)),
          lng: Number(longitude.toFixed(6)),
          accuracy: accuracyMeters,
          distanceMeters: roundedMeters,
          withinGeofence,
          verifiedAt,
        };

        if (!withinGeofence) {
          const distLabel = formatDistanceLabel(exactMeters, allowedRadius);
          resolve({
            allowed: false,
            distanceMeters: roundedMeters,
            exactDistanceMeters: exactMeters,
            accuracyMeters,
            poorAccuracy,
            poorAccuracyWarning,
            message: `You are ${distLabel} away from the Innovation Lab. You must be within ${allowedRadius}m to check in.`,
            geo,
            errorCode: 'outside_radius',
          });
          return;
        }

        resolve({
          allowed: true,
          distanceMeters: roundedMeters,
          exactDistanceMeters: exactMeters,
          accuracyMeters,
          poorAccuracy,
          poorAccuracyWarning,
          message: `Location verified (${roundedMeters}m from Innovation Lab, within ${allowedRadius}m radius).`,
          geo,
        });
      },
      (geoError) => {
        if (geoError.code === 1) {
          resolve({
            allowed: false,
            distanceMeters: null,
            exactDistanceMeters: null,
            accuracyMeters: null,
            poorAccuracy: false,
            poorAccuracyWarning: null,
            message:
              'Location permission was denied. Please allow Location Services / GPS access for this site in your browser settings and try again.',
            geo: null,
            errorCode: 'permission_denied',
          });
          return;
        }

        if (geoError.code === 3) {
          resolve({
            allowed: false,
            distanceMeters: null,
            exactDistanceMeters: null,
            accuracyMeters: null,
            poorAccuracy: false,
            poorAccuracyWarning: null,
            message:
              'GPS request timed out after 10 seconds. Please turn on device Location Services / high-accuracy GPS and try again.',
            geo: null,
            errorCode: 'timeout',
          });
          return;
        }

        resolve({
          allowed: false,
          distanceMeters: null,
          exactDistanceMeters: null,
          accuracyMeters: null,
          poorAccuracy: false,
          poorAccuracyWarning: null,
          message:
            'Your current location is unavailable. Please enable GPS / Location Services on your device and retry.',
          geo: null,
          errorCode: 'position_unavailable',
        });
      },
      HIGH_ACCURACY_GPS_OPTIONS
    );
  });
}

export interface CaptureLabLocationResult {
  ok: boolean;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
  poorAccuracy?: boolean;
  poorAccuracyWarning?: string | null;
  error?: string;
}

export function captureCurrentLabCoordinates(): Promise<CaptureLabLocationResult> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return Promise.resolve({
      ok: false,
      error:
        'Browser geolocation is not supported here. Please enter latitude and longitude manually or use a GPS-enabled device.',
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = Number(position.coords.latitude.toFixed(6));
        const longitude = Number(position.coords.longitude.toFixed(6));
        const accuracyMeters = Math.round(position.coords.accuracy || 0);
        const poorAccuracy = accuracyMeters > LOW_GPS_ACCURACY_THRESHOLD_METERS;
        const poorAccuracyWarning = poorAccuracy
          ? `Measured accuracy is ±${accuracyMeters}m (typical of desktop Wi-Fi). For a tight 15m geofence, stand inside the Innovation Lab and capture coordinates using a mobile device with Precise GPS enabled.`
          : null;

        resolve({
          ok: true,
          latitude,
          longitude,
          accuracyMeters,
          poorAccuracy,
          poorAccuracyWarning,
        });
      },
      (geoError) => {
        if (geoError.code === 1) {
          resolve({
            ok: false,
            error:
              'Location permission denied. Please enable Location Services / GPS permission for this site in your browser settings and try again.',
          });
          return;
        }
        if (geoError.code === 3) {
          resolve({
            ok: false,
            error:
              'GPS request timed out after 10 seconds. Please enable Location Services / high-accuracy GPS and try again.',
          });
          return;
        }
        resolve({
          ok: false,
          error:
            'Location unavailable. Please enable GPS / Location Services on your device and try again.',
        });
      },
      HIGH_ACCURACY_GPS_OPTIONS
    );
  });
}
