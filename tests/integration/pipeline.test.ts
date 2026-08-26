// @vitest-environment node

import { cp, mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { resolveOptions } from '../../src/node/options'
import { buildAlbumManifests } from '../../src/node/store'
import { extractMetadataFromBuffer } from '../../src/node/metadata-reader'
import { readSourceFile } from '../../src/node/metadata-reader'

const fixture = path.resolve('tests/fixtures/metadata-photo.jpg')

describe('album pipeline', () => {
  it('discovers albums, reads actual EXIF metadata, writes derivatives, and omits GPS by default', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'metadata-photo-album-'))
    const photoDir = path.join(root, 'photos', 'victoria-wildlife')
    await mkdir(photoDir, { recursive: true })
    await cp(fixture, path.join(photoDir, 'bald-eagle.jpg'))
    await writeFile(
      path.join(photoDir, 'bald-eagle.yml'),
      'title: Sidecar Eagle\nlocation:\n  name: Esquimalt Lagoon\nspecies: Haliaeetus leucocephalus\n'
    )
    await writeFile(
      path.join(photoDir, 'album.yml'),
      'title: Wildlife in Victoria\nsort: date-desc\n'
    )
    const options = resolveOptions(
      {
        sourceDir: 'photos',
        outputDir: 'public/generated',
        publicPath: '/generated/'
      },
      root
    )
    const messages: string[] = []
    const result = await buildAlbumManifests({
      options,
      emitMessage: (message) => messages.push(message.message)
    })
    const album = result.albums['victoria-wildlife']
    expect(album.title).toBe('Wildlife in Victoria')
    expect(album.photos).toHaveLength(1)
    expect(album.photos[0]).toMatchObject({
      title: 'Sidecar Eagle',
      cameraMake: 'Fixture Camera Co.',
      cameraModel: 'Test Camera 1',
      location: { name: 'Esquimalt Lagoon' }
    })
    expect(album.photos[0].location).not.toHaveProperty('latitude')
    expect(result.ownedFiles.length).toBeGreaterThan(0)
    expect(messages).toEqual([])
  })
  it('extracts EXIF metadata from the checked-in fixture', async () => {
    const metadata = await extractMetadataFromBuffer(
      await readSourceFile(fixture)
    )
    expect(metadata.exif?.Make).toBe('Fixture Camera Co.')
  })
  it('reports invalid sidecars without failing a non-strict build', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'metadata-photo-album-'))
    const photoDir = path.join(root, 'photos', 'album')
    await mkdir(photoDir, { recursive: true })
    await cp(fixture, path.join(photoDir, 'bad.jpg'))
    await writeFile(path.join(photoDir, 'bad.yml'), 'title: [')
    const options = resolveOptions(
      { sourceDir: 'photos', outputDir: 'public/generated' },
      root
    )
    const messages: string[] = []
    await buildAlbumManifests({
      options,
      emitMessage: (message) => messages.push(message.message)
    })
    expect(messages.some((message) => message.includes('Unable to read'))).toBe(
      true
    )
  })
})
