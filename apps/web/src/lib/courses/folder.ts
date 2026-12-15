import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { courseMedia } from './import'
import { courseSchema } from './format'
import type { Course } from './format'

/**
 * Reads and checks a built course folder (`course.json` + `media/`). Never
 * writes. Lists every problem found; `course` is only meaningful when
 * `problems` is empty.
 */
export async function readCourseFolder(
  dir: string,
): Promise<{ course: Course; problems: string[] }> {
  // Placeholder returned alongside problems; callers must check `problems`.
  const invalid = undefined as unknown as Course

  let json: unknown
  try {
    json = JSON.parse(await readFile(join(dir, 'course.json'), 'utf8'))
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return { course: invalid, problems: [`course.json: ${reason}`] }
  }

  const parsed = courseSchema.safeParse(json)
  if (!parsed.success) {
    const problems = parsed.error.issues.map(
      (issue) =>
        `course.json: ${issue.path.join('.') || '(root)'}: ${issue.message}`,
    )
    return { course: invalid, problems }
  }

  const problems: string[] = []
  for (const name of courseMedia(parsed.data)) {
    let bytes: Buffer
    try {
      bytes = await readFile(join(dir, 'media', name))
    } catch {
      problems.push(`media file missing: ${name}`)
      continue
    }
    const hash = createHash('sha256').update(bytes).digest('hex')
    if (hash !== name.slice(0, name.indexOf('.'))) {
      problems.push(`media hash mismatch: ${name}`)
    }
  }
  return { course: parsed.data, problems }
}
