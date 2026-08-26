import { createHash } from 'node:crypto'
import path from 'node:path'

import { deriveTitleFromFilename, toPosixPath } from '../shared/filename'

export function toSlugSegment(value: string): string {
  const normalized = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return normalized || 'album'
}

export function toAlbumSlug(relativeDir: string): string {
  return toPosixPath(relativeDir)
    .split('/')
    .filter(Boolean)
    .map(toSlugSegment)
    .join('/')
}

export function ensureLeadingSlash(value: string): string {
  return value.startsWith('/') ? value : `/${value}`
}

export function ensureTrailingSlash(value: string): string {
  return value.endsWith('/') ? value : `${value}/`
}

export function normalizePublicPath(value: string): string {
  return ensureTrailingSlash(ensureLeadingSlash(value))
}

export function createStablePhotoId(
  albumSlug: string,
  relativePath: string
): string {
  return createHash('sha256')
    .update(`${albumSlug}:${toPosixPath(relativePath)}`)
    .digest('hex')
    .slice(0, 12)
}

export function createProcessingSignature(input: unknown): string {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex')
}

export function joinPublicPath(
  basePath: string,
  ...segments: string[]
): string {
  const joined = [basePath.replace(/\/+$/, ''), ...segments]
    .map((segment) => segment.replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/')

  return ensureLeadingSlash(joined)
}

export function createGeneratedFileStem(
  albumSlug: string,
  relativePath: string,
  photoId: string
): string {
  const baseName = path.basename(relativePath, path.extname(relativePath))
  const safeBaseName = toSlugSegment(baseName)
  const albumHash = createHash('sha1')
    .update(albumSlug)
    .digest('hex')
    .slice(0, 8)
  return `${safeBaseName}-${albumHash}-${photoId}`
}

export function createOutputFileName(
  stem: string,
  variant: 'thumb' | 'display',
  width: number,
  format: string
): string {
  return `${stem}-${variant}-${width}.${format}`
}

export function createAlbumTitleFromDirectory(relativeDir: string): string {
  const fallback =
    relativeDir.split(/[\\/]/).filter(Boolean).at(-1) ?? relativeDir
  return deriveTitleFromFilename(fallback)
}
