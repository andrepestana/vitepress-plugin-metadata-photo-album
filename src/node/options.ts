import path from 'node:path'

import { resolveGpsMode } from '../shared/normalization'
import type {
  MetadataPhotoAlbumOptions,
  OutputImageFormat
} from '../shared/types'

import type { ResolvedMetadataPhotoAlbumOptions } from './internal-types'
import { normalizePublicPath } from './utils'

const DEFAULT_FORMATS: OutputImageFormat[] = ['webp']
const DEFAULT_QUALITY: Record<OutputImageFormat, number> = {
  webp: 82,
  avif: 55
}

export function resolveOptions(
  options: MetadataPhotoAlbumOptions = {},
  rootDir: string
): ResolvedMetadataPhotoAlbumOptions {
  const gps = resolveGpsMode(options.includeGps, options.gps)

  const formats = Array.from(
    new Set(options.formats?.length ? options.formats : DEFAULT_FORMATS)
  )
  const supportedExtensions = options.supportedExtensions?.map((extension) =>
    extension.toLowerCase()
  ) ?? ['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff']

  const outputDir = path.resolve(
    rootDir,
    options.outputDir ?? 'public/generated/photo-albums'
  )

  return {
    rootDir,
    sourceDir: path.resolve(rootDir, options.sourceDir ?? 'photos'),
    outputDir,
    publicPath: normalizePublicPath(
      options.publicPath ?? '/generated/photo-albums/'
    ),
    nestedAlbums: options.nestedAlbums ?? false,
    strict: options.strict ?? false,
    gps,
    gpsPrecision: options.gpsPrecision ?? 2,
    stripGeneratedMetadata: options.stripGeneratedMetadata ?? true,
    thumbnailWidths: options.thumbnailWidths?.length
      ? Array.from(new Set(options.thumbnailWidths)).sort(
          (left, right) => left - right
        )
      : [320, 640],
    displayWidths: options.displayWidths?.length
      ? Array.from(new Set(options.displayWidths)).sort(
          (left, right) => left - right
        )
      : [1280, 1920],
    formats,
    quality: {
      webp: options.quality?.webp ?? DEFAULT_QUALITY.webp,
      avif: options.quality?.avif ?? DEFAULT_QUALITY.avif
    },
    supportedExtensions,
    cacheFile: path.join(outputDir, '.metadata-photo-album-cache.json'),
    ownershipFile: path.join(outputDir, '.metadata-photo-album-owned.json')
  }
}
