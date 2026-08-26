import { deriveTitleFromFilename, stripExtension } from './filename'
import type {
  AlbumSidecarData,
  GpsMode,
  PhotoLocation,
  PhotoMetadata,
  PhotoSidecarData,
  ResponsiveImageSource
} from './types'

export interface ExtractedMetadataSource {
  [key: string]: unknown
}

export interface NormalizedPhotoMetadataInput {
  album: string
  id: string
  filename: string
  relativePath: string
  src: string
  thumbnail: string
  srcset?: string
  thumbnailSrcset?: string
  sources?: ResponsiveImageSource[]
  thumbnailSources?: ResponsiveImageSource[]
  width?: number
  height?: number
  sidecar?: PhotoSidecarData
  albumDefaults?: AlbumSidecarData
  xmp?: ExtractedMetadataSource
  iptc?: ExtractedMetadataSource
  exif?: ExtractedMetadataSource
  gpsMode: GpsMode
  gpsPrecision: number
}

export function pickDefined<T>(...values: Array<T | undefined>): T | undefined {
  return values.find((value) => value !== undefined)
}

export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

export function normalizeText(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }

  const normalized = normalizeWhitespace(value)
  return normalized || undefined
}

export function normalizeNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (typeof value === 'string' && value.trim()) {
    const normalized = Number.parseFloat(value)

    if (Number.isFinite(normalized)) {
      return normalized
    }
  }

  return undefined
}

export function normalizeStringArray(value: unknown): string[] | undefined {
  if (Array.isArray(value)) {
    const normalized = value
      .map((entry) => normalizeText(entry))
      .filter((entry): entry is string => Boolean(entry))

    return normalized.length ? Array.from(new Set(normalized)) : undefined
  }

  const text = normalizeText(value)

  if (!text) {
    return undefined
  }

  const normalized = text
    .split(',')
    .map((entry) => normalizeWhitespace(entry))
    .filter(Boolean)

  return normalized.length ? Array.from(new Set(normalized)) : undefined
}

export function normalizeDateToIso(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString()
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Date(value).toISOString()
  }

  if (typeof value !== 'string') {
    return undefined
  }

  const trimmed = value.trim()

  if (!trimmed) {
    return undefined
  }

  const exifMatch =
    /^(?<year>\d{4})[:-](?<month>\d{2})[:-](?<day>\d{2})(?:[ T](?<hour>\d{2}):(?<minute>\d{2})(?::(?<second>\d{2}))?)?$/.exec(
      trimmed
    )

  if (exifMatch?.groups) {
    const { year, month, day, hour, minute, second } = exifMatch.groups

    if (!hour || !minute) {
      return `${year}-${month}-${day}`
    }

    return new Date(
      Date.UTC(
        Number(year),
        Number(month) - 1,
        Number(day),
        Number(hour),
        Number(minute),
        Number(second ?? '00')
      )
    ).toISOString()
  }

  const parsed = new Date(trimmed)

  if (Number.isNaN(parsed.getTime())) {
    return undefined
  }

  return parsed.toISOString()
}

export function formatExposureTime(
  value: number | undefined
): string | undefined {
  if (value === undefined || value <= 0) {
    return undefined
  }

  if (value >= 1) {
    const seconds = Number.isInteger(value)
      ? value.toString()
      : value.toFixed(1)
    return `${seconds} s`
  }

  const denominator = Math.round(1 / value)

  if (Math.abs(1 / denominator - value) < 0.001) {
    return `1/${denominator} s`
  }

  return `${value.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} s`
}

export function joinCameraMakeAndModel(
  make: string | undefined,
  model: string | undefined
): string | undefined {
  if (!make && !model) {
    return undefined
  }

  if (!make) {
    return model
  }

  if (!model) {
    return make
  }

  const loweredMake = make.toLowerCase()
  const loweredModel = model.toLowerCase()

  if (loweredModel.startsWith(loweredMake)) {
    return model
  }

  return `${make} ${model}`
}

export function roundCoordinate(value: number, precision: number): number {
  const factor = 10 ** precision
  return Math.round(value * factor) / factor
}

export function resolveGpsMode(
  includeGps: boolean | undefined,
  gpsMode: GpsMode | undefined
): GpsMode {
  if (gpsMode) {
    return gpsMode
  }

  return includeGps ? 'exact' : 'exclude'
}

