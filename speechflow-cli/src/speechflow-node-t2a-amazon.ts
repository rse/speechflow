/*
**  SpeechFlow - Speech Processing Flow Graph
**  Copyright (c) 2024-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  external dependencies  */
import { getStreamAsBuffer } from "get-stream"
import SpeexResampler        from "speex-resampler"
import {
    PollyClient, SynthesizeSpeechCommand,
    Engine, VoiceId, LanguageCode, TextType
} from "@aws-sdk/client-polly"

/*  internal dependencies  */
import SpeechFlowNode from "./speechflow-node"
import * as util      from "./speechflow-util"

/*  SpeechFlow node for Amazon Polly text-to-speech conversion  */
export default class SpeechFlowNodeT2AAmazon extends SpeechFlowNode {
    /*  declare official node name  */
    public static name = "t2a-amazon"

    /*  internal state  */
    private client:    PollyClient    | null = null
    private resampler: SpeexResampler | null = null
    private closing                          = false

    /*  construct node  */
    constructor (id: string, cfg: { [ id: string ]: any }, opts: { [ id: string ]: any }, args: any[]) {
        super(id, cfg, opts, args)

        /*  declare node configuration parameters  */
        this.configure({
            key:        { type: "string", val: process.env.SPEECHFLOW_AMAZON_KEY },
            secKey:     { type: "string", val: process.env.SPEECHFLOW_AMAZON_KEY_SEC },
            region:     { type: "string", val: "eu-central-1" },
            voice:      { type: "string", val: "Amy", pos: 0, match: /^(?:Amy|Danielle|Joanna|Matthew|Ruth|Stephen|Vicki|Daniel)$/ },
            language:   { type: "string", val: "en",  pos: 1, match: /^(?:de|en)$/ }
        })

        /*  sanity check parameters  */
        if (!this.params.key)
            throw new Error("AWS Access Key not configured")
        if (!this.params.secKey)
            throw new Error("AWS Secret Access Key not configured")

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

        /*  establish AWS Polly connection  */
        this.client = new PollyClient({
            region: this.params.region,
            credentials: {
                accessKeyId:     this.params.key,
                secretAccessKey: this.params.secKey
            }
        })

        /*  list of voices  */
        const voices = {
            "Amy":      { language: "en", languageCode: "en-GB", engine: "generative" },
            "Danielle": { language: "en", languageCode: "en-US", engine: "generative" },
            "Joanna":   { language: "en", languageCode: "en-US", engine: "generative" },
            "Matthew":  { language: "en", languageCode: "en-US", engine: "generative" },
            "Ruth":     { language: "en", languageCode: "en-US", engine: "generative" },
            "Stephen":  { language: "en", languageCode: "en-US", engine: "generative" },
            "Vicki":    { language: "de", languageCode: "de-DE", engine: "generative" },
            "Daniel":   { language: "de", languageCode: "de-DE", engine: "generative" }
        }
        const voiceConfig = voices[this.params.voice as keyof typeof voices]
        if (voiceConfig === undefined)
            throw new Error("unsupported voice")
        if (voiceConfig.language !== this.params.language)
            throw new Error(`voice only supports language "${voiceConfig.language}"`)

        /*  perform text-to-speech operation with AWS Polly API  */
        const textToSpeech = async (text: string) => {
            this.log("debug", `AWS Polly: send text "${text}"`)
            const cmd = new SynthesizeSpeechCommand({
                LanguageCode: voiceConfig.languageCode as LanguageCode,
                Engine:       voiceConfig.engine as Engine,
                VoiceId:      this.params.voice as VoiceId,
                OutputFormat: "pcm",
                SampleRate:   "16000", /* maximum supported for PCM output */
                TextType:     "text" as TextType,
                Text:         text
            })
            const res = await this.client!.send(cmd)
            const stream = res.AudioStream as AsyncIterable<Uint8Array> | undefined
            if (stream === undefined)
                throw new Error("stream not returned")
            const buffer = await getStreamAsBuffer(stream)
            const bufferResampled = this.resampler!.processChunk(buffer)
            return bufferResampled
        }

        /*  establish resampler from AWS Polly's maximum 16kHz output
            (for PCM output) to our standard audio sample rate (48kHz)  */
        this.resampler = new SpeexResampler(1, 16000, this.config.audioSampleRate, 7)

        /*  create transform stream and connect it to the AWS Polly API  */
        this.stream = util.createTransformStreamForTextToSpeech(this, "AWS Polly",
            () => this.closing, textToSpeech)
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

        /*  destroy AWS Polly API  */
        if (this.client !== null) {
            this.client.destroy()
            this.client = null
        }
    }
}

