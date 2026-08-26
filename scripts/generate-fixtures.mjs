import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

async function createPhoto(file, color, metadata = true) {
  await mkdir(path.dirname(file), { recursive: true })
  let image = sharp({
    create: { width: 48, height: 32, channels: 3, background: color }
  }).jpeg({ quality: 85 })
  if (metadata) {
    image = image.withExif({
      IFD0: { Make: 'Fixture Camera Co.', Model: 'Test Camera 1' },
      EXIF: {
        DateTimeOriginal: '2025:04:21 14:30:00',
        FNumber: '28/10',
        ExposureTime: '1/250',
        ISOSpeedRatings: '400',
        FocalLength: '85/1'
      },
      GPS: {
        GPSLatitude: '48.4284',
        GPSLongitude: '-123.3656',
        GPSAltitude: '12/1'
      }
    })
  }
  await image.toFile(file)
}

await createPhoto(
  path.join(root, 'tests/fixtures/metadata-photo.jpg'),
  '#427a74'
)
await createPhoto(
  path.join(root, 'examples/basic/photos/victoria-wildlife/bald-eagle.jpg'),
  '#537267'
)
await createPhoto(
  path.join(
    root,
    'examples/basic/photos/victoria-wildlife/great-blue-heron.jpg'
  ),
  '#426e8d',
  false
)
await createPhoto(
  path.join(root, 'examples/basic/photos/california-2026/landscape-01.jpg'),
  '#bd875b',
  false
)
