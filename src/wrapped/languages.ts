import type { RepoActivity } from './types.js'

/**
 * File extension → GitHub language names it can belong to, most likely first. A file only counts for a language
 * GitHub already found in that repository, so lockfiles, JSON and Markdown never count, and `.h` lands on C or C++
 * depending on the repo. Extensions missing here fall back to the repository's byte share.
 */
const EXTENSIONS: Record<string, string[]> = {
  ts: ['TypeScript'], tsx: ['TypeScript'], mts: ['TypeScript'], cts: ['TypeScript'],
  js: ['JavaScript'], jsx: ['JavaScript'], mjs: ['JavaScript'], cjs: ['JavaScript'],
  py: ['Python'], pyi: ['Python'], ipynb: ['Jupyter Notebook'],
  go: ['Go'], rs: ['Rust'], kt: ['Kotlin'], kts: ['Kotlin'], java: ['Java'], scala: ['Scala'], groovy: ['Groovy'], gradle: ['Groovy'],
  php: ['PHP', 'Hack'], rb: ['Ruby'], erb: ['HTML+ERB'], swift: ['Swift'], dart: ['Dart'],
  m: ['Objective-C', 'MATLAB'], mm: ['Objective-C++'],
  c: ['C'], h: ['C', 'C++', 'Objective-C'], cc: ['C++'], cpp: ['C++'], cxx: ['C++'], hpp: ['C++'], hh: ['C++'],
  cs: ['C#'], fs: ['F#'], vb: ['Visual Basic .NET'],
  ex: ['Elixir'], exs: ['Elixir'], erl: ['Erlang'], hs: ['Haskell'], clj: ['Clojure'], ml: ['OCaml', 'Standard ML'], sml: ['Standard ML'],
  lua: ['Lua'], r: ['R'], jl: ['Julia'], zig: ['Zig'], nim: ['Nim'], sol: ['Solidity'], pl: ['Perl'], ps1: ['PowerShell'],
  html: ['HTML'], htm: ['HTML'], css: ['CSS'], scss: ['SCSS'], sass: ['Sass'], less: ['Less'], styl: ['Stylus'],
  vue: ['Vue'], svelte: ['Svelte'], astro: ['Astro'], mdx: ['MDX'],
  twig: ['Twig'], ejs: ['EJS'], hbs: ['Handlebars'], handlebars: ['Handlebars'], pug: ['Pug'], liquid: ['Liquid'],
  sh: ['Shell'], bash: ['Shell'], zsh: ['Shell'], fish: ['fish'],
  tf: ['HCL'], hcl: ['HCL'], nix: ['Nix'], prisma: ['Prisma'], graphql: ['GraphQL'], gql: ['GraphQL'],
  sql: ['PLpgSQL', 'TSQL', 'PLSQL', 'SQL'],
}

const FILENAMES: Record<string, string> = { dockerfile: 'Dockerfile', makefile: 'Makefile', 'cmakelists.txt': 'CMake' }

const COMPOUND: [suffix: string, language: string][] = [['.blade.php', 'Blade']]

export const languageOfFile = (path: string, known: ReadonlySet<string>): string | null => {
  const base = (path.split('/').pop() ?? path).toLowerCase()
  const named = FILENAMES[base] ?? (base.startsWith('dockerfile.') ? 'Dockerfile' : undefined)
  if (named) return known.has(named) ? named : null
  const compound = COMPOUND.find(([suffix, language]) => base.endsWith(suffix) && known.has(language))
  if (compound) return compound[1]
  const dot = base.lastIndexOf('.')
  if (dot <= 0) return null
  return EXTENSIONS[base.slice(dot + 1)]?.find((language) => known.has(language)) ?? null
}

/**
 * Left out of the language ranking, so a repository's commits split only across the programming languages in it:
 * markup, styling and templating (not programming languages in GitHub's linguist), and build or infrastructure
 * configuration that linguist does class as programming (Dockerfile, Terraform's HCL, Makefile, CMake).
 * Vue, Svelte and Astro stay: their components carry the script code.
 */
const NOT_PROGRAMMING = new Set([
  'HTML', 'CSS', 'SCSS', 'Sass', 'Less', 'Stylus', 'PostCSS',
  'MDX', 'Markdown', 'TeX',
  'Twig', 'EJS', 'Handlebars', 'Pug', 'Liquid', 'Blade', 'HTML+ERB', 'HTML+Razor', 'Jinja', 'Nunjucks', 'Mustache',
  'Dockerfile', 'HCL', 'Makefile', 'CMake',
])

export const isProgramming = (language: string): boolean => !NOT_PROGRAMMING.has(language)

/**
 * How one repository's commits split across languages, as shares that add up to 1.
 * Uses the files your sampled commits touched; with no usable sample, the repository's byte share.
 */
export const repoMix = (repo: RepoActivity, files: readonly string[] = []): Map<string, number> => {
  // Map files against every language GitHub found, so a .css file is recognised as CSS and then dropped,
  // instead of being guessed as something else.
  const known = new Set(repo.languages.map((language) => language.name))
  const counted = new Map<string, number>()
  for (const file of files) {
    const language = languageOfFile(file, known)
    if (language && isProgramming(language)) counted.set(language, (counted.get(language) ?? 0) + 1)
  }
  const bytes = repo.languages.filter((language) => isProgramming(language.name))
  const source = counted.size > 0 ? counted : new Map(bytes.map((language) => [language.name, language.size]))
  const whole = [...source.values()].reduce((sum, value) => sum + value, 0)
  return new Map(whole === 0 ? [] : [...source].map(([name, value]) => [name, value / whole]))
}

/** Paths that hold built, vendored or generated output, which nobody wrote line by line. */
const GENERATED = [
  /(^|\/)(node_modules|vendor|vendors|third_party|dist|build|out|\.next|\.nuxt|coverage|__snapshots__|__generated__|generated)\//i,
  /\.min\.(js|css)$/i,
  /\.(map|snap)$/i,
  /(\.pb\.go|_pb2\.py|\.g\.dart|\.freezed\.dart|\.designer\.cs)$/i,
  /\.generated\.\w+$/i,
]

/**
 * Whether a file's lines count as code you wrote: its extension maps to a language GitHub found in the repository
 * (so lockfiles, JSON fixtures, Markdown and SVG never count) and it is not built, vendored or generated output.
 */
export const isWrittenCode = (path: string, known: ReadonlySet<string>): boolean =>
  languageOfFile(path, known) !== null && !GENERATED.some((pattern) => pattern.test(path))
