import { defineConfig } from 'vitepress'
import { metadataPhotoAlbum } from 'vitepress-plugin-metadata-photo-album'

export default defineConfig({
  title: 'Metadata Photo Album',
  description: 'A VitePress photo album example',
  vite: {
    plugins: [
      metadataPhotoAlbum({
        sourceDir: 'photos',
        outputDir: 'public/generated/photo-albums',
        publicPath: '/generated/photo-albums/'
      })
    ]
  }
})
