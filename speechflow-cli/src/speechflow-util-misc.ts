/*
**  SpeechFlow - Speech Processing Flow Graph
**  Copyright (c) 2024-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  standard dependencies  */
import { setTimeout as delay } from "node:timers/promises"

/*  external dependencies  */
import { DateTime, Duration } from "luxon"

/*  deep-clone a value while being aware of special class instances  */
export const deepClone = (value: any): any => {
    if (value === null || typeof value !== "object")
        return value
    else if (Buffer.isBuffer(value))
        return Buffer.from(value)
    else if (value instanceof Uint8Array)
        return new Uint8Array(value)
    else if (value instanceof Duration || value instanceof DateTime)
        return value /*  immutable  */
    else if (Array.isArray(value))
        return value.map((item) => deepClone(item))
    else if (value instanceof Map) {
        const result = new Map()
        for (const [ k, v ] of value)
            result.set(deepClone(k), deepClone(v))
        return result
    }
    else if (value instanceof Set) {
        const result = new Set()
        for (const v of value)
            result.add(deepClone(v))
        return result
    }
    else if (Object.getPrototypeOf(value) === Object.prototype) {
        const result: any = {}
        for (const key of Object.keys(value))
            result[key] = deepClone(value[key])
        return result
    }
    else
        return structuredClone(value)
}

/*  sleep: wait a duration of time and then resolve  */
export async function sleep (durationMs: number, signal?: AbortSignal): Promise<void> {
    await delay(durationMs, undefined, { signal, ref: false }).catch(() => {
        /*  intentionally resolve early on abort  */
    })
}

/*  timeout: wait a duration of time and then reject (or resolve early on abort)  */
export async function timeout (durationMs: number, info = "timeout", signal?: AbortSignal): Promise<never> {
    await sleep(durationMs, signal)
    if (signal?.aborted)
        return undefined as never
    throw new Error(info)
}

/*  await a promise, but reject after a duration of time  */
export async function withTimeout<T> (promise: Promise<T>, durationMs: number, info = "timeout"): Promise<T> {
    const ac = new AbortController()
    try {
        return await Promise.race([ promise, timeout(durationMs, info, ac.signal) ])
    }
    finally {
        ac.abort()
    }
}

