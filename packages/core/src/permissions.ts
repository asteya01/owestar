import config from '../../../config/permissions.config.json';

export interface PermissionInfo { title: string; icon: string; required: boolean; why: string; ios: string; android: string; ifDenied: string; }
export type PermissionKey = 'camera' | 'photos' | 'notifications' | 'faceid' | 'contacts' | 'internet';
/** The wording for every permission. Edit config/permissions.config.json, not this file. */
export const PERMISSIONS = config.permissions as unknown as Record<PermissionKey, PermissionInfo>;
export const APP_INFO = config.app;
export const DATA_SAFETY = config.dataSafety;
