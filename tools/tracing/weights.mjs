import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const filename = 'rt_hdr_alb_nrm.tza'
const file = new URL(filename, import.meta.url)
const source = 'https://raw.githubusercontent.com/gkjohnson/three-gpu-pathtracer/v0.0.25/example/src/denoise/' + filename
const expected = 'e586ef2ff48d7fbb7611986405220ed8fc5c13ca79bfc40be4dc742fbf959e1a'

function verify(data) {
  if (createHash('sha256').update(data).digest('hex') !== expected) {
    throw Error('The OIDN weights do not match the pinned SHA-256 digest. Check ' + filename + '.')
  }
}

// Rendering can only read a verified local model. Fetching requires an explicit command.
export async function weights(download = false) {
  try {
    verify(await readFile(file))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    if (!download) throw Error('Run npm run weights once in tools/tracing before capturing a still.')
    const response = await fetch(source, { signal: AbortSignal.timeout(30000) })
    if (!response.ok) throw Error('Failed to fetch OIDN weights. HTTP ' + response.status)
    const data = Buffer.from(await response.arrayBuffer())
    verify(data)
    await writeFile(file, data, { flag: 'wx' })
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await weights(true)
  console.log('Verified ' + filename + ' · ' + expected)
}
