<template>
  <section class="metadata-photo-album" :aria-label="albumData?.title || album">
    <p v-if="loading" class="metadata-photo-album__status">Loading album...</p>
    <p v-else-if="loadError" class="metadata-photo-album__status" role="alert">
      Unable to load this photo album.
    </p>
    <p v-else-if="!albumData" class="metadata-photo-album__status">
      Album "{{ album }}" was not found.
    </p>
    <template v-else>
      <header
        v-if="albumData.description || showKeywords || enableSortControls"
        class="metadata-photo-album__header"
      >
        <p
          v-if="albumData.description"
          class="metadata-photo-album__description"
        >
          {{ albumData.description }}
        </p>
        <div
          v-if="showKeywords || enableSortControls"
          class="metadata-photo-album__tools"
        >
          <label
            v-if="showKeywords && enableKeywordFilter"
            class="metadata-photo-album__filter"
            >Filter
            <select v-model="keyword">
              <option value="">All photographs</option>
              <option v-for="item in keywords" :key="item" :value="item">
                {{ item }}
              </option>
            </select>
          </label>
          <label v-if="enableSortControls" class="metadata-photo-album__filter"
            >Sort
            <select v-model="activeSort">
              <option value="date-desc">Newest first</option>
              <option value="date-asc">Oldest first</option>
              <option value="name-asc">Name A-Z</option>
              <option value="name-desc">Name Z-A</option>
            </select>
          </label>
        </div>
      </header>
      <p v-if="!photos.length" class="metadata-photo-album__status">
        No photographs match this selection.
      </p>
      <div v-else class="metadata-photo-album__grid">
        <button
          v-for="photo in photos"
          :key="photo.id"
          type="button"
          class="metadata-photo-album__tile"
          :aria-label="`Open ${photo.title}`"
          @click="open(photo, $event)"
        >
          <picture
            ><source
              v-for="source in photo.thumbnailSources"
              :key="source.format"
              :type="source.type"
              :srcset="source.srcset || source.src"
              :sizes="source.sizes" />
            <img
              :src="photo.thumbnail"
              :srcset="photo.thumbnailSrcset"
              sizes="(max-width: 700px) 100vw, 33vw"
              :width="photo.width"
              :height="photo.height"
              loading="lazy"
              :alt="photo.alt"
          /></picture>
          <span v-if="showCaptions" class="metadata-photo-album__caption">{{
            photo.title
          }}</span>
        </button>
      </div>
    </template>
  </section>

  <Teleport to="body">
    <div
      v-if="selected"
      ref="dialog"
      class="metadata-photo-album__overlay"
      role="dialog"
      aria-modal="true"
      :aria-label="selected.title"
      tabindex="-1"
      @click="onOverlayClick"
    >
      <div class="metadata-photo-album__lightbox">
        <button
          ref="closeButton"
          class="metadata-photo-album__control metadata-photo-album__close"
          type="button"
          aria-label="Close photograph"
          @click="close"
        >
          Close
        </button>
        <button
          class="metadata-photo-album__control metadata-photo-album__previous"
          type="button"
          aria-label="Previous photograph"
          @click="previous"
        >
          Previous
        </button>
        <figure
          class="metadata-photo-album__figure"
          @touchstart.passive="onTouchStart"
          @touchend.passive="onTouchEnd"
        >
          <picture
            ><source
              v-for="source in selected.sources"
              :key="source.format"
              :type="source.type"
              :srcset="source.srcset || source.src"
              :sizes="source.sizes" />
            <img
              :src="selected.src"
              :srcset="selected.srcset"
              sizes="100vw"
              :width="selected.width"
              :height="selected.height"
              :alt="selected.alt"
          /></picture>
          <figcaption
            v-if="showCaptions || showMetadata"
            class="metadata-photo-album__details"
          >
            <strong v-if="showCaptions">{{ selected.title }}</strong>
            <p v-if="showCaptions && selected.description">
              {{ selected.description }}
            </p>
            <dl v-if="showMetadata" class="metadata-photo-album__metadata">
              <template v-for="item in technicalDetails" :key="item.label"
                ><dt>{{ item.label }}</dt>
                <dd>{{ item.value }}</dd></template
              >
            </dl>
          </figcaption>
        </figure>
        <button
          class="metadata-photo-album__control metadata-photo-album__next"
          type="button"
          aria-label="Next photograph"
          @click="next"
        >
          Next
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ensureMetadataPhotoAlbumsLoaded,
  useMetadataPhotoAlbums
} from '../client/albums'
import type {
  MetadataPhotoAlbumProps,
  PhotoAlbumSort,
  PhotoMetadata
} from '../shared/types'

