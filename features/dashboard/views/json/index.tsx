/**
 * JSON field view - Keystone implementation with Shadcn UI
 */

import React from 'react'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FieldContainer } from '@/components/ui/field-container'
import { FieldLabel } from '@/components/ui/field-label'
import { FieldDescription } from '@/components/ui/field-description'
import type {
  FieldController,
  FieldControllerConfig,
  FieldProps,
} from '../../types'

interface JSONFieldProps {
  field: {
    path: string
    label: string
    description?: string
  }
  value: string
  onChange?: (value: string) => void
  autoFocus?: boolean
  forceValidation?: boolean
}

interface CellProps {
  item: Record<string, any>
  field: any
  value?: any
}

/** Shapes staff fill in as named boxes instead of code. Field path -> the keys and their labels. */
const KNOWN_SHAPES: Record<string, Array<[string, string]>> = {
  insuranceSummary: [['payer', 'Insurance company'], ['memberId', 'Member ID']],
}

const humanize = (key: string) => key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^./, c => c.toUpperCase())

/** A flat object of words and numbers is shown as named boxes; anything else stays as text. */
function flatShape(path: string, value: string): Array<[string, string]> | null {
  let parsed: unknown = null
  if (value.trim()) {
    try { parsed = JSON.parse(value) } catch { return null }
  }
  if (parsed == null) return KNOWN_SHAPES[path] ?? null
  if (typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const entries = Object.entries(parsed as Record<string, unknown>)
  if (!entries.length || entries.some(([, v]) => v != null && typeof v !== 'string' && typeof v !== 'number')) return null
  const known = new Map(KNOWN_SHAPES[path] ?? [])
  return entries.map(([key]) => [key, known.get(key) ?? humanize(key)])
}

export function Field({
  field,
  value,
  onChange,
  autoFocus,
  forceValidation,
}: JSONFieldProps) {
  const isReadOnly = onChange === undefined
  const errorMessage = forceValidation ? 'Check this field: it could not be read.' : undefined
  const shape = flatShape(field.path, value)

  if (shape) {
    let current: Record<string, unknown> = {}
    try { current = value.trim() ? JSON.parse(value) : {} } catch { current = {} }
    const set = (key: string, next: string) => {
      const updated: Record<string, unknown> = { ...current, [key]: next }
      const empty = Object.values(updated).every(v => v == null || v === '')
      onChange?.(empty ? '' : JSON.stringify(updated, null, 2))
    }
    return (
      <FieldContainer>
        <FieldLabel>{field.label}</FieldLabel>
        {field.description && <FieldDescription>{field.description}</FieldDescription>}
        <div className="grid gap-3 sm:grid-cols-2">
          {shape.map(([key, label], index) => (
            <div key={key} className="grid gap-1">
              <Label htmlFor={`field-${field.path}-${key}`} className="text-xs text-muted-foreground">{label}</Label>
              <Input
                id={`field-${field.path}-${key}`}
                autoFocus={autoFocus && index === 0}
                readOnly={isReadOnly}
                value={current[key] == null ? '' : String(current[key])}
                onChange={(e) => set(key, e.target.value)}
              />
            </div>
          ))}
        </div>
        {errorMessage && <div className="text-sm text-red-600" role="alert">{errorMessage}</div>}
      </FieldContainer>
    )
  }

  return (
    <FieldContainer>
      <FieldLabel htmlFor={`field-${field.path}`} className={errorMessage ? "text-red-600" : ""}>
        {field.label}
      </FieldLabel>
      {field.description && (
        <FieldDescription>{field.description}</FieldDescription>
      )}
      <Textarea
        id={`field-${field.path}`}
        autoFocus={autoFocus}
        readOnly={isReadOnly}
        onChange={(e) => onChange?.(e.target.value)}
        value={value}
        className={`font-mono text-sm ${errorMessage ? 'border-red-500' : ''}`}
        rows={8}
      />
      {errorMessage && (
        <div className="text-sm text-red-600" role="alert">{errorMessage}</div>
      )}
    </FieldContainer>
  )
}

/** 'Insurance company: Blue Shield · Member ID: X' for a flat object; compact text otherwise. */
function readable(value: unknown, path = ''): string {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const known = new Map(KNOWN_SHAPES[path] ?? [])
    const parts = Object.entries(value as Record<string, unknown>).filter(([, v]) => v != null && typeof v !== 'object').map(([k, v]) => `${known.get(k) ?? humanize(k)}: ${v}`)
    if (parts.length === Object.keys(value as object).length) return parts.join(' · ')
  }
  return JSON.stringify(value)
}

export function Cell({ item, field, value }: CellProps) {
  const fieldValue = value ?? item[field.path]
  return (
    <div className="flex items-center gap-2">
      {fieldValue ? (
        <>
          <span className="text-sm font-mono text-muted-foreground truncate max-w-32">
            {readable(fieldValue, field.path)}
          </span>
        </>
      ) : (
        <span className="text-muted-foreground">—</span>
      )}
    </div>
  )
}

export function CardValue({ item, field }: CellProps) {
  const value = item[field.path]
  return (
    <div>
      <div className="text-sm font-medium">{field.label}</div>
      <div className="text-sm text-muted-foreground">{value ? readable(value, field.path) : '—'}</div>
    </div>
  )
}

type Config = FieldControllerConfig<{ defaultValue: any }>

export function controller(config: Config): FieldController<string> {
  return {
    path: config.path,
    label: config.label,
    description: config.description,
    graphqlSelection: config.path,
    defaultValue:
      config.fieldMeta?.defaultValue === null
        ? ''
        : JSON.stringify(config.fieldMeta?.defaultValue, null, 2),
    validate: value => {
      if (!value) return true
      try {
        JSON.parse(value)
        return true
      } catch (e) {
        return false
      }
    },
    deserialize: data => {
      const value = data[config.path]
      // null is equivalent to Prisma.DbNull, and we show that as an empty input
      if (value === null) return ''
      return JSON.stringify(value, null, 2)
    },
    serialize: value => {
      if (!value) return { [config.path]: null }
      try {
        return { [config.path]: JSON.parse(value) }
      } catch (e) {
        return { [config.path]: undefined }
      }
    },
  }
}

Cell.supportsLinkTo = false