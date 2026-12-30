import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const dynamic = 'force-static'
export async function GET() {
  const js = await readFile(path.join(process.cwd(), 'catalog/ui.js'), 'utf8')
  return new Response(js, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } })
}
