import { Platform } from 'react-native';
import { dateKey } from './training';

export type HealthConnectAvailability = 'available' | 'unavailable' | 'needs_update';

type HealthConnectModule = typeof import('react-native-health-connect');

function getModule(): HealthConnectModule | null {
  if (Platform.OS !== 'android') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-health-connect') as HealthConnectModule;
  } catch {
    return null;
  }
}

export async function getHealthConnectAvailability(): Promise<HealthConnectAvailability> {
  const hc = getModule();
  if (!hc) return 'unavailable';
  try {
    const status = await hc.getSdkStatus();
    if (status === hc.SdkAvailabilityStatus.SDK_AVAILABLE) return 'available';
    if (status === hc.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needs_update';
    return 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function hasHealthConnectStepsPermission(): Promise<boolean> {
  const hc = getModule();
  if (!hc) return false;
  try {
    const ok = await hc.initialize();
    if (!ok) return false;
    const granted = await hc.getGrantedPermissions();
    return granted.some(p => 'recordType' in p && p.recordType === 'Steps' && p.accessType === 'read');
  } catch {
    return false;
  }
}

export async function requestHealthConnectStepsPermission(): Promise<boolean> {
  const hc = getModule();
  if (!hc) return false;
  try {
    const ok = await hc.initialize();
    if (!ok) return false;
    const granted = await hc.requestPermission([{ accessType: 'read', recordType: 'Steps' }]);
    return granted.some(p => 'recordType' in p && p.recordType === 'Steps' && p.accessType === 'read');
  } catch {
    return false;
  }
}

export async function readHealthConnectStepsLastDays(days = 14): Promise<Record<string, number>> {
  const hc = getModule();
  if (!hc) return {};
  try {
    const ok = await hc.initialize();
    if (!ok) return {};

    const now = new Date();
    const out: Record<string, number> = {};

    for (let offset = days - 1; offset >= 0; offset--) {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 0, 0, 0, 0);
      const end =
        offset === 0
          ? now
          : new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 23, 59, 59, 999);
      try {
        const agg = await hc.aggregateRecord({
          recordType: 'Steps',
          timeRangeFilter: {
            operator: 'between',
            startTime: start.toISOString(),
            endTime: end.toISOString(),
          },
        });
        const count = typeof agg.COUNT_TOTAL === 'number' && Number.isFinite(agg.COUNT_TOTAL) ? Math.floor(agg.COUNT_TOTAL) : 0;
        if (count > 0) {
          out[dateKey(start)] = count;
        }
      } catch {
        // Ignore individual day read failures and keep syncing remaining days.
      }
    }

    return out;
  } catch {
    return {};
  }
}

export function openHealthConnectApp(): void {
  const hc = getModule();
  if (!hc) return;
  try {
    hc.openHealthConnectSettings();
  } catch {
    // No-op if unavailable.
  }
}
