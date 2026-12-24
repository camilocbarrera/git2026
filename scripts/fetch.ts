import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { generateWrapped } from '../src/wrapped/generate.js'

const OUTPUT = new URL('../public/data/', import.meta.url)

const token = () => process.env.GITHUB_TOKEN ?? execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim()

const main = async () => {
  const args = process.argv.slice(2)
  const includePrivate = args.includes('--include-private')
  const positional = args.filter((argument) => argument !== '--include-private')
  const [login, yearArgument] = positional
  if (!login) throw new Error('Usage: npm run fetch -- <github-login> [year]')
  const year = Number(yearArgument ?? new Date().getFullYear())
  const { wrapped, commits, repos, samples } = await generateWrapped(token(), login, year, { includePrivate })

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
  console.log(`\n${commits} commits read from ${repos} ${includePrivate ? 'public and private' : 'public'} repos, ${samples} offsets sampled`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
