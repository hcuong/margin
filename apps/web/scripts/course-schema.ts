import { writeFileSync } from 'node:fs'
import { courseJsonSchema } from '../src/lib/courses/format'

const target = new URL('../src/lib/courses/course.schema.json', import.meta.url)
writeFileSync(target, JSON.stringify(courseJsonSchema(), null, 2) + '\n')
console.log(`wrote ${target.pathname}`)
