/*
**  SpeechFlow - Speech Processing Flow Graph
**  Copyright (c) 2024-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  standard dependencies  */
import Stream              from "node:stream"

/*  external dependencies  */
import { say, sampleRate } from "kanti-tts"
import { Duration }        from "luxon"
import SpeexResampler      from "speex-resampler"

/*  internal dependencies  */
import SpeechFlowNode, { SpeechFlowChunk } from "./speechflow-node"
import * as util                           from "./speechflow-util"

/*  SpeechFlow node for Kanti text-to-speech conversion  */
export default class SpeechFlowNodeT2AKanti extends SpeechFlowNode {
    /*  declare official node name  */
    public static name = "t2a-kanti"

    /*  internal state  */
    private resampler: SpeexResampler | null = null
    private closing                          = false

    /*  construct node  */
    constructor (id: string, cfg: { [ id: string ]: any }, opts: { [ id: string ]: any }, args: any[]) {
        super(id, cfg, opts, args)

        /*  declare node configuration parameters  */
        this.configure({
            seed: { type: "number", val: 0x5EED1234, pos: 0, match: (n: number) => Number.isInteger(n) && n >= 0 && n <= 0xFFFFFFFF }
        })

        /*  declare node input/output format  */
        this.input  = "text"
        this.output = "audio"
    }

    /*  one-time status of node  */
    async status () {
        return {}
    }

    /*  open node  */
    async open () {
        /*  clear destruction flag  */
        this.closing = false

        /*  establish resampler from Kanti's 24Khz
            output to our standard audio sample rate (48KHz)  */
        this.resampler = new SpeexResampler(1, sampleRate,this.config.audioSampleRate, 7)

        /*  perform text-to-speech operation with Kanti TTS API  */
        const text2speech = async (text: string) => {
            this.log("info", `Kanti TTS: input: "${text}"`)
            const samples = await say(text, this.params.seed)

            /*  resample audio samples from PCM/I16/24Khz to PCM/I16/48KHz  */
            if (this.resampler === null)
                throw new Error("resampler already destroyed")
            return this.resampler.processChunk(
                Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength))
        }

        /*  create transform stream and connect it to the Kanti TTS API  */
        const self = this
        this.stream = new Stream.Transform({
            writableObjectMode: true,
            readableObjectMode: true,
            decodeStrings:      false,
            highWaterMark:      1,
            transform (chunk: SpeechFlowChunk, encoding, callback) {
                if (self.closing)
                    callback(new Error("stream already destroyed"))
                else if (Buffer.isBuffer(chunk.payload))
                    callback(new Error("invalid chunk payload type"))
                else if (chunk.payload.trim() === "")
                    callback()
                else {
                    let callbackCalled = false
                    let processTimeout: ReturnType<typeof setTimeout> | null = setTimeout(() => {
                        processTimeout = null
                        if (!callbackCalled) {
                            callbackCalled = true
                            callback(new Error("Kanti TTS timeout"))
                        }
                    }, 60 * 1000)
                    const clearProcessTimeout = () => {
                        if (processTimeout !== null) {
                            clearTimeout(processTimeout)
                            processTimeout = null
                        }
                    }
                    text2speech(chunk.payload).then((buffer) => {
                        clearProcessTimeout()
                        if (callbackCalled)
                            return
                        callbackCalled = true
                        if (self.closing) {
                            callback(new Error("stream destroyed during processing"))
                            return
                        }
                        self.log("info", `Kanti TTS: received audio (buffer length: ${buffer.byteLength})`)

                        /*  calculate actual audio duration from PCM buffer size  */
                        const durationMs = util.audioBufferDuration(buffer,
                            self.config.audioSampleRate, self.config.audioBitDepth) * 1000

                        /*  create new chunk with recalculated timestamps  */
                        const chunkNew        = chunk.clone()
                        chunkNew.type         = "audio"
                        chunkNew.payload      = buffer
                        chunkNew.timestampEnd = Duration.fromMillis(chunkNew.timestampStart.toMillis() + durationMs)
                        this.push(chunkNew)
                        callback()
                    }).catch((error: unknown) => {
                        clearProcessTimeout()
                        if (callbackCalled)
                            return
                        callbackCalled = true
                        callback(util.ensureError(error, "Kanti TTS processing failed"))
                    })
                }
            },
            final (callback) {
                callback()
            }
        })
    }

    /*  close node  */
    async close () {
        /*  indicate closing  */
        this.closing = true

        /*  shutdown stream  */
        if (this.stream !== null) {
            await util.destroyStream(this.stream)
            this.stream = null
        }

        /*  destroy resampler  */
        if (this.resampler !== null) {
            this.resampler.destroy()
            this.resampler = null
        }
    }
}

