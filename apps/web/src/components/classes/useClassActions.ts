import { useRouter } from '@tanstack/react-router'
import {
  removeFromClass,
  renameTeacherClass,
  renewJoinCode,
  resetStudentPassword,
  setClassArchived,
  updateClass,
} from '#/lib/classes/functions'

/** What the class page can do, for its teacher's route and the admin's. */
export function useClassActions(classId: string) {
  const router = useRouter()
  const refresh = () => router.invalidate()
  return {
    onRename: async (name: string) => {
      await renameTeacherClass({ data: { classId, name } })
      await refresh()
    },
    onArchived: async (archived: boolean) => {
      await setClassArchived({ data: { classId, archived } })
      await refresh()
    },
    onJoining: async (joining: boolean) => {
      await updateClass({ data: { classId, joining } })
      await refresh()
    },
    onNewCode: async () => {
      await renewJoinCode({ data: { classId } })
      await refresh()
    },
    onReset: async (userId: string) => {
      const { password } = await resetStudentPassword({ data: { userId } })
      return password
    },
    onRemove: async (userId: string) => {
      await removeFromClass({ data: { classId, userId } })
      await refresh()
    },
  }
}
