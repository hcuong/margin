import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { getUser } from '#/lib/auth/access'
import { getAuth } from '#/lib/auth/worker'
import { serveMedia } from '#/lib/media/serve'

export const Route = createFileRoute('/media/$file')({
  server: {
    handlers: {
      GET: ({ params, request }) =>
        serveMedia(env.MEDIA, params.file, async () =>
          Boolean(await getUser(getAuth(), request.headers)),
        ),
    },
  },
})
