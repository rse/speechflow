/*
**  SpeechFlow - Speech Processing Flow Graph
**  Copyright (c) 2024-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  standard dependencies  */
import Stream                        from "node:stream"

/*  external dependencies  */
import FFmpeg                        from "@rse/ffmpeg"
import { Converter as FFmpegStream } from "ffmpeg-stream"

/*  internal dependencies  */
import SpeechFlowNode                from "./speechflow-node"
import * as util                     from "./speechflow-util"

/*  SpeechFlow node for FFmpeg  */
export default class SpeechFlowNodeA2AFFMPEG extends SpeechFlowNode {
    /*  declare official node name  */
    public static name = "a2a-ffmpeg"

    /*  internal state  */
    private ffmpegBinary = FFmpeg.supported ? FFmpeg.binary : "ffmpeg"
    private ffmpeg: FFmpegStream | null = null

    /*  construct node  */
    constructor (id: string, cfg: { [ id: string ]: any }, opts: { [ id: string ]: any }, args: any[]) {
        super(id, cfg, opts, args)

        /*  declare node configuration parameters  */
        this.configure({
            src: { type: "string", pos: 0, val: "pcm", match: /^(?:pcm|wav|mp3|opus)$/ },
            dst: { type: "string", pos: 1, val: "wav", match: /^(?:pcm|wav|mp3|opus)$/ }
        })

        /*  declare node input/output format  */
        this.input  = "audio"
        this.output = "audio"
    }

    /*  open node  */
    async open () {
        /*  sanity check situation  */
        if (this.params.src === this.params.dst)
            throw new Error("source and destination formats should not be the same")

        /*  instantiate FFmpeg sub-process  */
        this.ffmpeg = new FFmpegStream(this.ffmpegBinary)
        const streamInput = this.ffmpeg.createInputStream({
            /*  FFmpeg input options  */
            "fflags":          "nobuffer",
            "flags":           "low_delay",
            "probesize":       32,
            "analyzeduration": 0,
            ...(this.params.src === "pcm" ? {
                "f":           "s16le",
                "ar":          this.config.audioSampleRate,
                "ac":          this.config.audioChannels
            } : {}),
            ...(this.params.src === "wav" ? {
                "f":           "wav"
            } : {}),
            ...(this.params.src === "mp3" ? {
                "f":           "mp3"
            } : {}),
            ...(this.params.src === "opus" ? {
                "f":           "opus"
            } : {})
        })
        const streamOutput = this.ffmpeg.createOutputStream({
            /*  FFmpeg output options  */
            "flush_packets":   1,
            ...(this.params.dst === "pcm" ? {
                "c:a":         "pcm_s16le",
                "ar":          this.config.audioSampleRate,
                "ac":          this.config.audioChannels,
                "f":           "s16le"
            } : {}),
            ...(this.params.dst === "wav" ? {
                "f":           "wav"
            } : {}),
            ...(this.params.dst === "mp3" ? {
                "c:a":         "libmp3lame",
                "b:a":         "192k",
                "f":           "mp3"
            } : {}),
            ...(this.params.dst === "opus" ? {
                "c:a":         "libopus",
                "f":           "opus"
            } : {})
        })
        util.run("starting FFmpeg process", () => this.ffmpeg!.run()).catch((err: Error) => {
            /*  ignore errors caused by our own closing  */
            if (this.ffmpeg === null)
                return
            this.log("error", `FFmpeg process error: ${err.message}`)
            this.stream?.emit("error", err)
        })

        /*  establish a duplex stream and connect it to FFmpeg  */
        /*  NOTICE: the object form of Stream.Duplex.from() accepts Node streams at
            run-time, but @types/node types it for Web streams only, so we have to cast  */
        const ffmpegStream = Stream.Duplex.from({
            writable: streamInput,
            readable: streamOutput
        } as unknown as Parameters<typeof Stream.Duplex.from>[0])

        /*  wrap streams with conversions for chunk vs plain audio  */
        const wrapper1 = util.createTransformStreamForWritableSide("audio", 1)
        const wrapper2 = util.createTransformStreamForReadableSide("audio", () => this.timeZero, undefined,
            this.config.audioSampleRate, this.config.audioBitDepth, this.config.audioChannels)
        this.stream = Stream.compose(wrapper1, ffmpegStream, wrapper2)
    }

    /*  close node  */
    async close () {
        /*  shutdown FFmpeg  */
        if (this.ffmpeg !== null) {
            util.shield(() => { this.ffmpeg!.kill() })
            this.ffmpeg = null
        }

        /*  shutdown stream  */
        if (this.stream !== null) {
            await util.destroyStream(this.stream)
            this.stream = null
        }
    }
}