function getField(
  source: ExtractedMetadataSource | undefined,
  keys: readonly string[]
): unknown {
  if (!source) {
    return undefined
  }

  return keys.find((key) => source[key] !== undefined)
    ? source[keys.find((key) => source[key] !== undefined) as string]
    : undefined
}

function getText(
  source: ExtractedMetadataSource | undefined,
  keys: readonly string[]
): string | undefined {
  return normalizeText(getField(source, keys))
}

function getNumber(
  source: ExtractedMetadataSource | undefined,
  keys: readonly string[]
): number | undefined {
  return normalizeNumber(getField(source, keys))
}

function getKeywords(
  source: ExtractedMetadataSource | undefined,
  keys: readonly string[]
): string[] | undefined {
  return normalizeStringArray(getField(source, keys))
}

function buildLocationName(
  source: ExtractedMetadataSource | undefined,
  keys: readonly string[]
): string | undefined {
  const raw = getField(source, keys)

  if (Array.isArray(raw)) {
    const normalized = raw
      .map((entry) => normalizeText(entry))
      .filter((entry): entry is string => Boolean(entry))

    return normalized.length ? normalized.join(', ') : undefined
  }

  return normalizeText(raw)
}

function normalizeLocation(
  sidecar: PhotoSidecarData | undefined,
  albumDefaults: AlbumSidecarData | undefined,
  xmp: ExtractedMetadataSource | undefined,
  iptc: ExtractedMetadataSource | undefined,
  exif: ExtractedMetadataSource | undefined,
  gpsMode: GpsMode,
  gpsPrecision: number
): PhotoLocation | undefined {
  const name = pickDefined(
    sidecar?.location?.name,
    albumDefaults?.location?.name,
    buildLocationName(xmp, [
      'Location',
      'Sublocation',
      'SubLocation',
      'City',
      'Country'
    ]),
    buildLocationName(iptc, [
      'Sub-location',
      'SubLocation',
      'Location',
      'City',
      'ProvinceState',
      'CountryPrimaryLocationName'
    ]),
    buildLocationName(exif, ['ImageDescription'])
  )

  const latitude = pickDefined(
    sidecar?.location?.latitude,
    albumDefaults?.location?.latitude,
    getNumber(xmp, ['GPSLatitude', 'Latitude']),
    getNumber(iptc, ['GPSLatitude', 'Latitude']),
    getNumber(exif, ['latitude', 'GPSLatitude', 'Latitude'])
  )

  const longitude = pickDefined(
    sidecar?.location?.longitude,
    albumDefaults?.location?.longitude,
    getNumber(xmp, ['GPSLongitude', 'Longitude']),
    getNumber(iptc, ['GPSLongitude', 'Longitude']),
    getNumber(exif, ['longitude', 'GPSLongitude', 'Longitude'])
  )

  const altitude = pickDefined(
    sidecar?.location?.altitude,
    albumDefaults?.location?.altitude,
    getNumber(xmp, ['GPSAltitude', 'Altitude']),
    getNumber(iptc, ['GPSAltitude', 'Altitude']),
    getNumber(exif, ['altitude', 'GPSAltitude', 'Altitude'])
  )

  const location: PhotoLocation = {}

  if (name) {
    location.name = name
  }

  if (gpsMode !== 'exclude') {
    if (latitude !== undefined) {
      location.latitude =
        gpsMode === 'rounded'
          ? roundCoordinate(latitude, gpsPrecision)
          : latitude
    }

    if (longitude !== undefined) {
      location.longitude =
        gpsMode === 'rounded'
          ? roundCoordinate(longitude, gpsPrecision)
          : longitude
    }

    if (altitude !== undefined) {
      location.altitude = altitude
    }
  }

  return Object.keys(location).length ? location : undefined
}

