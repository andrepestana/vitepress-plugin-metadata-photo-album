import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import MetadataPhotoAlbum from '../../src/components/MetadataPhotoAlbum.vue'
import { setMetadataPhotoAlbums } from '../../src/client/albums'

describe('MetadataPhotoAlbum', () => {
  it('renders safely before client data is loaded', () => {
    const wrapper = mount(MetadataPhotoAlbum, { props: { album: 'missing' } })
    expect(wrapper.text()).toContain('Album "missing" was not found.')
  })
  it('renders supplied manifests without browser metadata parsing', async () => {
    setMetadataPhotoAlbums({
      wildlife: {
        slug: 'wildlife',
        title: 'Wildlife',
        photos: [
          {
            album: 'wildlife',
            id: 'eagle',
            filename: 'eagle.jpg',
            relativePath: 'eagle.jpg',
            src: '/eagle.webp',
            thumbnail: '/eagle-thumb.webp',
            title: 'Eagle',
            alt: 'Eagle'
          }
        ]
      }
    })
    const wrapper = mount(MetadataPhotoAlbum, {
      props: { album: 'wildlife', showCaptions: true }
    })
    expect(wrapper.get('img').attributes('alt')).toBe('Eagle')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('open')).toHaveLength(1)
  })
})
