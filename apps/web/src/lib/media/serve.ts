import { MEDIA_NAME } from '#/lib/courses/format'

const notFound = () => new Response('Not found', { status: 404 })

/** Serves `media/<file>` from R2; 404 unless the name is a valid media name. */
export async function serveMedia(
  bucket: R2Bucket,
  file: string,
): Promise<Response> {
  if (!MEDIA_NAME.test(file)) return notFound()
  const object = await bucket.get(`media/${file}`)
  if (!object) return notFound()

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set('ETag', object.httpEtag)
  return new Response(object.body, { headers })
}
