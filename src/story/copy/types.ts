import type { ArchetypeId } from '../../wrapped/types'

export type TrailKind = 'issues' | 'pulls' | 'reviews'

export type Copy = {
  ui: {
    share: string
    rendering: string
    saved: string
    previous: string
    next: string
    language: string
    story: (index: number, total: number) => string
    tagline: string
    signIn: string
    signInPrivate: string
    consentPrivate: string
    consent: string
    star: string
    sound: string
    getYours: string
    download: string
    copyLink: string
    copied: string
    shareOn: (network: string) => string
    shareText: (year: number) => string
    making: string
    failed: string
    missing: (login: string) => string
  }
  intro: { title: (name: string, year: number) => string; line: (contributions: string, hidden: string | null) => string }
  first: { early: string; usual: string; title: (day: string, time: string) => string; caption: (year: number) => string; hidden: string }
  year: { eyebrow: string; title: (days: string) => string; caption: (day: string, contributions: string) => string }
  streak: { eyebrow: string; title: (days: string) => string; caption: (from: string, to: string) => string }
  month: { eyebrow: string; title: (month: string) => string; caption: (most: string, month: string, typical: string) => string }
  clock: {
    eyebrow: string
    title: (hour: string) => string
    night: (share: string) => string
    weekend: (share: string) => string
    steady: (days: string) => string
  }
  languages: {
    eyebrow: string
    dominant: (name: string) => string
    many: (total: string) => string
    dominantLine: (share: string, name: string, others: string) => string
    manyLine: (total: string) => string
    onlyLine: (name: string) => string
  }
  repos: {
    eyebrow: string
    title: (name: string) => string
    /** How a private repository is named, since its real name is never shown. */
    hidden: string
    /** A private repository in the ranking, told apart by its main language. */
    hiddenRow: (language: string | null) => string
    caption: (commits: string, repo: string, repos: string, everything: boolean) => string
    lines: (commits: string, added: string, removed: string) => string
    /** Caption when every commit went to one repository. */
    single: (commits: string, repo: string) => string
  }
  trail: { eyebrow: string; rows: Record<TrailKind, string>; title: (amount: string, kind: TrailKind) => string; caption: (everything: boolean) => string }
  orgs: {
    eyebrow: string
    single: (name: string) => string
    /** Title for one org in private mode, where orgs with a private membership are hidden and "all in" may be false. */
    with: (name: string) => string
    many: (total: string) => string
    caption: (name: string, everything: boolean) => string
  }
  external: {
    eyebrow: string
    title: (name: string) => string
    caption: (stars: string, repo: string) => string
    many: (pulls: string, repos: string) => string
    one: (pulls: number) => string
  }
  stars: {
    eyebrow: string
    gained: (stars: string, year: number) => string
    total: (stars: string) => string
    caption: (total: string) => string
    lead: (name: string, stars: string) => string
  }
  achievements: { eyebrow: string; title: (total: number) => string; shelf: (names: string) => string; highest: (name: string, tier: number) => string }
  archetype: {
    eyebrow: string
    titles: Record<ArchetypeId, string>
    starter: (repos: string, share: string) => string
    finisher: (share: string, repo: string) => string
    night: (share: string) => string
    weekender: (share: string) => string
    reviewer: (reviews: string) => string
    gardener: (days: string) => string
  }
}
