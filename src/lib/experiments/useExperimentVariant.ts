"use client"

import { useEffect, useState } from "react"
import { readClientVariant, subscribeToFlags } from "./clientFlag"

/**
 * The visitor's variant for a flag, or null (control).
 *
 * Starts as null on the server and on the first client render so hydration
 * matches, then reads the QA override and the flags PostHog holds, and again
 * whenever PostHog (re)loads them. Never sends an event: exposure is a separate
 * call, made where the visitor actually sees the change.
 */
export function useExperimentVariant<V extends string>(flag: string, isVariant: (v: unknown) => v is V): V | null {
  const [variant, setVariant] = useState<V | null>(null)

  useEffect(() => {
    const read = () => setVariant(readClientVariant(flag, isVariant))
    read()
    return subscribeToFlags(read)
  }, [flag, isVariant])

  return variant
}