export function normalizePhotoMetadata(
  input: NormalizedPhotoMetadataInput
): PhotoMetadata {
  const filenameFallback = deriveTitleFromFilename(input.filename)
  const xmpTitle = getText(input.xmp, ['Title', 'title', 'Headline'])
  const iptcTitle = getText(input.iptc, ['ObjectName', 'Title', 'Headline'])
  const exifTitle = getText(input.exif, [
    'XPTitle',
    'ImageDescription',
    'Title'
  ])
  const title =
    normalizeText(input.sidecar?.title) ??
    xmpTitle ??
    iptcTitle ??
    exifTitle ??
    filenameFallback

  const description =
    normalizeText(input.sidecar?.description) ??
    getText(input.xmp, ['Description', 'description', 'Caption']) ??
    getText(input.iptc, ['Caption', 'Caption-Abstract', 'Headline']) ??
    getText(input.exif, ['XPComment', 'UserComment', 'ImageDescription'])

  const alt =
    normalizeText(input.sidecar?.alt) ?? title ?? stripExtension(input.filename)

  const cameraMake = getText(input.exif, ['Make'])
  const cameraModel =
    getText(input.xmp, ['Model']) ?? getText(input.exif, ['Model'])
  const lens =
    getText(input.xmp, ['LensModel', 'Lens']) ??
    getText(input.exif, ['LensModel', 'LensInfo', 'Lens'])
  const focalLength =
    getNumber(input.xmp, ['FocalLength']) ??
    getNumber(input.exif, ['FocalLength'])
  const focalLength35mm =
    getNumber(input.xmp, ['FocalLengthIn35mmFormat']) ??
    getNumber(input.exif, ['FocalLengthIn35mmFormat'])
  const aperture =
    getNumber(input.xmp, ['FNumber']) ??
    getNumber(input.exif, ['FNumber', 'ApertureValue'])
  const exposureTime =
    getNumber(input.xmp, ['ExposureTime']) ??
    getNumber(input.exif, ['ExposureTime'])
  const iso = getNumber(input.xmp, ['ISO']) ?? getNumber(input.exif, ['ISO'])
  const exposureCompensation =
    getNumber(input.xmp, ['ExposureBiasValue']) ??
    getNumber(input.exif, ['ExposureBiasValue'])

  const keywords =
    normalizeStringArray(input.sidecar?.keywords) ??
    normalizeStringArray(input.albumDefaults?.keywords) ??
    getKeywords(input.xmp, ['Subject', 'subject', 'Keywords']) ??
    getKeywords(input.iptc, ['Keywords', 'SubjectReference']) ??
    getKeywords(input.exif, ['XPKeywords'])

  const artist =
    normalizeText(input.sidecar?.artist) ??
    normalizeText(input.albumDefaults?.artist) ??
    getText(input.xmp, ['Creator', 'Artist']) ??
    getText(input.iptc, ['Byline', 'Creator']) ??
    getText(input.exif, ['Artist'])

  const copyright =
    normalizeText(input.sidecar?.copyright) ??
    normalizeText(input.albumDefaults?.copyright) ??
    getText(input.xmp, ['Rights', 'Copyright']) ??
    getText(input.iptc, ['CopyrightNotice']) ??
    getText(input.exif, ['Copyright'])

  const width = input.width
  const height = input.height
  const aspectRatio =
    width && height && height !== 0
      ? Number((width / height).toFixed(6))
      : undefined

  const extra: Record<string, unknown> = {
    ...(input.albumDefaults?.extra ?? {}),
    ...(input.sidecar?.extra ?? {})
  }

  if (input.sidecar?.featured !== undefined) {
    extra.featured = input.sidecar.featured
  }

  const location = normalizeLocation(
    input.sidecar,
    input.albumDefaults,
    input.xmp,
    input.iptc,
    input.exif,
    input.gpsMode,
    input.gpsPrecision
  )

  return {
    album: input.album,
    id: input.id,
    filename: input.filename,
    relativePath: input.relativePath,
    src: input.src,
    thumbnail: input.thumbnail,
    srcset: input.srcset,
    thumbnailSrcset: input.thumbnailSrcset,
    sources: input.sources,
    thumbnailSources: input.thumbnailSources,
    width,
    height,
    aspectRatio,
    title,
    description,
    alt,
    dateTaken:
      normalizeDateToIso(
        getField(input.xmp, ['CreateDate', 'DateCreated', 'DateTimeOriginal'])
      ) ??
      normalizeDateToIso(
        getField(input.iptc, ['DateCreated', 'DateTimeCreated'])
      ) ??
      normalizeDateToIso(
        getField(input.exif, ['DateTimeOriginal', 'CreateDate', 'ModifyDate'])
      ),
    cameraMake,
    cameraModel,
    camera: joinCameraMakeAndModel(cameraMake, cameraModel),
    lens,
    focalLength,
    focalLength35mm,
    aperture,
    exposureTime,
    exposureLabel: formatExposureTime(exposureTime),
    iso,
    exposureCompensation,
    keywords,
    copyright,
    artist,
    location,
    extra: Object.keys(extra).length ? extra : undefined
  }
}
