import type {
  HmrContext,
  ModuleNode,
  ResolvedConfig,
  ViteDevServer
} from 'vite'

export interface MetadataPhotoAlbumRuntime {
  onConfigResolved(config: ResolvedConfig): Promise<void>
  onConfigureServer(server: ViteDevServer): Promise<void>
  ensureReady(): Promise<void>
  loadVirtualModule(): Promise<string>
  handleHotUpdate(context: HmrContext): Promise<ModuleNode[]>
}
