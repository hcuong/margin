import { createFileRoute, useRouter } from '@tanstack/react-router'
import { whoIs } from '#/components/AppLayout'
import { JoinPage } from '#/components/classes/JoinPage'
import { getViewer } from '#/lib/auth/functions'
import { signInWith } from '#/lib/auth/sign-in'
import {
  joinAsNewStudent,
  joinWithCode,
  lookupCode,
} from '#/lib/classes/functions'

export const Route = createFileRoute('/join/$code')({
  loader: async ({ params }) => {
    const [lookup, viewer] = await Promise.all([
      lookupCode({ data: { code: params.code } }),
      getViewer(),
    ])
    return { lookup, viewer }
  },
  head: () => ({ meta: [{ title: 'Join a class · Margin' }] }),
  component: JoinCodeRoute,
})

function JoinCodeRoute() {
  const { lookup, viewer } = Route.useLoaderData()
  const { code } = Route.useParams()
  const router = useRouter()

  const goHome = async () => {
    await router.invalidate()
    await router.navigate({ to: '/' })
  }
  const join = async () => {
    await joinWithCode({ data: { code } })
    await goHome()
  }

  return (
    <JoinPage
      code={code}
      lookup={lookup}
      signedInAs={viewer ? whoIs(viewer) : null}
      onCode={(next) =>
        void router.navigate({ to: '/join/$code', params: { code: next } })
      }
      onJoin={join}
      onSignInAndJoin={async (login, password) => {
        const result = await signInWith(login, password)
        if (result === 'ok') await join()
        return result
      }}
      onCreateAndJoin={async (student) => {
        const result = await joinAsNewStudent({ data: { code, ...student } })
        if (result.status !== 'joined') return result
        const signedIn = await signInWith(result.username, student.password)
        if (signedIn === 'ok') await goHome()
        return signedIn
      }}
    />
  )
}
