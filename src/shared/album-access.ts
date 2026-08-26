import type { PhotoAlbumManifest } from './types'

export function listPhotoAlbums(
  albums: Record<string, PhotoAlbumManifest>
): PhotoAlbumManifest[] {
  return Object.values(albums)
}

export function getPhotoAlbum(
  albums: Record<string, PhotoAlbumManifest>,
  slug: string
): PhotoAlbumManifest | undefined {
  return albums[slug]
}

export function hasPhotoAlbum(
  albums: Record<string, PhotoAlbumManifest>,
  slug: string
): boolean {
  return slug in albums
}
