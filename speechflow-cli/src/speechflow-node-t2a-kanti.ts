/*
**  SpeechFlow - Speech Processing Flow Graph
**  Copyright (c) 2024-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  external dependencies  */
import { say, sampleRate } from "kanti-tts"
import SpeexResampler      from "speex-resampler"

/*  internal dependencies  */
import SpeechFlowNode from "./speechflow-node"
import * as util      from "./speechflow-util"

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

        /*  establish resampler from Kanti's 24kHz
            output to our standard audio sample rate (48kHz)  */
        this.resampler = new SpeexResampler(1, sampleRate, this.config.audioSampleRate, 7)

        /*  perform text-to-speech operation with Kanti TTS API  */
        const text2speech = async (text: string) => {
            this.log("info", `Kanti TTS: input: "${text}"`)
            const samples = await say(text, this.params.seed)

            /*  resample audio samples from PCM/I16/24kHz to PCM/I16/48kHz  */
            if (this.resampler === null)
                throw new Error("resampler already destroyed")
            return this.resampler.processChunk(
                Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength))
        }

        /*  create transform stream and connect it to the Kanti TTS API  */
        this.stream = util.createTransformStreamForTextToSpeech(this, "Kanti TTS",
            () => this.closing, text2speech)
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

