import path from 'node:path'

import type { HmrContext, ResolvedConfig, ViteDevServer } from 'vite'

import { RESOLVED_VIRTUAL_MODULE_ID } from '../shared/constants'
import type { MetadataPhotoAlbumOptions } from '../shared/types'

import { resolveOptions } from './options'
import { buildAlbumManifests } from './store'
import type { MetadataPhotoAlbumRuntime } from './runtime.types'

export { type MetadataPhotoAlbumRuntime } from './runtime.types'

export async function createMetadataPhotoAlbumRuntime(
  userOptions: MetadataPhotoAlbumOptions,
  initialConfig?: ResolvedConfig,
  initialServer?: ViteDevServer
): Promise<MetadataPhotoAlbumRuntime> {
  let config = initialConfig
  let server = initialServer
  let resolvedOptions = resolveOptions(
    userOptions,
    initialConfig?.root ?? process.cwd()
  )
  let cachedVirtualModule = 'const albums = {}\nexport default albums\n'
  let buildPromise: Promise<void> | undefined

  const emitMessage = ({
    level,
    file,
    message
  }: {
    level: 'warn' | 'error'
    file?: string
    message: string
  }) => {
    const formatted = file ? `${message} (${file})` : message

    if (level === 'error') {
      if (resolvedOptions.strict) {
        throw new Error(formatted)
      }

      config?.logger.error(formatted)
      return
    }

    config?.logger.warn(formatted)
  }

  const rebuild = async () => {
    buildPromise ??= (async () => {
      const result = await buildAlbumManifests({
        options: resolvedOptions,
        config,
        server,
        emitMessage
      })

      cachedVirtualModule = [
        `const albums = ${JSON.stringify(result.albums, null, 2)}`,
        'export default albums'
      ].join('\n')
    })().finally(() => {
      buildPromise = undefined
    })

    await buildPromise
  }

  return {
    async onConfigResolved(resolvedConfig) {
      config = resolvedConfig
      resolvedOptions = resolveOptions(userOptions, resolvedConfig.root)
      await rebuild()
    },
    async onConfigureServer(devServer) {
      server = devServer
      await rebuild()
    },
    async ensureReady() {
      await rebuild()
    },
    async loadVirtualModule() {
      await rebuild()
      return cachedVirtualModule
    },
    async handleHotUpdate(context: HmrContext) {
      if (!isRelevantSourceFile(resolvedOptions.sourceDir, context.file)) {
        return []
      }

      await rebuild()
      const module = context.server.moduleGraph.getModuleById(
        RESOLVED_VIRTUAL_MODULE_ID
      )

      if (module) {
        context.server.moduleGraph.invalidateModule(module)
        return [module]
      }

      return []
    }
  }
}

function isRelevantSourceFile(sourceDir: string, filePath: string): boolean {
  const relativePath = path.relative(sourceDir, filePath)

  if (!relativePath || relativePath.startsWith('..')) {
    return false
  }

  return true
}
