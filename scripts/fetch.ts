import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { generateWrapped } from '../src/wrapped/generate.js'

const OUTPUT = new URL('../public/data/', import.meta.url)

const token = () => process.env.GITHUB_TOKEN ?? execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim()

const main = async () => {
  const args = process.argv.slice(2)
  const includePrivate = args.includes('--include-private')
  const [login, yearArgument] = args.filter((arg) => arg !== '--include-private')
  if (!login) throw new Error('Usage: npm run fetch -- <github-login> [year] [--include-private]')
  const year = Number(yearArgument ?? new Date().getFullYear())
  const accessToken = token()
  if (includePrivate) {
    const { viewerLogin } = await import('../src/wrapped/generate.js')
    if ((await viewerLogin(accessToken)).toLowerCase() !== login.toLowerCase()) throw new Error('Private repositories can only be included for the authenticated user')
    console.error('Private repository names and commit messages will be saved in public/data. Do not commit or deploy this file.')
  }
  const { wrapped, commits, repos, samples } = await generateWrapped(accessToken, login, year, includePrivate)

  await mkdir(OUTPUT, { recursive: true })
  await writeFile(new URL(`${wrapped.user.login.toLowerCase()}.json`, OUTPUT), JSON.stringify(wrapped, null, 2))
  console.log(
    JSON.stringify(
      {
        ...wrapped,
        calendar: { ...wrapped.calendar, days: `${wrapped.calendar.days.length} days` },
        clock: { ...wrapped.clock, hours: wrapped.clock.hours.join(' ') },
      },
      null,
      2,
    ),
  )
  console.log(`\n${commits} commits read from ${repos} accessible repos, ${samples} offsets sampled`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
