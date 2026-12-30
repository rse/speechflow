/*
**  SpeechFlow - Speech Processing Flow Graph
**  Copyright (c) 2024-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  standard dependencies  */
import Stream                  from "node:stream"

/*  external dependencies  */
import { DateTime, Duration }  from "luxon"
import * as CBOR               from "cbor2"

/*  internal dependencies  */
import SpeechFlowNode, { SpeechFlowChunk } from "./speechflow-node"
import * as util               from "./speechflow-util"

/*  create a Duplex/Transform stream which has
    object-mode        on Writable side and
    buffer/string-mode on Readable side  */
export function createTransformStreamForWritableSide (
    type: "text" | "audio",
    readableHighWaterMark?: number
) {
    return new Stream.Transform({
        writableObjectMode:    true,
        readableObjectMode:    false,
        writableHighWaterMark: 1,
        readableHighWaterMark: readableHighWaterMark ?? (type === "audio" ? 19200 /* 400ms */ : 65536 /* 64KB */),
        decodeStrings:         false,
        transform (chunk: SpeechFlowChunk, encoding, callback) {
            this.push(chunk.payload)
            callback()
        }
    })
}

/*  create a Transform stream which converts the text payload of all non-empty chunks  */
export function createTransformStreamForText (
    convert: (text: string, chunk: SpeechFlowChunk) => string | Promise<string>
) {
    return new Stream.Transform({
        readableObjectMode: true,
        writableObjectMode: true,
        decodeStrings:      false,
        highWaterMark:      1,
        transform (chunk: SpeechFlowChunk, encoding, callback) {
            if (Buffer.isBuffer(chunk.payload))
                callback(new Error("invalid chunk payload type"))
            else if (chunk.payload === "") {
                this.push(chunk)
                callback()
            }
            else {
                Promise.resolve(chunk.payload).then((text) => convert(text, chunk)).then((payload) => {
                    const chunkNew = chunk.clone()
                    chunkNew.payload = payload
                    this.push(chunkNew)
                    callback()
                }).catch((error: unknown) => {
                    callback(util.ensureError(error))
                })
            }
        }
    })
}

/*  ensure a chunk is of a certain type and format  */
export function ensureStreamChunk (type: "audio" | "text", chunk: SpeechFlowChunk | Buffer | string) {
    if (chunk instanceof SpeechFlowChunk) {
        if (chunk.type !== type)
            throw new Error(`invalid payload chunk (expected ${type} type, received ${chunk.type} type)`)
    }
    else {
        if (type === "text" && Buffer.isBuffer(chunk))
            chunk = chunk.toString("utf8")
        else if (type === "audio" && !Buffer.isBuffer(chunk))
            chunk = Buffer.from(chunk)
    }
    return chunk
}

/*  create a Duplex/Transform stream which has
    buffer/string-mode on Writable side and
    object-mode        on Readable side  */
export function createTransformStreamForReadableSide (
    type: "text" | "audio",
    getTimeZero: () => DateTime,
    writableHighWaterMark?: number,
    sampleRate?: number,
    bitDepth?: number,
    channels?: number
) {
    return new Stream.Transform({
        writableObjectMode:    false,
        readableObjectMode:    true,
        writableHighWaterMark: writableHighWaterMark ?? (type === "audio" ? 19200 /* 400ms */ : 65536 /* 64KB */),
        readableHighWaterMark: 1,
        decodeStrings:         false,
        transform (chunk: Buffer | string, encoding, callback) {
            const payload = ensureStreamChunk(type, chunk) as Buffer | string
            const timeZero = getTimeZero()
            const start = DateTime.now().diff(timeZero)
            let end = start
            if (type === "audio") {
                const duration = util.audioBufferDuration(payload as Buffer,
                    sampleRate, bitDepth, channels)
                end = start.plus(duration * 1000)
            }
            const obj = new SpeechFlowChunk(start, end, "final", type, payload)
            this.push(obj)
            callback()
        }
    })
}

/*  create a Transform stream which converts text chunks into audio chunks
    with the help of a text-to-speech operation  */
