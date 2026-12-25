import type { Permission } from './restRules';

/** Browsers get the timer without notifications. */
export const ALERTS_AVAILABLE = false;
export const alertPermission = async (): Promise<Permission> => 'unavailable';
export const requestAlerts = alertPermission;
export function planAlert(_endsAt: Date | null): void {}
