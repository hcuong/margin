// Shared by the scripts in `scripts/`: Cloudflare bindings (local or remote)
// and questions in the terminal.
import { mkdir, writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { experimental_readRawConfig, getPlatformProxy } from 'wrangler'
import { withRemoteBindings } from '../../src/lib/courses/cli'
import type { MarginEnv } from '../../src/lib/testing/cf-env'

const webDir = fileURLToPath(new URL('../../', import.meta.url))
const wranglerConfig = join(webDir, 'wrangler.jsonc')

export function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

/** Writes a copy of wrangler.jsonc with remote bindings; returns its path. */
async function writeRemoteConfig(): Promise<string> {
  const { rawConfig } = experimental_readRawConfig({ config: wranglerConfig })
  const dir = join(webDir, '.wrangler', 'tmp')
  await mkdir(dir, { recursive: true })
  const path = join(dir, 'remote.jsonc')
  await writeFile(path, JSON.stringify(withRemoteBindings(rawConfig), null, 2))
  return path
}

/**
 * The app's bindings: the local copy `pnpm dev` uses, or Cloudflare's with
 * `remote`. Call `dispose()` when done.
 */
export async function openBindings(remote: boolean) {
  return getPlatformProxy<MarginEnv>({
    configPath: remote ? await writeRemoteConfig() : wranglerConfig,
    remoteBindings: remote,
  })
}

export async function ask(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(question)
  rl.close()
  return answer
}

export async function confirm(question: string): Promise<boolean> {
  return (await ask(question)).trim().toLowerCase() === 'y'
}

/** Asks without echoing what is typed (for passwords). */
export async function askHidden(question: string): Promise<string> {
  const { stdin, stdout } = process
  // Piped input (no terminal): nothing is shown anyway, read a line.
  if (!stdin.isTTY) return ask(question)

  stdout.write(question)
  stdin.setRawMode(true)
  stdin.resume()
  stdin.setEncoding('utf8')
  try {
    return await new Promise<string>((resolve) => {
      let answer = ''
      const onData = (chunk: string) => {
        for (const char of chunk) {
          if (char === '\r' || char === '\n') {
            stdin.off('data', onData)
            stdout.write('\n')
            resolve(answer)
            return
          }
          if (char === '\u0003') {
            // Ctrl-C
            stdout.write('\n')
            process.exit(130)
          }
          if (char === '\u007f' || char === '\b') answer = answer.slice(0, -1)
          else if (char >= ' ') answer += char
        }
      }
      stdin.on('data', onData)
    })
  } finally {
    stdin.setRawMode(false)
    stdin.pause()
  }
}

/** Asks for a new password twice until both match. */
export async function askNewPassword(): Promise<string> {
  for (;;) {
    const first = await askHidden('Password: ')
    const second = await askHidden('Password again: ')
    if (first === second) return first
    console.log('The two passwords differ. Try again.')
  }
}