export function createTransformStreamForTextToSpeech (
    node:         SpeechFlowNode,
    name:         string,
    isClosing:    () => boolean,
    textToSpeech: (text: string) => Promise<Buffer>,
    timeoutMs     = 60 * 1000
) {
    return new Stream.Transform({
        writableObjectMode: true,
        readableObjectMode: true,
        decodeStrings:      false,
        highWaterMark:      1,
        transform (chunk: SpeechFlowChunk, encoding, callback) {
            if (isClosing())
                callback(new Error("stream already destroyed"))
            else if (Buffer.isBuffer(chunk.payload))
                callback(new Error("invalid chunk payload type"))
            else if (chunk.payload.trim() === "")
                callback()
            else {
                const ac = new AbortController()
                Promise.race([
                    textToSpeech(chunk.payload),
                    util.timeout(timeoutMs, "timeout", ac.signal)
                ]).finally(() => {
                    ac.abort()
                }).then((buffer) => {
                    if (isClosing()) {
                        callback(new Error("stream destroyed during processing"))
                        return
                    }
                    node.log("info", `${name}: forwarding audio (buffer length: ${buffer.byteLength})`)

                    /*  calculate actual audio duration from PCM buffer size  */
                    const durationMs = util.audioBufferDuration(buffer,
                        node.config.audioSampleRate, node.config.audioBitDepth) * 1000

                    /*  create new chunk with recalculated timestamps  */
                    const chunkNew = chunk.clone()
                    chunkNew.type         = "audio"
                    chunkNew.payload      = buffer
                    chunkNew.timestampEnd = chunkNew.timestampStart.plus(durationMs)
                    this.push(chunkNew)
                    callback()
                }).catch((error: unknown) => {
                    callback(util.ensureError(error, `${name} processing failed`))
                })
            }
        }
    })
}

/*  type of a serialized SpeechFlow chunk  */
type SpeechFlowChunkSerialized = {
    timestampStart: number,
    timestampEnd:   number,
    kind:           string,
    type:           string,
    payload:        Uint8Array,
    meta?:          Array<[ string, any ]>
}

/*  encode/serialize chunk of data  */
export function streamChunkEncode (chunk: SpeechFlowChunk) {
    let payload: Uint8Array
    if (Buffer.isBuffer(chunk.payload))
        payload = new Uint8Array(chunk.payload)
    else {
        const encoder = new TextEncoder()
        payload = encoder.encode(chunk.payload)
    }
    const data: SpeechFlowChunkSerialized = {
        timestampStart: chunk.timestampStart.toMillis(),
        timestampEnd:   chunk.timestampEnd.toMillis(),
        kind:           chunk.kind,
        type:           chunk.type,
        payload
    }
    if (chunk.meta.size > 0)
        data.meta = Array.from(chunk.meta.entries())
    return CBOR.encode(data)
}

/*  decode/unserialize chunk of data  */
export function streamChunkDecode (_data: Uint8Array) {
    let data: SpeechFlowChunkSerialized
    try {
        data = CBOR.decode<SpeechFlowChunkSerialized>(_data)
    }
    catch (err: unknown) {
        throw util.ensureError(err, "CBOR decoding failed")
    }
    if ((data.type !== "audio" && data.type !== "text")
        || (data.kind !== "intermediate" && data.kind !== "final")
        || !(data.payload instanceof Uint8Array))
        throw new Error("CBOR decoding failed: invalid chunk structure")
    let payload: Buffer | string
    if (data.type === "audio")
        payload = Buffer.from(data.payload)
    else
        payload = (new TextDecoder()).decode(data.payload)
    const chunk = new SpeechFlowChunk(
        Duration.fromMillis(data.timestampStart),
        Duration.fromMillis(data.timestampEnd),
        data.kind as "intermediate" | "final",
        data.type as "audio" | "text",
        payload,
        data.meta ? new Map(data.meta) : undefined
    )
    return chunk
}

/*  create the "final" and "read" methods for a Duplex stream reading from a chunk queue  */
export function createChunkQueueReader (
    queue: util.AsyncQueue<SpeechFlowChunk>,
    mode:  "r" | "w" | "rw",
    log:   (level: string, msg: string) => void
) {
    const reads = new util.PromiseSet<void>()
    return {
        async final (callback: (error?: Error | null) => void) {
            await reads.awaitAll()
            callback()
        },
        read (this: Stream.Duplex) {
            if (mode === "w") {
                log("error", "read operation on write-only node")
                this.push(null)
                return
            }
            if (queue.destroyed)
                return
            reads.add(queue.read().then((chunk) => {
                this.push(chunk, "binary")
            }).catch((err: Error) => {
                log("warning", `read on chunk queue operation failed: ${err}`)
                if (queue.destroyed)
                    this.push(null)
            }))
        }
    }
}

