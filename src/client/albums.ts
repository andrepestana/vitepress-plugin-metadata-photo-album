import { readonly, ref } from 'vue'

import type { PhotoAlbumManifest } from '../shared/types'

const albums = ref<Record<string, PhotoAlbumManifest>>({})
const loaded = ref(false)
const loading = ref(false)
const loadError = ref<Error>()

export async function ensureMetadataPhotoAlbumsLoaded(): Promise<void> {
  if (loaded.value || loading.value) return
  loading.value = true
  try {
    const module = await import('virtual:metadata-photo-albums')
    albums.value = module.default
    loaded.value = true
  } catch (error) {
    loadError.value = error instanceof Error ? error : new Error(String(error))
  } finally {
    loading.value = false
  }
}

export function setMetadataPhotoAlbums(
  value: Record<string, PhotoAlbumManifest>
): void {
  albums.value = value
  loaded.value = true
  loading.value = false
  loadError.value = undefined
}

export function useMetadataPhotoAlbums() {
  return {
    albums: readonly(albums),
    loaded: readonly(loaded),
    loading: readonly(loading),
    loadError: readonly(loadError)
  }
}
