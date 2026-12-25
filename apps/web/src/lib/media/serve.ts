import { MEDIA_NAME } from '#/lib/courses/format'

const notFound = () => new Response('Not found', { status: 404 })

/**
 * Serves `media/<file>` from R2 to signed-in users; 404 unless the name is a
 * valid media name. Course files must not be open to anyone with the link.
 */
export async function serveMedia(
  bucket: R2Bucket,
  file: string,
  isSignedIn: () => Promise<boolean>,
): Promise<Response> {
  if (!MEDIA_NAME.test(file)) return notFound()
  if (!(await isSignedIn())) {
    return new Response('Sign in to see this.', {
      status: 401,
      headers: { 'Cache-Control': 'no-store' },
    })
  }
  const object = await bucket.get(`media/${file}`)
  if (!object) return notFound()

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  // Files are stored as `public`; only the user's own browser may keep them.
  headers.set('Cache-Control', 'private, max-age=31536000, immutable')
  headers.set('ETag', object.httpEtag)
  return new Response(object.body, { headers })
}
