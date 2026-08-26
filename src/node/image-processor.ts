import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import sharp from 'sharp'

import type { OutputImageFormat } from '../shared/types'

import type {
  DerivativeAsset,
  ResolvedMetadataPhotoAlbumOptions
} from './internal-types'
import {
  createGeneratedFileStem,
  createOutputFileName,
  joinPublicPath
} from './utils'

interface GenerateDerivativeAssetsInput {
  buffer: Buffer
  options: ResolvedMetadataPhotoAlbumOptions
  albumSlug: string
  relativePath: string
  photoId: string
}

interface GeneratedVariantFile {
  format: OutputImageFormat
  width: number
  relativeFilePath: string
  publicUrl: string
}

export interface GeneratedPhotoAssets {
  display: DerivativeAsset
  thumbnail: DerivativeAsset
  generatedFiles: string[]
}

export async function generateDerivativeAssets(
  input: GenerateDerivativeAssetsInput
): Promise<GeneratedPhotoAssets> {
  const stem = createGeneratedFileStem(
    input.albumSlug,
    input.relativePath,
    input.photoId
  )
  const generatedFiles: string[] = []

  const thumbnailFiles = await generateVariantFiles({
    ...input,
    stem,
    variant: 'thumb',
    widths: input.options.thumbnailWidths
  })
  const displayFiles = await generateVariantFiles({
    ...input,
    stem,
    variant: 'display',
    widths: input.options.displayWidths
  })

  for (const generated of [...thumbnailFiles, ...displayFiles]) {
    generatedFiles.push(generated.relativeFilePath)
  }

  return {
    display: createDerivativeAsset(displayFiles),
    thumbnail: createDerivativeAsset(thumbnailFiles),
    generatedFiles
  }
}

async function generateVariantFiles(input: {
  buffer: Buffer
  options: ResolvedMetadataPhotoAlbumOptions
  albumSlug: string
  relativePath: string
  photoId: string
  stem: string
  variant: 'thumb' | 'display'
  widths: number[]
}): Promise<GeneratedVariantFile[]> {
  const generated: GeneratedVariantFile[] = []
  const relativeAlbumDirectory = input.albumSlug || 'albums'
  const outputDirectory = path.join(
    input.options.outputDir,
    relativeAlbumDirectory
  )

  await mkdir(outputDirectory, { recursive: true })

  for (const format of input.options.formats) {
    for (const width of input.widths) {
      const fileName = createOutputFileName(
        input.stem,
        input.variant,
        width,
        format
      )
      const relativeFilePath = path.posix.join(relativeAlbumDirectory, fileName)
      const absoluteFilePath = path.join(
        input.options.outputDir,
        relativeFilePath
      )
      const pipeline = sharp(input.buffer, { failOn: 'none' }).rotate().resize({
        width,
        withoutEnlargement: true,
        fit: 'inside'
      })

      if (!input.options.stripGeneratedMetadata) {
        pipeline.keepMetadata()
      }

      configureOutputFormat(pipeline, format, input.options.quality[format])
      await pipeline.toFile(absoluteFilePath)

      generated.push({
        format,
        width,
        relativeFilePath,
        publicUrl: joinPublicPath(input.options.publicPath, relativeFilePath)
      })
    }
  }

  return generated
}

function configureOutputFormat(
  pipeline: sharp.Sharp,
  format: OutputImageFormat,
  quality: number
): void {
  if (format === 'avif') {
    pipeline.avif({ quality })
    return
  }

  pipeline.webp({ quality })
}

function createDerivativeAsset(files: GeneratedVariantFile[]): DerivativeAsset {
  const byFormat = new Map<OutputImageFormat, GeneratedVariantFile[]>()

  for (const file of files) {
    const current = byFormat.get(file.format) ?? []
    current.push(file)
    byFormat.set(file.format, current)
  }

  const preferredFormat = files[0]?.format ?? 'webp'
  const preferredFiles = (byFormat.get(preferredFormat) ?? []).sort(
    (left, right) => left.width - right.width
  )

  return {
    src: preferredFiles[0]?.publicUrl ?? '',
    srcset: preferredFiles
      .map((file) => `${file.publicUrl} ${file.width}w`)
      .join(', '),
    sources: Array.from(byFormat.entries()).map(([format, formatFiles]) => {
      const orderedFiles = formatFiles.sort(
        (left, right) => left.width - right.width
      )

      return {
        format,
        src: orderedFiles[0]?.publicUrl ?? '',
        srcset: orderedFiles
          .map((file) => `${file.publicUrl} ${file.width}w`)
          .join(', '),
        type: `image/${format}` as const
      }
    })
  }
}
