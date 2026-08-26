import { describe, expect, it } from 'vitest'

import { deriveTitleFromFilename } from '../../src/shared/filename'
import {
  normalizeDateToIso,
  normalizePhotoMetadata,
  roundCoordinate
} from '../../src/shared/normalization'
import { createStablePhotoId } from '../../src/node/utils'

describe('metadata normalization', () => {
  it('uses sidecars before album, XMP, IPTC, EXIF, and filename values', () => {
    const photo = normalizePhotoMetadata({
      album: 'wildlife',
      id: 'photo',
      filename: 'bald-eagle.jpg',
      relativePath: 'bald-eagle.jpg',
      src: '/full.webp',
      thumbnail: '/thumb.webp',
      sidecar: {
        title: 'Sidecar title',
        alt: 'Accessible eagle',
        location: { name: 'Lagoon' },
        extra: { species: 'Haliaeetus leucocephalus' }
      },
      albumDefaults: { artist: 'Album artist' },
      xmp: { title: 'XMP title' },
      iptc: { title: 'IPTC title' },
      exif: {
        ImageDescription: 'EXIF title',
        GPSLatitude: 48.4284,
        GPSLongitude: -123.3656
      },
      gpsMode: 'exclude',
      gpsPrecision: 2
    })
    expect(photo.title).toBe('Sidecar title')
    expect(photo.alt).toBe('Accessible eagle')
    expect(photo.artist).toBe('Album artist')
    expect(photo.location).toEqual({ name: 'Lagoon' })
    expect(photo.extra).toMatchObject({ species: 'Haliaeetus leucocephalus' })
  })
  it('provides filename fallbacks and ISO dates', () => {
    expect(deriveTitleFromFilename('great_blue-heron-02.jpg')).toBe(
      'Great Blue Heron 02'
    )
    expect(normalizeDateToIso('2025:04:21 14:30:00')).toBe(
      '2025-04-21T14:30:00.000Z'
    )
  })
  it('excludes and rounds GPS data', () => {
    const base = {
      album: 'a',
      id: 'id',
      filename: 'a.jpg',
      relativePath: 'a.jpg',
      src: 'a',
      thumbnail: 'a',
      exif: { GPSLatitude: 48.42843, GPSLongitude: -123.36567 },
      gpsPrecision: 2
    }
    expect(
      normalizePhotoMetadata({ ...base, gpsMode: 'exclude' }).location
    ).toBeUndefined()
    expect(
      normalizePhotoMetadata({ ...base, gpsMode: 'rounded' }).location
    ).toEqual({ latitude: 48.43, longitude: -123.37 })
    expect(roundCoordinate(48.42843, 3)).toBe(48.428)
  })
  it('creates stable collision-resistant IDs without absolute paths', () => {
    expect(createStablePhotoId('wildlife', 'bird/eagle.jpg')).toBe(
      createStablePhotoId('wildlife', 'bird/eagle.jpg')
    )
    expect(createStablePhotoId('wildlife', 'bird/eagle.jpg')).not.toBe(
      createStablePhotoId('wildlife', 'other/eagle.jpg')
    )
  })
})
