import type { HmrContext, ResolvedConfig, ViteDevServer } from 'vite'

import type {
  AlbumSidecarData,
  GpsMode,
  MetadataPhotoAlbumOptions,
  OutputImageFormat,
  PhotoAlbumManifest,
  PhotoMetadata,
  PhotoSidecarData,
  PhotoAlbumSort
} from '../shared/types'

export interface RuntimeMessage {
  level: 'warn' | 'error'
  message: string
  file?: string
}

export interface ResolvedMetadataPhotoAlbumOptions extends Required<
  Omit<
    MetadataPhotoAlbumOptions,
    'includeGps' | 'gps' | 'quality' | 'formats' | 'supportedExtensions'
  >
> {
  rootDir: string
  sourceDir: string
  outputDir: string
  publicPath: string
  cacheFile: string
  ownershipFile: string
  gps: GpsMode
  formats: OutputImageFormat[]
  quality: Record<OutputImageFormat, number>
  supportedExtensions: string[]
}

export interface AlbumDirectoryRecord {
  slug: string
  relativeDir: string
  directory: string
  fallbackTitle: string
  albumSidecarPath?: string
  albumSidecar?: AlbumSidecarData
  photoRecords: SourcePhotoRecord[]
}

export interface SourcePhotoRecord {
  albumSlug: string
  albumDirectory: string
  albumRelativeDir: string
  filePath: string
  relativePath: string
  filename: string
  sidecarPath?: string
  sidecar?: PhotoSidecarData
  albumSidecar?: AlbumSidecarData
}

export interface DerivativeAsset {
  src: string
  srcset?: string
  sources: Array<{
    format: OutputImageFormat
    src: string
    srcset?: string
    sizes?: string
    type: `image/${OutputImageFormat}`
  }>
}

export interface ProcessedPhotoRecord {
  manifestPhoto: PhotoMetadata
  generatedFiles: string[]
}

export interface CachedPhotoRecord {
  manifestPhoto: PhotoMetadata
  sourceMtimeMs: number
  sourceSize: number
  sidecarMtimeMs?: number
  albumMtimeMs?: number
  signature: string
  generatedFiles: string[]
}

export interface CacheFileContents {
  version: number
  photos: Record<string, CachedPhotoRecord>
}

export interface OwnershipFileContents {
  version: number
  files: string[]
}

export interface BuildContext {
  options: ResolvedMetadataPhotoAlbumOptions
  config?: ResolvedConfig
  server?: ViteDevServer
  emitMessage: (message: RuntimeMessage) => void
}

export interface MetadataExtractionResult {
  exif?: Record<string, unknown>
  iptc?: Record<string, unknown>
  xmp?: Record<string, unknown>
  width?: number
  height?: number
  orientation?: number
}

export interface AlbumBuildResult {
  albums: Record<string, PhotoAlbumManifest>
  ownedFiles: string[]
}

export interface RuntimeHooks {
  onConfigResolved(config: ResolvedConfig): Promise<void>
  onConfigureServer(server: ViteDevServer): Promise<void>
  ensureReady(): Promise<void>
  loadVirtualModule(): Promise<string>
  handleHotUpdate(context: HmrContext): Promise<unknown[]>
}

export interface AlbumManifestSummary {
  slug: string
  title: string
  description?: string
  cover?: string
  sort?: PhotoAlbumSort
  photos: PhotoMetadata[]
}
