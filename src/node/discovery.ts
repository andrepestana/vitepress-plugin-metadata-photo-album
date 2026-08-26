import { readdir } from 'node:fs/promises'
import path from 'node:path'

import { createAlbumTitleFromDirectory, toAlbumSlug } from './utils'
import { loadAlbumSidecar, loadPhotoSidecar } from './sidecar'
import type {
  AlbumDirectoryRecord,
  BuildContext,
  SourcePhotoRecord
} from './internal-types'

const ALBUM_SIDECAR_NAMES = ['album.yml', 'album.yaml']
const PHOTO_SIDECAR_EXTENSIONS = ['.yml', '.yaml']

export async function discoverAlbums(
  context: BuildContext
): Promise<AlbumDirectoryRecord[]> {
  const { options, emitMessage } = context

  try {
    await readdir(options.sourceDir)
  } catch {
    emitMessage({
      level: 'warn',
      file: options.sourceDir,
      message: `Source directory "${options.sourceDir}" is missing or unreadable.`
    })
    return []
  }

  const albumDirectories = options.nestedAlbums
    ? await discoverNestedAlbumDirectories(context)
    : await discoverImmediateAlbumDirectories(context)

  const slugMap = new Map<string, string>()

  for (const record of albumDirectories) {
    const existing = slugMap.get(record.slug)

    if (existing) {
      emitMessage({
        level: options.strict ? 'error' : 'warn',
        file: record.directory,
        message: `Duplicate album slug "${record.slug}" for "${record.directory}" and "${existing}".`
      })
    } else {
      slugMap.set(record.slug, record.directory)
    }
  }

  return albumDirectories
}

async function discoverImmediateAlbumDirectories(
  context: BuildContext
): Promise<AlbumDirectoryRecord[]> {
  const { options } = context
  const entries = await readdir(options.sourceDir, { withFileTypes: true })
  const directories = entries.filter((entry) => entry.isDirectory())

  const results: AlbumDirectoryRecord[] = []

  for (const entry of directories) {
    const relativeDir = entry.name
    const directory = path.join(options.sourceDir, entry.name)
    const albumRecord = await buildAlbumDirectoryRecord(
      context,
      directory,
      relativeDir
    )

    results.push(albumRecord)
  }

  return results
}

async function discoverNestedAlbumDirectories(
  context: BuildContext
): Promise<AlbumDirectoryRecord[]> {
  const { options } = context
  const results: AlbumDirectoryRecord[] = []

  async function walk(
    currentDirectory: string,
    relativeDirectory: string
  ): Promise<void> {
    const albumRecord = await buildAlbumDirectoryRecord(
      context,
      currentDirectory,
      relativeDirectory
    )

    if (albumRecord.photoRecords.length || albumRecord.albumSidecarPath) {
      results.push(albumRecord)
    }

    const entries = await readdir(currentDirectory, { withFileTypes: true })

    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue
      }

      const childDirectory = path.join(currentDirectory, entry.name)
      const childRelativeDirectory = relativeDirectory
        ? path.join(relativeDirectory, entry.name)
        : entry.name

      await walk(childDirectory, childRelativeDirectory)
    }
  }

  await walk(options.sourceDir, '')
  return results.filter((record) => record.relativeDir)
}

async function buildAlbumDirectoryRecord(
  context: BuildContext,
  directory: string,
  relativeDir: string
): Promise<AlbumDirectoryRecord> {
  const { options, emitMessage } = context
  const entries = await readdir(directory, { withFileTypes: true })

  let albumSidecarPath: string | undefined

  for (const sidecarName of ALBUM_SIDECAR_NAMES) {
    const matched = entries.find(
      (entry) => entry.isFile() && entry.name === sidecarName
    )

    if (matched) {
      albumSidecarPath = path.join(directory, matched.name)
      break
    }
  }

  let albumSidecar

  if (albumSidecarPath) {
    const result = await loadAlbumSidecar(albumSidecarPath)
    albumSidecar = result.data
    result.messages.forEach(emitMessage)
  }

  const photoRecords: SourcePhotoRecord[] = []

  for (const entry of entries) {
    if (!entry.isFile()) {
      continue
    }

    const extension = path.extname(entry.name).toLowerCase()

    if (!options.supportedExtensions.includes(extension)) {
      continue
    }

    const filePath = path.join(directory, entry.name)
    const sidecarPath = await findPhotoSidecar(directory, entry.name)
    let sidecar

    if (sidecarPath) {
      const result = await loadPhotoSidecar(sidecarPath)
      sidecar = result.data
      result.messages.forEach(emitMessage)
    }

    photoRecords.push({
      albumSlug: toAlbumSlug(relativeDir),
      albumDirectory: directory,
      albumRelativeDir: relativeDir,
      filePath,
      relativePath: entry.name,
      filename: entry.name,
      sidecarPath,
      sidecar,
      albumSidecar
    })
  }

  const fallbackTitle = createAlbumTitleFromDirectory(
    relativeDir || path.basename(directory)
  )

  return {
    slug: toAlbumSlug(relativeDir),
    relativeDir,
    directory,
    fallbackTitle,
    albumSidecarPath,
    albumSidecar,
    photoRecords
  }
}

async function findPhotoSidecar(
  directory: string,
  fileName: string
): Promise<string | undefined> {
  const baseName = fileName.slice(
    0,
    fileName.length - path.extname(fileName).length
  )

  for (const extension of PHOTO_SIDECAR_EXTENSIONS) {
    const candidate = path.join(directory, `${baseName}${extension}`)

    try {
      const entries = await readdir(directory)

      if (entries.includes(`${baseName}${extension}`)) {
        return candidate
      }
    } catch {
      return undefined
    }
  }

  return undefined
}
