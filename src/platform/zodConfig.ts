import { z } from 'zod'

// Strict CSP (no 'unsafe-eval'): stop zod probing `new Function`, which reports a violation.
// Must be imported before any module that defines a schema.
z.config({ jitless: true })
