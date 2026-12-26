import type { AssetNetwork, AssetSetting } from './api';

export type ClientAssetSetting = Omit<AssetSetting, 'pid'> & { rowKey: string };

export type AssetSettingTransport = [
  name: string,
  symbol: string,
  assetTypeName: string,
  assetGroupName: string,
  flags: number,
  stakeable: number,
  margin: number,
  networks: AssetNetwork[],
  isNew: boolean,
  shortMargin?: number,
];

const WITHDRAW_ACTIVE = 1 << 0;
const DEPOSIT_ACTIVE = 1 << 1;
const BUY_ACTIVE = 1 << 2;
const SELL_ACTIVE = 1 << 3;
const LIMIT_ORDER = 1 << 4;
const FUSION = 1 << 5;
const MAINTENANCE = 1 << 6;

export const encodeAssetSettings = (settings: AssetSetting[]): AssetSettingTransport[] => (
  settings.map(asset => {
    let flags = 0;

    if (asset.withdraw_active) flags |= WITHDRAW_ACTIVE;
    if (asset.deposit_active) flags |= DEPOSIT_ACTIVE;
    if (asset.buy_active) flags |= BUY_ACTIVE;
    if (asset.sell_active) flags |= SELL_ACTIVE;
    if (asset.limit_order) flags |= LIMIT_ORDER;
    if (asset.fusion) flags |= FUSION;
    if (asset.maintenance) flags |= MAINTENANCE;

    const transport: AssetSettingTransport = [
      asset.name,
      asset.symbol,
      asset.asset_type_name,
      asset.asset_group_name,
      flags,
      asset.stakeable,
      asset.margin,
      asset.networks,
      Boolean(asset.isNew),
    ];
    if (asset.short_margin !== undefined) transport.push(asset.short_margin);
    return transport;
  })
);

export const decodeAssetSettings = (settings: AssetSettingTransport[]): ClientAssetSetting[] => {
  // Assign keys once across the full snapshot, before sorting, filtering or pagination.
  const occurrences = new Map<string, number>();
  return settings.map(asset => {
    const [
      name,
      symbol,
      assetTypeName,
      assetGroupName,
      flags,
      stakeable,
      margin,
      networks,
      isNew,
      shortMargin,
    ] = asset;

    const identity = JSON.stringify([symbol, name, assetTypeName, assetGroupName]);
    const occurrence = occurrences.get(identity) ?? 0;
    occurrences.set(identity, occurrence + 1);

    return {
      rowKey: occurrence === 0 ? identity : `${identity}:${occurrence}`,
      name,
      symbol,
      asset_type_name: assetTypeName,
      asset_group_name: assetGroupName,
      withdraw_active: Boolean(flags & WITHDRAW_ACTIVE),
      deposit_active: Boolean(flags & DEPOSIT_ACTIVE),
      buy_active: Boolean(flags & BUY_ACTIVE),
      sell_active: Boolean(flags & SELL_ACTIVE),
      limit_order: Boolean(flags & LIMIT_ORDER),
      stakeable,
      fusion: Boolean(flags & FUSION),
      maintenance: Boolean(flags & MAINTENANCE),
      margin,
      ...(shortMargin !== undefined ? { short_margin: shortMargin } : {}),
      networks,
      isNew,
    };
  });
};
