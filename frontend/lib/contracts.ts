import type { UpdateLog } from './api';
import type { AssetSettingTransport, ClientAssetSetting } from './asset-transport';

export type SearchParamsRecord = { [key: string]: string | string[] | undefined };

export type UpdateLogWithPin = UpdateLog & { isPinned?: boolean };

export interface StatusPageData {
  settings: ClientAssetSetting[];
  updates: UpdateLogWithPin[];
}

export interface StatusPageTransport {
  settings: AssetSettingTransport[];
  updates: UpdateLogWithPin[];
}
