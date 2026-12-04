import type { Copy } from './types'

export const es: Copy = {
  ui: {
    share: 'Compartir esta historia',
    rendering: 'Generando…',
    saved: 'Guardada',
    previous: 'Anterior',
    next: 'Siguiente',
    language: 'Idioma',
    story: (index, total) => `Historia ${index} de ${total}`,
    tagline: 'Tu año en GitHub.',
    signIn: 'Entrar con GitHub',
    signInPrivate: 'Incluir mis repos privados',
    consentPrivate: 'Pide a GitHub el permiso repo. Los repos privados solo suman a los conteos: sus nombres y commits nunca se muestran ni se guardan.',
    consent: 'Solo leemos tu actividad pública.',
    star: 'Danos una estrella en GitHub',
    sound: 'Música',
    getYours: 'Crea el tuyo',
    download: 'Descargar esta imagen',
    copyLink: 'Copiar enlace',
    copied: 'Enlace copiado',
    shareOn: (network) => `Compartir en ${network}`,
    shareText: (year) => `Mi ${year} en GitHub`,
    making: 'Leyendo tu año…',
    failed: 'Algo salió mal. Inténtalo de nuevo.',
    missing: (login) => `${login} todavía no tiene su historia.`,
  },
  intro: {
    title: (name, year) => `${name}, tu ${year} está listo para el merge`,
    line: (contributions, hidden) =>
      hidden
        ? `${contributions} contribuciones este año, el ${hidden} en privado. Esto es lo que dicen de ti.`
        : `${contributions} contribuciones este año. Esto es lo que dicen de ti.`,
  },
  first: {
    early: 'No esperaste a que amaneciera',
    usual: 'Empecemos por el principio',
    title: (day, time) => `${day}, ${time}`,
    caption: (year) => `Tu primer commit de ${year}.`,
    hidden: 'Fue en un repo privado.',
  },
  year: {
    eyebrow: 'Tu año, día por día',
    title: (days) => `${days} días con actividad`,
    caption: (day, contributions) => `Tu día más intenso fue el ${day}, con ${contributions} contribuciones.`,
  },
  streak: {
    eyebrow: 'Tu racha más larga',
    title: (days) => `${days} días seguidos`,
    caption: (from, to) => `Del ${from} al ${to} no faltaste ni un día.`,
  },
  month: {
    eyebrow: 'Tu mes más intenso',
    title: (month) => `${month} fue demasiado`,
    caption: (most, month, typical) => `${most} contribuciones en ${month}, frente a ${typical} en un mes normal.`,
  },
  clock: {
    eyebrow: 'Tu reloj de código',
    title: (hour) => `Tu hora pico: ${hour}`,
    night: (share) => `El ${share} de tus commits llegó entre las 22:00 y las 5:00. Dormir sigue siendo un issue abierto.`,
    weekend: (share) => `El ${share} de tus commits fue en fin de semana. El descanso es para los lunes.`,
    steady: (days) => `Tuviste actividad en ${days} días distintos, y esta fue tu hora.`,
  },
  languages: {
    eyebrow: 'Tus lenguajes principales',
    dominant: (name) => `${name} llevó la voz`,
    many: (total) => `Hablaste ${total} lenguajes`,
    dominantLine: (share, name, others) => `El ${share} de tus commits fue para ${name}. Los otros ${others} lenguajes se repartieron el resto.`,
    manyLine: (total) => `${total} lenguajes aparecieron en tus repos este año. Estos se llevaron casi todo.`,
    onlyLine: (name) => `Todos tus commits de este año fueron en ${name}.`,
  },
  repos: {
    eyebrow: 'A dónde fueron tus commits',
    title: (name) => `${name} fue el primero`,
    hidden: 'un repo privado',
    hiddenRow: (language) => (language ? `Privado · ${language}` : 'Privado'),
    caption: (commits, repo, repos, everything) =>
      `${commits} commits en ${repo}, de ${repos} repos ${everything ? '' : 'públicos '}en los que trabajaste.`,
    lines: (commits, added, removed) => `${commits} commits en total: +${added} y −${removed} líneas de código.`,
    single: (commits, repo) => `${commits} commits, todos en ${repo}.`,
  },
  trail: {
    eyebrow: 'Más allá de los commits',
    rows: { issues: 'Issues abiertos', pulls: 'Pull requests', reviews: 'Revisiones' },
    title: (amount, kind) => `${amount} ${{ issues: 'issues abiertos', pulls: 'pull requests', reviews: 'revisiones' }[kind]}`,
    caption: (everything) =>
      everything
        ? 'Todo lo que abriste, propusiste y revisaste este año, repos privados incluidos.'
        : 'Todo lo que abriste, propusiste y revisaste en repos públicos este año.',
  },
  orgs: {
    eyebrow: 'Con quién construiste',
    single: (name) => `Todo en ${name}`,
    with: (name) => `Construiste con ${name}`,
    many: (total) => `Estuviste en ${total} organizaciones`,
    caption: (name, everything) =>
      everything
        ? 'Solo aparecen las organizaciones donde tu membresía es pública.'
        : `${name} se llevó la mayor parte de tus commits, pull requests, issues y revisiones públicas.`,
  },
  external: {
    eyebrow: 'Fuera de tus propios repos',
    title: (name) => `${name} aceptó tu código`,
    caption: (stars, repo) => `${stars} estrellas en ${repo}, y una parte ya es tuya.`,
    many: (pulls, repos) => `Lograste ${pulls} pull requests en ${repos} proyectos que no son tuyos.`,
    one: (pulls) =>
      pulls === 1 ? 'Lograste un pull request en un proyecto que no es tuyo.' : `Lograste ${pulls} pull requests en un proyecto que no es tuyo.`,
  },
  stars: {
    eyebrow: 'La gente lo notó',
    gained: (stars, year) => `${stars} estrellas nuevas en ${year}`,
    total: (stars) => `${stars} estrellas y contando`,
    caption: (total) => `Los repos a tu nombre suman ${total} estrellas.`,
    lead: (name, stars) => `${name} va primero con ${stars}.`,
  },
  achievements: {
    eyebrow: 'Tu vitrina',
    title: (total) => (total === 1 ? '1 insignia en tu perfil' : `${total} insignias en tu perfil`),
    shelf: (names) => `${names}.`,
    highest: (name, tier) => `${name} es la más alta, en x${tier}.`,
  },
  archetype: {
    eyebrow: 'Tu arquetipo dev',
    titles: {
      starter: 'Iniciador en serie',
      finisher: 'El que termina',
      night: 'Turno de noche',
      weekender: 'De fin de semana',
      reviewer: 'El revisor',
      gardener: 'El jardinero',
    },
    starter: (repos, share) => `Trabajaste en ${repos} repos este año, y ninguno se llevó más del ${share} de ti.`,
    finisher: (share, repo) => `El ${share} de tus commits fue para ${repo}. Eliges una cosa y la terminas.`,
    night: (share) => `El ${share} de tus commits llegó entre las 22:00 y las 5:00. Las luces apagadas, la terminal no.`,
    weekender: (share) => `El ${share} de tus commits fue un sábado o un domingo. El descanso es para los lunes.`,
    reviewer: (reviews) => `Revisaste ${reviews} pull requests. Otros publican porque tú lees.`,
    gardener: (days) => `Tuviste actividad en ${days} días distintos. Un poco cada día, todo el año.`,
  },
}
