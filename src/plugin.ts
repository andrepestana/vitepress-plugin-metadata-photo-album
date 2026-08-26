import type { Plugin, ResolvedConfig, ViteDevServer } from 'vite'
import type { MetadataPhotoAlbumRuntime } from './node/runtime.types'

import {
  RESOLVED_VIRTUAL_MODULE_ID,
  VIRTUAL_MODULE_ID
} from './shared/constants'
import type { MetadataPhotoAlbumOptions } from './shared/types'

const runtimeModuleId = 'vitepress-plugin-metadata-photo-album/node'

type RuntimeModule = {
  createMetadataPhotoAlbumRuntime(
    options: MetadataPhotoAlbumOptions,
    config?: ResolvedConfig,
    server?: ViteDevServer
  ): Promise<MetadataPhotoAlbumRuntime>
}

export function metadataPhotoAlbum(
  options: MetadataPhotoAlbumOptions = {}
): Plugin {
  let config: ResolvedConfig | undefined
  let devServer: ViteDevServer | undefined
  let runtimePromise: Promise<MetadataPhotoAlbumRuntime> | undefined

  const getRuntime = async () => {
    runtimePromise ??= (
      import(/* @vite-ignore */ runtimeModuleId) as Promise<RuntimeModule>
    ).then(({ createMetadataPhotoAlbumRuntime }) =>
      createMetadataPhotoAlbumRuntime(options, config, devServer)
    )

    return runtimePromise
  }

  return {
    name: 'vitepress-plugin-metadata-photo-album',
    enforce: 'pre',
    async configResolved(resolvedConfig) {
      config = resolvedConfig
      const runtime = await getRuntime()
      await runtime.onConfigResolved(resolvedConfig)
    },
    configureServer(server) {
      devServer = server
      void getRuntime().then((runtime) => runtime.onConfigureServer(server))
    },
    resolveId(id) {
      if (id === VIRTUAL_MODULE_ID) {
        return RESOLVED_VIRTUAL_MODULE_ID
      }

      return null
    },
    async buildStart() {
      const runtime = await getRuntime()
      await runtime.ensureReady()
    },
    async load(id) {
      if (id !== RESOLVED_VIRTUAL_MODULE_ID) {
        return null
      }

      const runtime = await getRuntime()
      return runtime.loadVirtualModule()
    },
    async handleHotUpdate(context) {
      const runtime = await getRuntime()
      return runtime.handleHotUpdate(context)
    }
  }
}
