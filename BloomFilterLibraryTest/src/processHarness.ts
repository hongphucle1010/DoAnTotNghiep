import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from 'node:child_process'
import path from 'node:path'
import net from 'node:net'

const PROCESS_DIR = path.resolve(__dirname, '../../BloomFilterProcess')
const PROCESS_BUILD_DIR = path.resolve(__dirname, '../.cache/bloom-process-build')
const PROCESS_BINARY = path.join(PROCESS_BUILD_DIR, 'bloom-ipc')

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const getFreePort = (): Promise<number> => {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (address && typeof address === 'object') {
        const port = address.port
        server.close(() => resolve(port))
      } else {
        server.close(() => reject(new Error('Failed to get port')))
      }
    })
    server.on('error', (err) => reject(err))
  })
}

const runCommand = (command: string, args: string[], cwd: string): void => {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      // Avoid mutating global git config while allowing FetchContent git checkouts on mounted drives.
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'safe.directory',
      GIT_CONFIG_VALUE_0: '*'
    }
  })

  if (result.status !== 0) {
    const output = [result.stdout, result.stderr].filter(Boolean).join('\n')
    throw new Error(`Failed command: ${command} ${args.join(' ')}\n${output}`)
  }
}

const isServerReady = async (baseUrl: string): Promise<boolean> => {
  try {
    const response = await fetch(`${baseUrl}/bloom/might-contain`, {
      method: 'GET'
    })
    return response.status === 400
  } catch {
    return false
  }
}

export const ensureBloomIpcBuilt = (): void => {
  runCommand('cmake', ['-S', PROCESS_DIR, '-B', PROCESS_BUILD_DIR], PROCESS_DIR)
  runCommand('cmake', ['--build', PROCESS_BUILD_DIR, '--target', 'bloom-ipc'], PROCESS_DIR)
}

export const startBloomIpc = async (): Promise<{
  baseUrl: string
  stop: () => Promise<void>
}> => {
  const port = await getFreePort()
  const baseUrl = `http://127.0.0.1:${port}`
  const logs: string[] = []
  const processRef: ChildProcessWithoutNullStreams = spawn(PROCESS_BINARY, [], {
    cwd: PROCESS_DIR,
    env: {
      ...process.env,
      BLOOM_IPC_PORT: port.toString(),
      BLOOM_IPC_HOST: '127.0.0.1'
    }
  })

  processRef.stdout.on('data', (chunk: Buffer) => logs.push(chunk.toString('utf8')))
  processRef.stderr.on('data', (chunk: Buffer) => logs.push(chunk.toString('utf8')))

  const startupDeadline = Date.now() + 15_000
  while (Date.now() < startupDeadline) {
    if (processRef.exitCode !== null) {
      throw new Error(`bloom-ipc exited early with code ${processRef.exitCode}\n${logs.join('')}`)
    }

    if (await isServerReady(baseUrl)) {
      return {
        baseUrl,
        stop: async () => {
          if (processRef.exitCode !== null) {
            return
          }

          await new Promise<void>((resolve, reject) => {
            processRef.once('exit', () => resolve())
            processRef.once('error', (error) => reject(error))
            processRef.kill('SIGTERM')
          })
        }
      }
    }

    await wait(250)
  }

  processRef.kill('SIGTERM')
  throw new Error(`Timed out waiting for bloom-ipc to be ready\n${logs.join('')}`)
}

export const createNamespace = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