const props = withDefaults(defineProps<MetadataPhotoAlbumProps>(), {
  showCaptions: true,
  showMetadata: false,
  showKeywords: false,
  enableLightbox: true,
  enableKeywordFilter: true,
  enableSortControls: false
})
const emit = defineEmits<{
  open: [photo: PhotoMetadata]
  close: [photo: PhotoMetadata | null]
  change: [photo: PhotoMetadata]
}>()
const { albums, loading, loadError } = useMetadataPhotoAlbums()
const selected = ref<PhotoMetadata>()
const trigger = ref<HTMLButtonElement>()
const closeButton = ref<HTMLButtonElement>()
const dialog = ref<HTMLElement>()
const keyword = ref('')
const activeSort = ref<PhotoAlbumSort>(props.sort || 'date-desc')
const touchStartX = ref<number>()
let originalOverflow: string | undefined
const albumData = computed(() => albums.value[props.album])
const keywords = computed(() =>
  Array.from(
    new Set(
      albumData.value?.photos.flatMap((photo) => photo.keywords || []) || []
    )
  ).sort()
)
const photos = computed(() => {
  const source = (albumData.value?.photos || []).filter(
    (photo) => !keyword.value || photo.keywords?.includes(keyword.value)
  )
  return [...source].sort((a, b) =>
    sortPhotos(
      a,
      b,
      props.sort || activeSort.value || albumData.value?.sort || 'date-desc'
    )
  )
})
const technicalDetails = computed(() => {
  if (!selected.value) return []
  const photo = selected.value
  return [
    [
      'Photographed',
      photo.dateTaken
        ? new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(
            new Date(photo.dateTaken)
          )
        : undefined
    ],
    ['Camera', photo.camera],
    ['Lens', photo.lens],
    ['Focal length', photo.focalLength ? `${photo.focalLength} mm` : undefined],
    ['Aperture', photo.aperture ? `f/${photo.aperture}` : undefined],
    ['Exposure', photo.exposureLabel],
    ['ISO', photo.iso ? String(photo.iso) : undefined],
    ['Location', photo.location?.name]
  ]
    .filter((item): item is [string, string] => Boolean(item[1]))
    .map(([label, value]) => ({ label, value }))
})
onMounted(() => {
  void ensureMetadataPhotoAlbumsLoaded()
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  unlockScroll()
})
watch(selected, async (photo) => {
  if (photo) {
    lockScroll()
    await nextTick()
    closeButton.value?.focus()
  } else unlockScroll()
})
function sortPhotos(
  a: PhotoMetadata,
  b: PhotoMetadata,
  sort: PhotoAlbumSort
): number {
  const name = a.title.localeCompare(b.title)
  const date = (a.dateTaken || '').localeCompare(b.dateTaken || '')
  return sort === 'name-desc'
    ? -name
    : sort === 'name-asc'
      ? name
      : sort === 'date-asc'
        ? date
        : -date
}
function open(photo: PhotoMetadata, event: MouseEvent) {
  if (!props.enableLightbox) return
  trigger.value = event.currentTarget as HTMLButtonElement
  selected.value = photo
  emit('open', photo)
}
function close() {
  const photo = selected.value
  selected.value = undefined
  unlockScroll()
  emit('close', photo || null)
  nextTick(() => trigger.value?.focus())
}
function onOverlayClick(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Element)) return
  if (
    target.closest(
      '.metadata-photo-album__figure img, .metadata-photo-album__control'
    )
  )
    return
  close()
}
function move(offset: number) {
  if (!selected.value || !photos.value.length) return
  const index = photos.value.findIndex(
    (photo) => photo.id === selected.value?.id
  )
  const photo =
    photos.value[(index + offset + photos.value.length) % photos.value.length]
  selected.value = photo
  emit('change', photo)
}
function previous() {
  move(-1)
}
function next() {
  move(1)
}
function onKeydown(event: KeyboardEvent) {
  if (!selected.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    previous()
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    next()
  } else if (event.key === 'Tab' && dialog.value) trapFocus(event)
}
function trapFocus(event: KeyboardEvent) {
  const focusable = Array.from(
    dialog.value!.querySelectorAll<HTMLElement>(
      'button,[href],[tabindex]:not([tabindex="-1"])'
    )
  )
  if (!focusable.length) return
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}
function onTouchStart(event: TouchEvent) {
  touchStartX.value = event.changedTouches[0]?.clientX
}
function onTouchEnd(event: TouchEvent) {
  const start = touchStartX.value
  const end = event.changedTouches[0]?.clientX
  if (start === undefined || end === undefined || Math.abs(end - start) < 40)
    return
  if (end < start) {
    next()
  } else {
    previous()
  }
}
function lockScroll() {
  if (originalOverflow !== undefined) return
  originalOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
}
function unlockScroll() {
  if (typeof document === 'undefined' || originalOverflow === undefined) return
  document.body.style.overflow = originalOverflow
  originalOverflow = undefined
}
</script>

