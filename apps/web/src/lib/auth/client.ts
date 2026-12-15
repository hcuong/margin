// Sign in and out from the browser, through `/api/auth`.
import { usernameClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient({ plugins: [usernameClient()] })
