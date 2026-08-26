declare module 'virtual:metadata-photo-albums' {
  const albums: Record<string, import('./types').PhotoAlbumManifest>

  export default albums
}
