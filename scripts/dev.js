import { spawn } from 'child_process'
import net from 'net'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const checkPort = (port) =>
  new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', (error) => {
      server.close()
      if (error.code === 'EADDRINUSE') {
        resolve(false)
      } else {
        reject(error)
      }
    })
    server.once('listening', () => {
      server.close(() => resolve(true))
    })
    server.listen(port)
  })

const findFreePort = async (startPort) => {
  let port = startPort
  while (!(await checkPort(port))) {
    port += 1
  }
  return port
}

const startProcess = (command, args, env) => {
  const child = spawn(command, args, {
    stdio: 'inherit',
    shell: false,
    env,
  })

  child.on('exit', (code) => {
    process.exit(code ?? 0)
  })

  child.on('error', (error) => {
    console.error(`Failed to start ${command}:`, error)
    process.exit(1)
  })

  return child
}

const main = async () => {
  const vitePort = await findFreePort(5173)
  const apiPort = await findFreePort(Math.max(5174, vitePort + 1))

  console.log(`Starting Vite on port ${vitePort}`)
  console.log(`Starting API server on port ${apiPort}`)

  const env = {
    ...process.env,
    API_PORT: String(apiPort),
  }

  const vitePath = path.resolve(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js')
  startProcess(process.execPath, [vitePath, '--port', String(vitePort), '--host', '--strictPort'], env)
  const serverPath = path.resolve(process.cwd(), 'server.js')
  startProcess(process.execPath, [serverPath], env)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
