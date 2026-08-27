# Lightbox interaction requirements

When changing `MetadataPhotoAlbum` lightbox behavior, preserve page scrolling after the viewer closes. Opening the viewer may set `document.body.style.overflow` to `hidden`, but every close path (Close button, Escape, backdrop/caption click, and component unmount) must restore its previous value immediately.

Add or update component tests whenever these paths change. At minimum, verify that closing from a backdrop click leaves `document.body.style.overflow` restored, alongside the expected image/control click behavior.
