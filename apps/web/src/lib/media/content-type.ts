const TYPES: Record<string, string> = {
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
}

/** Content type from a file name's extension (case-insensitive). */
export function contentTypeFor(file: string): string {
  const dot = file.lastIndexOf('.')
  if (dot === -1) return 'application/octet-stream'
  return TYPES[file.slice(dot + 1).toLowerCase()] ?? 'application/octet-stream'
}
