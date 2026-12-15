import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { JoinPage } from '#/components/classes/JoinPage'

export const Route = createFileRoute('/join/')({
  head: () => ({ meta: [{ title: 'Join a class · Margin' }] }),
  component: JoinRoute,
})

function JoinRoute() {
  const navigate = useNavigate()
  const never = () => Promise.reject(new Error('No class yet.'))
  return (
    <JoinPage
      code={null}
      lookup={null}
      signedInAs={null}
      onCode={(code) => void navigate({ to: '/join/$code', params: { code } })}
      onJoin={never}
      onSignInAndJoin={never}
      onCreateAndJoin={never}
    />
  )
}
