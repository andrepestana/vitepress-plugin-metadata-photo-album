import { readFile } from 'node:fs/promises'

import exifr from 'exifr'
import sharp from 'sharp'

import type { MetadataExtractionResult } from './internal-types'

const EXIF_OPTIONS = {
  tiff: true,
  exif: true,
  gps: true,
  xmp: false,
  iptc: false,
  mergeOutput: true,
  sanitize: true
} as const

const IPTC_OPTIONS = {
  tiff: false,
  exif: false,
  gps: false,
  xmp: false,
  iptc: true,
  mergeOutput: true,
  sanitize: true
} as const

const XMP_OPTIONS = {
  tiff: false,
  exif: false,
  gps: false,
  xmp: true,
  iptc: false,
  mergeOutput: true,
  sanitize: true
} as const

function orientationSwapsDimensions(orientation: number | undefined): boolean {
  return orientation !== undefined && [5, 6, 7, 8].includes(orientation)
}

export async function readSourceFile(filePath: string): Promise<Buffer> {
  return readFile(filePath)
}

export async function extractMetadataFromBuffer(
  buffer: Buffer
): Promise<MetadataExtractionResult> {
  const [exif, iptc, xmp, imageMetadata] = await Promise.all([
    exifr.parse(buffer, EXIF_OPTIONS),
    exifr.parse(buffer, IPTC_OPTIONS),
    exifr.parse(buffer, XMP_OPTIONS),
    sharp(buffer, { failOn: 'none' }).metadata()
  ])

  const orientation =
    typeof exif?.Orientation === 'number'
      ? exif.Orientation
      : imageMetadata.orientation

  const width = imageMetadata.width
  const height = imageMetadata.height

  return {
    exif: exif ?? undefined,
    iptc: iptc ?? undefined,
    xmp: xmp ?? undefined,
    orientation,
    width: orientationSwapsDimensions(orientation) ? height : width,
    height: orientationSwapsDimensions(orientation) ? width : height
  }
}
