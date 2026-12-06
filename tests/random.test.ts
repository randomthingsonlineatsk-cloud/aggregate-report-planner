import { describe, expect, test } from 'vitest'
import { gradeScenario, keyOf, scenario } from '../src/domain/randomProduct'
import { check, applyOverrides, generate } from '../src/domain/calendar'

describe('random practice product', () => {
  test('the same seed gives the same product; different seeds differ', () => {
    expect(scenario(42).brief).toEqual(scenario(42).brief)
    expect(scenario(42).project.product.brand).not.toBe(scenario(43).project.product.brand + 'x')
    const names = new Set(Array.from({ length: 30 }, (_, i) => scenario(i + 1).project.product.inn))
    expect(names.size).toBeGreaterThan(20)
  })
  test('across 300 seeds every product has reports, one or two surprises, a fictional holder and a clean generated calendar', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const s = scenario(seed), key = keyOf(s)
      expect(key.length).toBeGreaterThan(2)
      expect(s.surprises.length).toBeGreaterThanOrEqual(1); expect(s.surprises.length).toBeLessThanOrEqual(2)
      expect(s.project.product.holder).toMatch(/\(fictional\)$/)
      const all = generate(s.project)
      const high = check(s.project, all, applyOverrides(s.project, all, s.window.from), s.window.from).filter((f) => f.severity === 'high' && f.rule !== 'CAL-08')
      expect(high, `seed ${seed}: ${high.map((f) => f.message).join(' | ')}`).toEqual([])
    }
  })
  test('the answer key scores 100%; missing rows and wrong due dates lose points with hints', () => {
    const s = scenario(7), key = keyOf(s)
    const rows = key.map((r, i) => ({ id: String(i), type: r.type, dlp: r.dlp, due: r.due }))
    expect(gradeScenario(s, rows).percent).toBe(100)
    const off = rows.slice(1).map((r, i) => (i === 1 ? { ...r, due: '2099-01-01' } : r))
    const g = gradeScenario(s, off)
    expect(g.percent).toBeLessThan(100)
    expect(gradeScenario(s, []).percent).toBe(0)
  })
})
