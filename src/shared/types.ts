export type GpsMode = 'exclude' | 'exact' | 'rounded'

export type PhotoAlbumSort = 'date-asc' | 'date-desc' | 'name-asc' | 'name-desc'

export type OutputImageFormat = 'webp' | 'avif'

export interface PhotoLocation {
  name?: string
  latitude?: number
  longitude?: number
  altitude?: number
}

export interface ResponsiveImageSource {
  format: OutputImageFormat
  src: string
  srcset?: string
  sizes?: string
  type: `image/${OutputImageFormat}`
}

export interface PhotoMetadata {
  album: string
  id: string
  filename: string
  relativePath: string

  src: string
  thumbnail: string
  srcset?: string
  thumbnailSrcset?: string
  sources?: readonly ResponsiveImageSource[]
  thumbnailSources?: readonly ResponsiveImageSource[]

  width?: number
  height?: number
  aspectRatio?: number

  title: string
  description?: string
  alt: string

  dateTaken?: string
  cameraMake?: string
  cameraModel?: string
  camera?: string
  lens?: string

  focalLength?: number
  focalLength35mm?: number
  aperture?: number
  exposureTime?: number
  exposureLabel?: string
  iso?: number
  exposureCompensation?: number

  keywords?: readonly string[]
  copyright?: string
  artist?: string

  location?: PhotoLocation
  extra?: Record<string, unknown>
}

export interface PhotoAlbumManifest {
  slug: string
  title: string
  description?: string
  cover?: string
  sort?: PhotoAlbumSort
  photos: readonly PhotoMetadata[]
}

export interface AlbumSidecarData {
  title?: string
  description?: string
  cover?: string
  sort?: PhotoAlbumSort
  keywords?: readonly string[]
  location?: PhotoLocation
  artist?: string
  copyright?: string
  extra?: Record<string, unknown>
}

export interface PhotoSidecarData {
  title?: string
  description?: string
  alt?: string
  keywords?: readonly string[]
  artist?: string
  copyright?: string
  location?: PhotoLocation
  featured?: boolean
  extra?: Record<string, unknown>
}

export interface MetadataPhotoAlbumOptions {
  sourceDir?: string
  outputDir?: string
  publicPath?: string
  nestedAlbums?: boolean
  strict?: boolean
  includeGps?: boolean
  gps?: GpsMode
  gpsPrecision?: number
  stripGeneratedMetadata?: boolean
  thumbnailWidths?: number[]
  displayWidths?: number[]
  formats?: OutputImageFormat[]
  quality?: Partial<Record<OutputImageFormat, number>>
  supportedExtensions?: string[]
}

export interface MetadataPhotoAlbumProps {
  album: string
  sort?: PhotoAlbumSort
  showCaptions?: boolean
  showMetadata?: boolean
  showKeywords?: boolean
  enableLightbox?: boolean
  enableKeywordFilter?: boolean
  enableSortControls?: boolean
}

export interface MetadataPhotoAlbumEvents {
  open: [photo: PhotoMetadata]
  close: [photo: PhotoMetadata | null]
  change: [photo: PhotoMetadata]
}