/*  utility class for wrapping a custom stream into a regular Transform stream  */
export class StreamWrapper extends Stream.Transform {
    private foreignStream: any
    private onData  = (chunk: any) => { this.push(chunk) }
    private onError = (err: Error) => { this.emit("error", err) }
    private onEnd   = ()           => { this.push(null) }
    constructor (foreignStream: any, options: Stream.TransformOptions = {}) {
        options.readableObjectMode = true
        options.writableObjectMode = true
        super(options)
        this.foreignStream = foreignStream
        if (typeof this.foreignStream.on === "function") {
            this.foreignStream.on("data",  this.onData)
            this.foreignStream.on("error", this.onError)
            this.foreignStream.on("end",   this.onEnd)
        }
    }
    _transform (chunk: any, encoding: BufferEncoding, callback: Stream.TransformCallback): void {
        if (this.destroyed) {
            callback(new Error("stream already destroyed"))
            return
        }
        try {
            if (typeof this.foreignStream.write === "function") {
                const canContinue = this.foreignStream.write(chunk)
                if (canContinue)
                    callback()
                else
                    this.foreignStream.once("drain", callback)
            }
            else
                throw new Error("foreign stream lacks write method")
        }
        catch (err: unknown) {
            callback(util.ensureError(err))
        }
    }
    _flush (callback: Stream.TransformCallback): void {
        if (this.destroyed) {
            callback(new Error("stream already destroyed"))
            return
        }
        try {
            if (typeof this.foreignStream.end === "function") {
                this.foreignStream.end()

                /*  wait for the foreign stream to finish flushing
                    before signaling completion of this Transform stream  */
                const ac = new AbortController()
                Promise.race([
                    new Promise<void>((resolve, reject) => {
                        if (typeof this.foreignStream.once === "function") {
                            this.foreignStream.once("finish", () => { resolve() })
                            this.foreignStream.once("error",  (err: Error) => { reject(err) })
                        }
                        else
                            resolve()
                    }),
                    util.timeout(5000, "foreign stream flush timeout", ac.signal)
                ]).finally(() => {
                    ac.abort()
                }).then(() => {
                    callback()
                }).catch(() => {
                    /*  ignore timeout -- stream will be destroyed anyway  */
                    callback()
                })
            }
            else
                callback()
        }
        catch (err: unknown) {
            callback(util.ensureError(err))
        }
    }
    _destroy (error: Error | null, callback: Stream.TransformCallback): void {
        if (typeof this.foreignStream.removeListener === "function") {
            this.foreignStream.removeListener("data",  this.onData)
            this.foreignStream.removeListener("error", this.onError)
            this.foreignStream.removeListener("end",   this.onEnd)
        }
        super._destroy(error, callback)
    }
}

/*  read next chunk from an asynchronous queue and push it onto a Duplex stream
    (where the queue is provided as null once the node is closing)  */
export function pushFromQueue (
    stream:   Stream.Duplex,
    reads:    util.PromiseSet<void>,
    getQueue: () => util.AsyncQueue<SpeechFlowChunk | null> | null,
    log:      (level: string, msg: string) => void
) {
    const queue = getQueue()
    if (queue === null) {
        stream.push(null)
        return
    }
    reads.add(queue.read().then((chunk) => {
        if (getQueue() === null)
            stream.push(null)
        else if (chunk === null) {
            log("info", "received EOF signal")
            stream.push(null)
        }
        else {
            log("debug", `received data (${chunk.payload.length} bytes)`)
            stream.push(chunk)
        }
    }).catch((error: unknown) => {
        if (getQueue() !== null)
            log("error", `queue read error: ${util.ensureError(error).message}`)
    }))
}

/*  helper function for destruction of a stream  */
export async function destroyStream (
    stream: Stream.Readable | Stream.Writable | Stream.Duplex | Stream.Transform
) {
    /*  signal the end for a writable stream  */
    if (stream instanceof Stream.Writable && !stream.writableEnded && !stream.destroyed) {
        const ac = new AbortController()
        await Promise.race([
            new Promise<void>((resolve) => {
                stream.end(() => { resolve() })
            }),
            util.timeout(5000, "stream end timeout", ac.signal)
        ]).finally(() => {
            ac.abort()
        }).catch(() => {
            /*  ignore timeout -- stream will be destroyed anyway  */
        })
    }

    /*  destroy the stream  */
    stream.destroy()
}
