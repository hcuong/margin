import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { serveMedia } from '#/lib/media/serve'

export const Route = createFileRoute('/media/$file')({
  server: {
    handlers: {
      GET: ({ params }) => serveMedia(env.MEDIA, params.file),
    },
  },
})
