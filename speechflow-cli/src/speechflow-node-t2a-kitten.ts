/*
**  SpeechFlow - Speech Processing Flow Graph
**  Copyright (c) 2024-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  external dependencies  */
import { KittenTTS }  from "kitten-tts-js"
import SpeexResampler from "speex-resampler"

/*  internal dependencies  */
import SpeechFlowNode from "./speechflow-node"
import * as util      from "./speechflow-util"

/*  SpeechFlow node for Kitten text-to-speech conversion  */
export default class SpeechFlowNodeT2AKitten extends SpeechFlowNode {
    /*  declare official node name  */
    public static name = "t2a-kitten"

    /*  internal state  */
    private kitten:    KittenTTS      | null = null
    private resampler: SpeexResampler | null = null
    private closing                          = false

    /*  construct node  */
    constructor (id: string, cfg: { [ id: string ]: any }, opts: { [ id: string ]: any }, args: any[]) {
        super(id, cfg, opts, args)

        /*  declare node configuration parameters  */
        this.configure({
            model:    { type: "string", val: "KittenML/kitten-tts-nano-0.8", pos: 0, match: /^.+$/ },
            voice:    { type: "string", val: "Bruno",  pos: 1, match: /^(?:Bella|Jasper|Luna|Bruno|Rosie|Hugo|Kiki|Leo)$/ },
            speed:    { type: "number", val: 1.25,     pos: 2, match: (n: number) => n >= 0.5 && n <= 2.0 }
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

        /*  establish Kitten TTS  */
        this.kitten = await KittenTTS.from_pretrained(this.params.model)

        /*  establish resampler from Kitten's 24kHz
            output to our standard audio sample rate (48kHz)  */
        this.resampler = new SpeexResampler(1, 24000, this.config.audioSampleRate, 7)

        /*  perform text-to-speech operation with Kitten TTS API  */
        const text2speech = async (text: string) => {
            this.log("info", `Kitten TTS: input: "${text}"`)
            const audio = await this.kitten!.generate(text, {
                voice: this.params.voice,
                speed: this.params.speed
            })
            if (audio.sampling_rate !== 24000)
                throw new Error("expected 24kHz sampling rate in Kitten TTS output")

            /*  convert audio samples from PCM/F32/24kHz to PCM/I16/24kHz  */
            const buffer1 = util.convertF32ToBuf(audio.data)

            /*  resample audio samples from PCM/I16/24kHz to PCM/I16/48kHz  */
            if (this.resampler === null)
                throw new Error("resampler already destroyed")
            return this.resampler.processChunk(buffer1)
        }

        /*  create transform stream and connect it to the Kitten TTS API  */
        this.stream = util.createTransformStreamForTextToSpeech(this, "Kitten TTS",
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

        /*  destroy Kitten TTS API  */
        if (this.kitten !== null) {
            await this.kitten.release()
            this.kitten = null
        }
    }
}

