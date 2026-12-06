import assert from 'node:assert/strict'
import test from 'node:test'

import seedData from '../lib/seed.json'
import { getSeedForTemplate } from './dataUtils'

/** Every reference a setup makes must resolve inside that same setup, or applying it is refused. */
function danglingReferences(seed: any) {
  const departments = new Set(seed.departments.map((item: any) => item.code))
  const facilities = new Set(seed.facilities.map((item: any) => item.slug))
  const providers = new Set(seed.providers.map((item: any) => item.onboardingKey))
  const types = new Set(seed.appointmentTypes.map((item: any) => item.slug))
  const patients = new Set(seed.patients.map((item: any) => item.patientKey))
  const appointments = new Set(seed.appointments.map((item: any) => item.appointmentNumber))
  const missing: string[] = []
  const need = (set: Set<unknown>, value: unknown, where: string) => { if (!set.has(value)) missing.push(`${where} -> ${String(value)}`) }
  for (const item of seed.facilities) for (const code of item.departmentCodes) need(departments, code, `facility ${item.slug} department`)
  for (const item of seed.providers) need(facilities, item.facilitySlug, `provider ${item.lastName} facility`)
  for (const item of seed.clinicians) { need(providers, item.providerKey, `clinician ${item.displayName} provider`); need(departments, item.departmentCode, `clinician ${item.displayName} department`) }
  for (const item of seed.appointmentTypes) for (const providerKey of item.providerKeys) need(providers, providerKey, `visit type ${item.slug} provider`)
  for (const item of seed.scheduleBlocks) { need(providers, item.providerKey, `hours ${item.label} provider`); need(facilities, item.facilitySlug, `hours ${item.label} facility`) }
  for (const item of seed.patients) need(facilities, item.facilitySlug, `patient ${item.lastName} facility`)
  for (const item of seed.appointments) { need(patients, item.patientKey, `${item.appointmentNumber} patient`); need(providers, item.providerKey, `${item.appointmentNumber} provider`); need(types, item.appointmentTypeSlug, `${item.appointmentNumber} visit type`); need(facilities, item.facilitySlug, `${item.appointmentNumber} facility`) }
  for (const item of [...seed.intakeForms, ...seed.messages]) { need(appointments, item.appointmentNumber, 'intake or message appointment'); need(patients, item.patientKey, 'intake or message patient') }
  return missing
}

for (const template of ['full', 'minimal', 'custom'] as const) {
  test(`${template} setup refers only to records it includes`, () => {
    const seed = getSeedForTemplate(template, seedData)
    assert.deepEqual(danglingReferences(seed), [])
    assert.ok(seed.appointmentTypes.length > 0 && seed.scheduleBlocks.length > 0, 'a setup must leave the practice bookable')
    for (const item of seed.appointmentTypes) assert.ok(item.providerKeys.length > 0, `${item.slug} needs a clinician`)
    for (const item of seed.facilities) assert.ok(item.departmentCodes.length > 0, `${item.slug} needs a department`)
  })
}

test('the basic setup is one clinician at one facility', () => {
  const seed = getSeedForTemplate('minimal', seedData)
  assert.deepEqual(seed.facilities.map((item: any) => [item.slug, item.departmentCodes]), [['northstar-downtown-clinic', ['PCP']]])
  assert.deepEqual(seed.appointmentTypes.map((item: any) => [item.slug, item.providerKeys]), [['new-patient-visit', ['provider-maya-patel']]])
})
