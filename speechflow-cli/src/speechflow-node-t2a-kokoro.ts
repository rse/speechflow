/*
**  SpeechFlow - Speech Processing Flow Graph
**  Copyright (c) 2024-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  external dependencies  */
import { KokoroTTS }  from "kokoro-js"
import SpeexResampler from "speex-resampler"

/*  internal dependencies  */
import SpeechFlowNode from "./speechflow-node"
import * as util      from "./speechflow-util"

/*  SpeechFlow node for Kokoro text-to-speech conversion  */
export default class SpeechFlowNodeT2AKokoro extends SpeechFlowNode {
    /*  declare official node name  */
    public static name = "t2a-kokoro"

    /*  internal state  */
    private kokoro:    KokoroTTS      | null = null
    private resampler: SpeexResampler | null = null
    private closing                          = false

    /*  construct node  */
    constructor (id: string, cfg: { [ id: string ]: any }, opts: { [ id: string ]: any }, args: any[]) {
        super(id, cfg, opts, args)

        /*  declare node configuration parameters  */
        this.configure({
            voice:    { type: "string", val: "Aoede", pos: 0, match: /^(?:Aoede|Heart|Puck|Fenrir)$/ },
            language: { type: "string", val: "en",    pos: 1, match: /^(?:en)$/ },
            speed:    { type: "number", val: 1.25,    pos: 2, match: (n: number) => n >= 1.0 && n <= 1.30 }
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

        /*  establish Kokoro  */
        const model = "onnx-community/Kokoro-82M-v1.0-ONNX"
        const progressState = new Map<string, number>()
        const progressCallback = (progress: any) => {
            let artifact = model
            if (typeof progress.file === "string")
                artifact += `:${progress.file}`
            let percent = 0
            if (typeof progress.loaded === "number" && typeof progress.total === "number")
                percent = (progress.loaded / progress.total) * 100
            else if (typeof progress.progress === "number")
                percent = progress.progress
            if (percent > 0)
                progressState.set(artifact, percent)
        }
        const interval = setInterval(() => {
            for (const [ artifact, percent ] of progressState) {
                this.log("info", `downloaded ${percent.toFixed(2)}% of artifact "${artifact}"`)
                if (percent >= 100.0)
                    progressState.delete(artifact)
            }
        }, 1000)
        this.kokoro = await KokoroTTS.from_pretrained(model, {
            dtype: "q4f16",
            progress_callback: progressCallback
        }).finally(() => {
            clearInterval(interval)
        })

        /*  establish resampler from Kokoro's maximum 24kHz
            output to our standard audio sample rate (48kHz)  */
        this.resampler = new SpeexResampler(1, 24000, this.config.audioSampleRate, 7)

        /*  determine voice for text-to-speech operation  */
        const voices = {
            "Aoede":  "af_aoede",
            "Heart":  "af_heart",
            "Puck":   "am_puck",
            "Fenrir": "am_fenrir"
        } as const
        const voice = voices[this.params.voice as keyof typeof voices]
        if (voice === undefined)
            throw new Error(`invalid Kokoro voice "${this.params.voice}"`)

        /*  perform text-to-speech operation with Kokoro API  */
        const text2speech = async (text: string) => {
            this.log("info", `Kokoro: input: "${text}"`)
            const audio = await this.kokoro!.generate(text, {
                speed: this.params.speed,
                voice
            })
            if (audio.sampling_rate !== 24000)
                throw new Error("expected 24kHz sampling rate in Kokoro output")

            /*  convert audio samples from PCM/F32/24kHz to PCM/I16/24kHz  */
            const buffer1 = util.convertF32ToBuf(audio.audio)

            /*  resample audio samples from PCM/I16/24kHz to PCM/I16/48kHz  */
            return this.resampler!.processChunk(buffer1)
        }

        /*  create transform stream and connect it to the Kokoro API  */
        this.stream = util.createTransformStreamForTextToSpeech(this, "Kokoro",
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

        /*  destroy Kokoro API  */
        if (this.kokoro !== null) {
            await this.kokoro.model.dispose()
            this.kokoro = null
        }
    }
}

