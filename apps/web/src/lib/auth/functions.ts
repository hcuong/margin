// Server functions pages call to learn who is signed in.
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { getUser } from './access'
import type { AuthUser } from './access'
import { getAuth } from './worker'

/** The signed-in user, or null. */
export const getViewer = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AuthUser | null> =>
    getUser(getAuth(), getRequest().headers),
)
