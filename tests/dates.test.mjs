import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localDateInputValue } from '../src/dates.js'

test('localDateInputValue formats the local calendar date for date inputs', () => {
  assert.equal(localDateInputValue(new Date(2025, 0, 2, 12)), '2025-01-02')
  assert.equal(localDateInputValue(new Date(2025, 10, 9, 12)), '2025-11-09')
})
