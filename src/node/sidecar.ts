import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { parse } from 'yaml'

import type {
  AlbumSidecarData,
  PhotoAlbumSort,
  PhotoLocation,
  PhotoSidecarData
} from '../shared/types'

import type { RuntimeMessage } from './internal-types'

const VALID_SORTS: PhotoAlbumSort[] = [
  'date-asc',
  'date-desc',
  'name-asc',
  'name-desc'
]

function normalizeLocation(value: unknown): PhotoLocation | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined
  }

  const location = value as Record<string, unknown>
  const normalized: PhotoLocation = {}

  if (typeof location.name === 'string' && location.name.trim()) {
    normalized.name = location.name.trim()
  }

  for (const key of ['latitude', 'longitude', 'altitude'] as const) {
    const candidate = location[key]

    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      normalized[key] = candidate
    }
  }

  return Object.keys(normalized).length ? normalized : undefined
}

function normalizeKeywords(value: unknown): string[] | undefined {
  if (Array.isArray(value)) {
    const normalized = value
      .filter((entry): entry is string => typeof entry === 'string')
      .map((entry) => entry.trim())
      .filter(Boolean)

    return normalized.length ? Array.from(new Set(normalized)) : undefined
  }

  return undefined
}

function createInvalidFieldMessage(
  filePath: string,
  fieldName: string,
  expected: string
): RuntimeMessage {
  return {
    level: 'warn',
    file: filePath,
    message: `Ignoring invalid "${fieldName}" in ${path.basename(filePath)}. Expected ${expected}.`
  }
}

function normalizeBaseFields(
  raw: Record<string, unknown>,
  filePath: string,
  messages: RuntimeMessage[]
): Record<string, unknown> {
  const normalized: Record<string, unknown> = {}
  const extra: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(raw)) {
    switch (key) {
      case 'title':
      case 'description':
      case 'cover':
      case 'alt':
      case 'artist':
      case 'copyright':
        if (typeof value === 'string' && value.trim()) {
          normalized[key] = value.trim()
        } else if (value !== undefined) {
          messages.push(
            createInvalidFieldMessage(filePath, key, 'a non-empty string')
          )
        }
        break
      case 'sort':
        if (
          typeof value === 'string' &&
          VALID_SORTS.includes(value as PhotoAlbumSort)
        ) {
          normalized[key] = value
        } else if (value !== undefined) {
          messages.push(
            createInvalidFieldMessage(
              filePath,
              key,
              `"${VALID_SORTS.join('", "')}" one of these values`
            )
          )
        }
        break
      case 'keywords': {
        const keywords = normalizeKeywords(value)

        if (keywords) {
          normalized[key] = keywords
        } else if (value !== undefined) {
          messages.push(
            createInvalidFieldMessage(filePath, key, 'an array of strings')
          )
        }
        break
      }
      case 'location': {
        const location = normalizeLocation(value)

        if (location) {
          normalized[key] = location
        } else if (value !== undefined) {
          messages.push(
            createInvalidFieldMessage(
              filePath,
              key,
              'an object with optional name/latitude/longitude/altitude'
            )
          )
        }
        break
      }
      case 'featured':
        if (typeof value === 'boolean') {
          normalized[key] = value
        } else if (value !== undefined) {
          messages.push(createInvalidFieldMessage(filePath, key, 'a boolean'))
        }
        break
      case 'extra':
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          Object.assign(extra, value)
        } else if (value !== undefined) {
          messages.push(createInvalidFieldMessage(filePath, key, 'an object'))
        }
        break
      default:
        extra[key] = value
    }
  }

  if (Object.keys(extra).length) {
    normalized.extra = extra
  }

  return normalized
}

export async function loadAlbumSidecar(
  filePath: string
): Promise<{ data?: AlbumSidecarData; messages: RuntimeMessage[] }> {
  return loadSidecar<AlbumSidecarData>(filePath)
}

export async function loadPhotoSidecar(
  filePath: string
): Promise<{ data?: PhotoSidecarData; messages: RuntimeMessage[] }> {
  return loadSidecar<PhotoSidecarData>(filePath)
}

async function loadSidecar<T extends object>(
  filePath: string
): Promise<{ data?: T; messages: RuntimeMessage[] }> {
  const messages: RuntimeMessage[] = []

  try {
    const rawText = await readFile(filePath, 'utf8')
    const parsed = parse(rawText)

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      messages.push({
        level: 'warn',
        file: filePath,
        message: `Ignoring ${path.basename(filePath)} because the YAML root must be an object.`
      })
      return { messages }
    }

    return {
      data: normalizeBaseFields(
        parsed as Record<string, unknown>,
        filePath,
        messages
      ) as T,
      messages
    }
  } catch (error) {
    messages.push({
      level: 'warn',
      file: filePath,
      message: `Unable to read ${path.basename(filePath)}: ${error instanceof Error ? error.message : String(error)}`
    })
    return { messages }
  }
}