<style>
.metadata-photo-album {
  --album-gap: 1rem;
  --album-radius: 0.7rem;
  --album-grid-min: 14rem;
  --album-overlay: rgb(2 4 6 / 0.97);
  --album-surface: var(--vp-c-bg, #fff);
  --album-text: var(--vp-c-text-1, #20242a);
}
.metadata-photo-album__header {
  display: flex;
  justify-content: space-between;
  gap: var(--album-gap);
  align-items: end;
  margin-bottom: var(--album-gap);
}
.metadata-photo-album__description,
.metadata-photo-album__status {
  margin: 0;
}
.metadata-photo-album__tools {
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
}
.metadata-photo-album__filter {
  display: grid;
  gap: 0.2rem;
  font-size: 0.8rem;
  font-weight: 600;
}
.metadata-photo-album select {
  border: 1px solid var(--vp-c-divider, #d8d8d8);
  border-radius: 0.35rem;
  background: var(--album-surface);
  color: var(--album-text);
  padding: 0.35rem;
}
.metadata-photo-album__grid {
  display: grid;
  grid-template-columns: repeat(
    auto-fill,
    minmax(min(100%, var(--album-grid-min)), 1fr)
  );
  gap: var(--album-gap);
}
.metadata-photo-album__tile {
  display: grid;
  padding: 0;
  overflow: hidden;
  text-align: left;
  border: 0;
  border-radius: var(--album-radius);
  background: var(--vp-c-bg-soft, #eee);
  color: inherit;
  cursor: zoom-in;
}
.metadata-photo-album__tile img {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 11rem;
  object-fit: cover;
  transition: transform 0.25s ease;
}
.metadata-photo-album__tile:hover img,
.metadata-photo-album__tile:focus-visible img {
  transform: scale(1.035);
}
.metadata-photo-album__tile:focus-visible {
  outline: 3px solid var(--vp-c-brand-1, #3b82f6);
  outline-offset: 3px;
}
.metadata-photo-album__caption {
  padding: 0.55rem 0.7rem;
  font-size: 0.9rem;
}
.metadata-photo-album__overlay {
  position: fixed;
  z-index: 100;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: var(--album-overlay);
  color: #fff;
}
.metadata-photo-album__lightbox {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  width: min(100%, var(--album-lightbox-width, 96rem));
  max-height: calc(100vh - 2rem);
}
.metadata-photo-album__figure {
  margin: 0;
  min-width: 0;
  text-align: center;
}
.metadata-photo-album__figure img {
  display: block;
  max-width: 100%;
  max-height: calc(100vh - 10rem);
  margin: auto;
  object-fit: contain;
}
.metadata-photo-album__details {
  max-width: 54rem;
  margin: 0.75rem auto 0;
  text-align: left;
}
.metadata-photo-album__details p {
  margin: 0.3rem 0 0;
}
.metadata-photo-album__metadata {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.2rem 0.75rem;
  margin: 0.65rem 0 0;
  font-size: 0.85rem;
}
.metadata-photo-album__metadata dt {
  opacity: 0.72;
}
.metadata-photo-album__metadata dd {
  margin: 0;
}
.metadata-photo-album__control {
  border: 0;
  border-radius: 0.4rem;
  background: rgb(255 255 255 / 0.14);
  color: #fff;
  padding: 0.65rem;
  cursor: pointer;
}
.metadata-photo-album__previous,
.metadata-photo-album__next {
  margin: 0.5rem;
}
.metadata-photo-album__close {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
  z-index: 1;
}
.metadata-photo-album__control:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
@media (max-width: 700px) {
  .metadata-photo-album__header {
    display: block;
  }
  .metadata-photo-album__tools {
    margin-top: 0.8rem;
  }
  .metadata-photo-album__lightbox {
    grid-template-columns: 1fr;
  }
  .metadata-photo-album__previous,
  .metadata-photo-album__next {
    position: absolute;
    top: 45%;
    z-index: 1;
  }
  .metadata-photo-album__previous {
    left: 0;
  }
  .metadata-photo-album__next {
    right: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .metadata-photo-album__tile img {
    transition: none;
  }
}
</style>
