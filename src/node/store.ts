import { access, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { normalizePhotoMetadata } from '../shared/normalization'
import type { PhotoAlbumManifest } from '../shared/types'

import { discoverAlbums } from './discovery'
import { generateDerivativeAssets } from './image-processor'
import type {
  AlbumBuildResult,
  AlbumDirectoryRecord,
  BuildContext,
  CacheFileContents,
  CachedPhotoRecord,
  OwnershipFileContents,
  ProcessedPhotoRecord,
  SourcePhotoRecord
} from './internal-types'
import { extractMetadataFromBuffer, readSourceFile } from './metadata-reader'
import { createProcessingSignature, createStablePhotoId } from './utils'

const CACHE_VERSION = 1

export async function buildAlbumManifests(
  context: BuildContext
): Promise<AlbumBuildResult> {
  await mkdir(context.options.outputDir, { recursive: true })

  const discoveredAlbums = await discoverAlbums(context)
  const cache = await readCacheFile(context)
  const nextCache: CacheFileContents = {
    version: CACHE_VERSION,
    photos: {}
  }

  const ownedFiles = new Set<string>()
  const albums: Record<string, PhotoAlbumManifest> = {}

  for (const albumRecord of discoveredAlbums) {
    const photos: ProcessedPhotoRecord[] = []
    const seenIds = new Set<string>()

    for (const photoRecord of albumRecord.photoRecords) {
      try {
        const processed = await processPhotoRecord(
          context,
          albumRecord,
          photoRecord,
          cache
        )

        if (seenIds.has(processed.manifestPhoto.id)) {
          context.emitMessage({
            level: context.options.strict ? 'error' : 'warn',
            file: photoRecord.filePath,
            message: `Duplicate generated photo id "${processed.manifestPhoto.id}" in album "${albumRecord.slug}".`
          })
          continue
        }

        seenIds.add(processed.manifestPhoto.id)
        photos.push(processed)
        ownedFilesForPhoto(ownedFiles, processed.generatedFiles)

        nextCache.photos[cacheKeyForPhoto(photoRecord)] = {
          manifestPhoto: processed.manifestPhoto,
          sourceMtimeMs: (await stat(photoRecord.filePath)).mtimeMs,
          sourceSize: (await stat(photoRecord.filePath)).size,
          sidecarMtimeMs: photoRecord.sidecarPath
            ? (await stat(photoRecord.sidecarPath)).mtimeMs
            : undefined,
          albumMtimeMs: albumRecord.albumSidecarPath
            ? (await stat(albumRecord.albumSidecarPath)).mtimeMs
            : undefined,
          signature: createPhotoSignature(context, photoRecord),
          generatedFiles: processed.generatedFiles
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        context.emitMessage({
          level: context.options.strict ? 'error' : 'warn',
          file: photoRecord.filePath,
          message: `Unable to process ${path.basename(photoRecord.filePath)}: ${message}`
        })

        if (context.options.strict) {
          throw error
        }
      }
    }

    const manifestPhotos = photos.map((entry) => entry.manifestPhoto)
    const coverPhoto = resolveCoverPhoto(albumRecord, manifestPhotos)

    albums[albumRecord.slug] = {
      slug: albumRecord.slug,
      title: albumRecord.albumSidecar?.title ?? albumRecord.fallbackTitle,
      description: albumRecord.albumSidecar?.description,
      cover: coverPhoto?.thumbnail ?? coverPhoto?.src,
      sort: albumRecord.albumSidecar?.sort,
      photos: manifestPhotos
    }
  }

  await writeCacheFile(context, nextCache)
  await removeStaleOwnedFiles(context, Array.from(ownedFiles))
  await writeOwnershipFile(context, Array.from(ownedFiles))

  return {
    albums,
    ownedFiles: Array.from(ownedFiles)
  }
}

async function processPhotoRecord(
  context: BuildContext,
  albumRecord: AlbumDirectoryRecord,
  photoRecord: SourcePhotoRecord,
  cache: CacheFileContents
): Promise<ProcessedPhotoRecord> {
  const sourceStats = await stat(photoRecord.filePath)
  const sidecarStats = photoRecord.sidecarPath
    ? await stat(photoRecord.sidecarPath)
    : undefined
  const albumSidecarStats = albumRecord.albumSidecarPath
    ? await stat(albumRecord.albumSidecarPath)
    : undefined
  const signature = createPhotoSignature(context, photoRecord)
  const cacheKey = cacheKeyForPhoto(photoRecord)
  const cachedRecord = cache.photos[cacheKey]

  if (
    cachedRecord &&
    cachedRecord.signature === signature &&
    cachedRecord.sourceMtimeMs === sourceStats.mtimeMs &&
    cachedRecord.sourceSize === sourceStats.size &&
    cachedRecord.sidecarMtimeMs === sidecarStats?.mtimeMs &&
    cachedRecord.albumMtimeMs === albumSidecarStats?.mtimeMs &&
    (await generatedFilesExist(context, cachedRecord))
  ) {
    return {
      manifestPhoto: cachedRecord.manifestPhoto,
      generatedFiles: cachedRecord.generatedFiles
    }
  }

  const sourceBuffer = await readSourceFile(photoRecord.filePath)
  const extracted = await extractMetadataFromBuffer(sourceBuffer)
  const photoId = createStablePhotoId(
    photoRecord.albumSlug,
    photoRecord.relativePath
  )
  const generated = await generateDerivativeAssets({
    buffer: sourceBuffer,
    options: context.options,
    albumSlug: photoRecord.albumSlug,
    relativePath: photoRecord.relativePath,
    photoId
  })

  return {
    manifestPhoto: normalizePhotoMetadata({
      album: photoRecord.albumSlug,
      id: photoId,
      filename: photoRecord.filename,
      relativePath: photoRecord.relativePath,
      src: generated.display.src,
      thumbnail: generated.thumbnail.src,
      srcset: generated.display.srcset,
      thumbnailSrcset: generated.thumbnail.srcset,
      sources: generated.display.sources,
      thumbnailSources: generated.thumbnail.sources,
      width: extracted.width,
      height: extracted.height,
      sidecar: photoRecord.sidecar,
      albumDefaults: photoRecord.albumSidecar,
      xmp: extracted.xmp,
      iptc: extracted.iptc,
      exif: extracted.exif,
      gpsMode: context.options.gps,
      gpsPrecision: context.options.gpsPrecision
    }),
    generatedFiles: generated.generatedFiles
  }
}

function resolveCoverPhoto(
  albumRecord: AlbumDirectoryRecord,
  photos: PhotoAlbumManifest['photos']
) {
  const configuredCover = albumRecord.albumSidecar?.cover

  if (configuredCover) {
    const matched = photos.find((photo) => photo.filename === configuredCover)

    if (matched) {
      return matched
    }
  }

  return photos[0]
}

function cacheKeyForPhoto(photoRecord: SourcePhotoRecord): string {
  return `${photoRecord.albumSlug}:${photoRecord.relativePath}`
}

function createPhotoSignature(
  context: BuildContext,
  photoRecord: SourcePhotoRecord
): string {
  return createProcessingSignature({
    relativePath: photoRecord.relativePath,
    albumSlug: photoRecord.albumSlug,
    sidecar: photoRecord.sidecar,
    albumSidecar: photoRecord.albumSidecar,
    gps: context.options.gps,
    gpsPrecision: context.options.gpsPrecision,
    formats: context.options.formats,
    thumbnailWidths: context.options.thumbnailWidths,
    displayWidths: context.options.displayWidths,
    stripGeneratedMetadata: context.options.stripGeneratedMetadata,
    quality: context.options.quality,
    publicPath: context.options.publicPath
  })
}

async function generatedFilesExist(
  context: BuildContext,
  cacheRecord: CachedPhotoRecord
): Promise<boolean> {
  for (const relativeFilePath of cacheRecord.generatedFiles) {
    try {
      await access(path.join(context.options.outputDir, relativeFilePath))
    } catch {
      return false
    }
  }

  return true
}

async function readCacheFile(
  context: BuildContext
): Promise<CacheFileContents> {
  try {
    const raw = await readFile(context.options.cacheFile, 'utf8')
    const parsed = JSON.parse(raw) as CacheFileContents

    if (parsed.version === CACHE_VERSION) {
      return parsed
    }
  } catch {
    return {
      version: CACHE_VERSION,
      photos: {}
    }
  }

  return {
    version: CACHE_VERSION,
    photos: {}
  }
}

async function writeCacheFile(
  context: BuildContext,
  cache: CacheFileContents
): Promise<void> {
  await writeFile(
    context.options.cacheFile,
    `${JSON.stringify(cache, null, 2)}\n`,
    'utf8'
  )
}

async function readOwnershipFile(
  context: BuildContext
): Promise<OwnershipFileContents> {
  try {
    const raw = await readFile(context.options.ownershipFile, 'utf8')
    const parsed = JSON.parse(raw) as OwnershipFileContents

    if (parsed.version === CACHE_VERSION && Array.isArray(parsed.files)) {
      return parsed
    }
  } catch {
    return {
      version: CACHE_VERSION,
      files: []
    }
  }

  return {
    version: CACHE_VERSION,
    files: []
  }
}

async function writeOwnershipFile(
  context: BuildContext,
  files: string[]
): Promise<void> {
  await writeFile(
    context.options.ownershipFile,
    `${JSON.stringify(
      {
        version: CACHE_VERSION,
        files: Array.from(new Set(files)).sort()
      },
      null,
      2
    )}\n`,
    'utf8'
  )
}

async function removeStaleOwnedFiles(
  context: BuildContext,
  currentOwnedFiles: string[]
): Promise<void> {
  const previous = await readOwnershipFile(context)
  const current = new Set(currentOwnedFiles)

  for (const relativeFilePath of previous.files) {
    if (current.has(relativeFilePath)) {
      continue
    }

    const absolutePath = path.join(context.options.outputDir, relativeFilePath)

    try {
      await rm(absolutePath, { force: true })
    } catch (error) {
      context.emitMessage({
        level: 'warn',
        file: absolutePath,
        message: `Unable to delete stale generated file "${relativeFilePath}": ${error instanceof Error ? error.message : String(error)}`
      })
    }
  }
}

function ownedFilesForPhoto(ownedFiles: Set<string>, files: string[]): void {
  for (const file of files) {
    ownedFiles.add(file)
  }
}
