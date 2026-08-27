import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import MetadataPhotoAlbum from '../../src/components/MetadataPhotoAlbum.vue'
import { setMetadataPhotoAlbums } from '../../src/client/albums'

describe('MetadataPhotoAlbum', () => {
  beforeEach(() => {
    setMetadataPhotoAlbums({
      wildlife: {
        slug: 'wildlife',
        title: 'Wildlife',
        photos: ['eagle', 'falcon'].map((id) => ({
          album: 'wildlife',
          id,
          filename: `${id}.jpg`,
          relativePath: `${id}.jpg`,
          src: `/${id}.webp`,
          thumbnail: `/${id}-thumb.webp`,
          title: id === 'eagle' ? 'Eagle' : 'Falcon',
          description: `A ${id} in flight.`,
          alt: id === 'eagle' ? 'Eagle' : 'Falcon'
        }))
      }
    })
  })
  it('renders safely before client data is loaded', () => {
    const wrapper = mount(MetadataPhotoAlbum, { props: { album: 'missing' } })
    expect(wrapper.text()).toContain('Album "missing" was not found.')
  })
  it('renders supplied manifests without browser metadata parsing', async () => {
    const wrapper = mount(MetadataPhotoAlbum, {
      props: { album: 'wildlife', showCaptions: true }
    })
    expect(wrapper.get('img').attributes('alt')).toBe('Eagle')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('open')).toHaveLength(1)
    wrapper.unmount()
  })
  it('keeps the lightbox open when the displayed photo is clicked', async () => {
    const wrapper = mount(MetadataPhotoAlbum, {
      attachTo: document.body,
      props: { album: 'wildlife' }
    })

    await wrapper.get('button').trigger('click')
    const photo = document.body.querySelector<HTMLImageElement>(
      '.metadata-photo-album__figure img'
    )
    expect(photo).not.toBeNull()
    photo!.click()
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('close')).toBeUndefined()
    wrapper.unmount()
  })
  it('keeps the lightbox open when navigation controls are clicked', async () => {
    const wrapper = mount(MetadataPhotoAlbum, {
      attachTo: document.body,
      props: { album: 'wildlife' }
    })

    await wrapper.get('button').trigger('click')
    document.body
      .querySelector<HTMLButtonElement>('[aria-label="Previous photograph"]')!
      .click()
    document.body
      .querySelector<HTMLButtonElement>('[aria-label="Next photograph"]')!
      .click()
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('close')).toBeUndefined()
    wrapper.unmount()
  })
  it('closes the lightbox when its caption is clicked', async () => {
    const wrapper = mount(MetadataPhotoAlbum, {
      attachTo: document.body,
      props: { album: 'wildlife' }
    })

    await wrapper.get('button').trigger('click')
    document.body
      .querySelector<HTMLElement>('.metadata-photo-album__details')!
      .click()
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(document.body.style.overflow).toBe('')
    wrapper.unmount()
  })
  it('closes the lightbox when an empty lightbox area is clicked', async () => {
    const wrapper = mount(MetadataPhotoAlbum, {
      attachTo: document.body,
      props: { album: 'wildlife' }
    })

    await wrapper.get('button').trigger('click')
    document.body
      .querySelector<HTMLElement>('.metadata-photo-album__lightbox')!
      .click()
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })
  it('restores page scrolling after navigating and closing the lightbox', async () => {
    const wrapper = mount(MetadataPhotoAlbum, {
      attachTo: document.body,
      props: { album: 'wildlife' }
    })

    await wrapper.get('button').trigger('click')
    await wrapper.vm.$nextTick()
    expect(document.body.style.overflow).toBe('hidden')
    document.body
      .querySelector<HTMLButtonElement>('[aria-label="Next photograph"]')!
      .click()
    await wrapper.vm.$nextTick()
    document.body
      .querySelector<HTMLButtonElement>('[aria-label="Close photograph"]')!
      .click()
    await wrapper.vm.$nextTick()
    expect(document.body.style.overflow).toBe('')
    wrapper.unmount()
  })
})
