// Run from repo root: node --test tests/location-zone-label.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')

function load(fileName, modules = {}) {
  const { outputText, diagnostics } = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
    fileName, reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  })
  assert.deepEqual(diagnostics, [])
  const exports = {}
  Function('exports', 'require', outputText)(exports, id => {
    assert.ok(Object.hasOwn(modules, id), id)
    return modules[id]
  })
  return exports
}
const time = load('features/storefront/lib/facilityTime.ts')

// Inspect the actual directory JSX without connecting to any services.
async function labels(...zones) {
  const facilities = zones.map((timeZone, i) => ({ id: String(i), name: `Site ${i}`, timeZone, departments: [] }))
  const { LocationsPage } = load('features/storefront/screens/locations/LocationsPage.tsx', {
    'react/jsx-runtime': require('react/jsx-runtime'), 'next/link': { default: 'a' },
    '@/features/storefront/lib/facilityTime': time,
    '@/features/storefront/components/StorefrontShell': { StorefrontShell: 'main', EmergencyNotice: 'aside' },
    '@/features/storefront/components/Photo': { Photo: 'img' },
    '@/features/storefront/lib/data/booking': { getBookableAppointmentTypes: async () => [] },
    '@/features/storefront/lib/data/branding': { getHospitalBranding: async () => ({}) },
    '@/features/storefront/lib/data/directory': {
      getPublicCareDirectory: async () => ({ facilities }), facilityAddress: () => [], facilityKind: () => 'Clinic',
    },
    '@/features/lib/publicPhone': {},
  })
  const result = []
  function walk(node) {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!node?.props) return
    if (node.type === 'dd') result.push(node.props.children)
    walk(node.props.children)
  }
  walk(await LocationsPage())
  return result
}

for (const [zone, expected] of [
  ['Etc/GMT+5', 'GMT-05:00'], ['Etc/GMT-8', 'GMT+08:00'],
  ['Etc/GMT+12', 'GMT-12:00'], ['Etc/GMT-14', 'GMT+14:00'],
]) {
  test(`${zone} shows the visitor offset ${expected}`, async () => {
    assert.deepEqual(await labels(zone), [expected])
  })
}
test('mixed directory retains regional names, UTC and order, omits absent zones', async () => {
  assert.deepEqual(await labels('America/Chicago', null, 'Etc/GMT+3', '', 'UTC', 'Asia/Kolkata'), [
    time.formatTimeZoneLabel('America/Chicago'), 'GMT-03:00', time.formatTimeZoneLabel('UTC'), time.formatTimeZoneLabel('Asia/Kolkata'),
  ])
})
test('zero offsets do not acquire an inverted nonzero label', async () => {
  for (const value of await labels('Etc/GMT+0', 'Etc/GMT-0')) assert.match(value, /^GMT(?:[+-]00:00)?$/)
})
test('an unrecognized fixed-zone identifier is not displayed as an offset', async () => {
  assert.deepEqual(await labels('Etc/GMT+99'), ['Etc/GMT+99'])
})
