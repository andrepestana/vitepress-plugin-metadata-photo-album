import DefaultTheme from 'vitepress/theme'
import { MetadataPhotoAlbum } from 'vitepress-plugin-metadata-photo-album'
import 'vitepress-plugin-metadata-photo-album/style.css'
import './style.css'

export default {
  extends: DefaultTheme,
  enhanceApp({
    app
  }: {
    app: { component: (name: string, component: unknown) => void }
  }) {
    app.component('MetadataPhotoAlbum', MetadataPhotoAlbum)
  }
}
