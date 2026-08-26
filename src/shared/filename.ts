const CAMEL_CASE_BOUNDARY = /([a-z0-9])([A-Z])/g
const SEPARATOR_PATTERN = /[_-]+/g
const WHITESPACE_PATTERN = /\s+/g

export function stripExtension(filename: string): string {
  const extensionIndex = filename.lastIndexOf('.')

  if (extensionIndex === -1) {
    return filename
  }

  return filename.slice(0, extensionIndex)
}

export function deriveTitleFromFilename(filename: string): string {
  const baseName = stripExtension(filename)
    .replace(CAMEL_CASE_BOUNDARY, '$1 $2')
    .replace(SEPARATOR_PATTERN, ' ')
    .replace(WHITESPACE_PATTERN, ' ')
    .trim()

  if (!baseName) {
    return 'Untitled Photo'
  }

  return baseName.replace(/\b\w/g, (segment) => segment.toUpperCase())
}

export function toPosixPath(path: string): string {
  return path.replace(/\\/g, '/')
}
