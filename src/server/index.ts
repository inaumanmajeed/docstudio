import { CORE_MODULE_ID } from '../core/index.js';

export const SERVER_MODULE_ID = 'ds:server' as const;
export const SERVER_DEPENDS_ON = CORE_MODULE_ID;
export { isPrivateAddress } from './addresses.js';
export { prepareAssets, collectImageSources } from './assets.js';
export { createPdfHandler, createPdfHttpServer } from './http.js';
export type { HandlerOptions, HttpRequestLike, HttpResponseLike, HttpServerLike } from './http.js';
export { createNodeNetwork } from './node-network.js';
export { fetchRemoteImage } from './network.js';
export type { RemoteImage } from './network.js';
export { launchPlaywright } from './playwright.js';
export type { LaunchOptions } from './playwright.js';
export { countPages, isPdf } from './pdf-info.js';
export { createPdfService, DEFAULT_SERVICE_LIMITS, DOCUMENT_CSP } from './service.js';
export type {
  BrowserLike,
  ContextLike,
  ContextOptionsLike,
  JobLog,
  NetworkAdapter,
  PageLike,
  PdfFeatures,
  PdfOptionsLike,
  PdfService,
  PdfServiceOptions,
  RemoteResponse,
  RequestLike,
  RouteLike,
  ServiceLimits,
  ServiceResult,
  ServiceStats,
} from './types.js';
export { assetResolverFor, resolverForDocument } from './asset-resolver.js';
export { createMemoryStorage } from './memory-storage.js';
export type { MemoryStorageOptions } from './memory-storage.js';
export {
  ASSET_MIME_TYPES,
  COMPONENT_NAME,
  DEFAULT_STORAGE_LIMITS,
  STORAGE_ID,
  checkAsset,
  checkComponentName,
  checkId,
  checkPublish,
  checkTemplate,
  checkVersion,
  failure,
  sizeOf,
  success,
} from './storage.js';
export type {
  AssetData,
  AssetStore,
  AssetSummary,
  ComponentPublishRequest,
  ComponentStorage,
  ComponentSummary,
  ComponentVersion,
  Storage,
  StorageErrorCode,
  StorageLimits,
  StorageResult,
  StoredComponent,
  StoredTemplate,
  TemplateStore,
  TemplateSummary,
} from './storage.js';
export { createFileStorage } from './file-storage.js';
export type { FileOperations, FileStorageOptions } from './file-storage.js';
export { createHostHandler, DEFAULT_HOST_LIMITS } from './host.js';
export type { HostHandler, HostLimits, HostOptions, HostRequestLike } from './host.js';
