import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isProgramming, isWrittenCode, languageOfFile, repoMix } from '../src/wrapped/languages.js'
import { repo } from './fixtures.js'

const known = new Set(['TypeScript', 'C++', 'Dockerfile', 'Blade', 'PHP', 'PLpgSQL'])

test('extensions map only to languages GitHub found in the repo', () => {
  assert.equal(languageOfFile('src/app.tsx', known), 'TypeScript')
  assert.equal(languageOfFile('include/x.h', known), 'C++')
  assert.equal(languageOfFile('docker/Dockerfile', known), 'Dockerfile')
  assert.equal(languageOfFile('views/home.blade.php', known), 'Blade')
  assert.equal(languageOfFile('api/index.php', known), 'PHP')
  assert.equal(languageOfFile('db/001.sql', known), 'PLpgSQL')
  assert.equal(languageOfFile('main.go', known), null)
  assert.equal(languageOfFile('package-lock.json', known), null)
  assert.equal(languageOfFile('.env', known), null)
})

test('repoMix uses touched files and falls back to byte share', () => {
  const mixed = repo('me/x', false, [['TypeScript', 50], ['PHP', 50]])
  assert.deepEqual([...repoMix(mixed, ['a.ts', 'b.ts', 'c.php', 'd.md'])], [['TypeScript', 2 / 3], ['PHP', 1 / 3]])
  assert.deepEqual([...repoMix(mixed, ['notes.md'])], [['TypeScript', 0.5], ['PHP', 0.5]])
  assert.deepEqual([...repoMix(repo('me/empty', false, []))], [])
})

test('only written code counts toward lines', () => {
  const ts = new Set(['TypeScript', 'JavaScript', 'CSS'])
  assert.equal(isWrittenCode('src/forms/SaleForm.tsx', ts), true)
  assert.equal(isWrittenCode('package-lock.json', ts), false)
  assert.equal(isWrittenCode('apps/dashboard/pnpm-lock.yaml', ts), false)
  assert.equal(isWrittenCode('docs/api.md', ts), false)
  assert.equal(isWrittenCode('tests/fixtures/scenario.json', ts), false)
  assert.equal(isWrittenCode('dist/bundle.js', ts), false)
  assert.equal(isWrittenCode('public/vendor/chart.min.js', ts), false)
  assert.equal(isWrittenCode('src/__snapshots__/form.test.tsx.snap', ts), false)
  assert.equal(isWrittenCode('src/gql/__generated__/types.ts', ts), false)
  assert.equal(isWrittenCode('main.go', ts), false)
})

test('HTML, CSS, templates and build config are not ranked as languages', () => {
  assert.equal(isProgramming('HTML'), false)
  assert.equal(isProgramming('CSS'), false)
  assert.equal(isProgramming('SCSS'), false)
  assert.equal(isProgramming('Blade'), false)
  assert.equal(isProgramming('Dockerfile'), false)
  assert.equal(isProgramming('HCL'), false)
  assert.equal(isProgramming('Makefile'), false)
  assert.equal(isProgramming('TypeScript'), true)
  assert.equal(isProgramming('Vue'), true)
  const site = repo('me/site', false, [['HTML', 800], ['CSS', 150], ['JavaScript', 50]])
  assert.deepEqual([...repoMix(site, ['index.html', 'styles.css', 'app.js'])], [['JavaScript', 1]])
  assert.deepEqual([...repoMix(site, ['README.md'])], [['JavaScript', 1]])
  assert.deepEqual([...repoMix(repo('me/landing', false, [['HTML', 1], ['CSS', 1]]))], [])
})

test('an infrastructure repo with Terraform and a Dockerfile ranks only its scripts', () => {
  const infra = repo('me/infra', false, [['HCL', 900], ['Dockerfile', 50], ['Shell', 50]])
  assert.deepEqual([...repoMix(infra, ['main.tf', 'Dockerfile', 'deploy.sh'])], [['Shell', 1]])
  assert.deepEqual([...repoMix(repo('me/tf', false, [['HCL', 1]]))], [])
})
