/*
**  SpeechFlow - Speech Processing Flow Graph
**  Copyright (c) 2024-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  standard dependencies  */
import path            from "node:path"
import http            from "node:http"

/*  external dependencies  */
import * as HAPI       from "@hapi/hapi"
import Inert           from "@hapi/inert"
import WebSocket       from "ws"
import HAPIWebSocket   from "hapi-plugin-websocket"
import HAPIHeader      from "hapi-plugin-header"
import OSC             from "osc-js"
import * as arktype    from "arktype"
import CLIio           from "cli-io"

/*  internal dependencies  */
import * as util       from "./speechflow-util"
import { CLIOptions }  from "./speechflow-main-cli"
import { NodeGraph }   from "./speechflow-main-graph"
import pkg             from "../../package.json"

/*  internal helper type definitions  */
type WSPeerInfo = {
    ctx:  Record<string, any>
    ws:   WebSocket
    req:  http.IncomingMessage
}

/*  Application Programming Interface (API) server management class  */
export class APIServer {
    /*  internal state  */
    private wsPeers                                                 = new Map<string, WSPeerInfo>()
    private hapi:    HAPI.Server                             | null = null
    private sendOSC: ((url: string, ...args: any[]) => void) | null = null
    private graph:   NodeGraph                                | null = null

    /*  creation  */
    constructor (
        private cli: CLIio
    ) {}

    /*  external request structure  */
    private requestValidator = arktype.type({
        request: "string",
        node:    "string",
        args:    "unknown[]"
    })

    /*  forward external request to target node in graph  */
    private async consumeExternalRequest (graph: NodeGraph, _req: unknown) {
        const req = this.requestValidator(_req)
        if (req instanceof arktype.type.errors)
            throw new TypeError(`invalid request: ${req.summary}`)
        if (req.request !== "COMMAND")
            throw new Error("invalid external request (command expected)")
        const name = req.node
        const argList = req.args.map((arg) => {
            if (typeof arg !== "string")
                return arg
            else if (arg === "true" || arg === "false")
                return (arg === "true")
            else if (arg.match(/^\d+$/))
                return Number.parseInt(arg, 10)
            else
                return arg
        })
        const foundNode = graph.findGraphNode(name)
        if (foundNode === undefined) {
            this.cli.log("warning", `external request failed: no such node <${name}>`)
            throw new Error(`external request failed: no such node <${name}>`)
        }
        else {
            await util.withTimeout(foundNode.receiveRequest(argList), 10 * 1000).catch((err: Error) => {
                this.cli.log("warning", `external request to node <${name}> failed: ${err.message}`)
                throw err
            })
        }
    }

    /*  broadcast message to all connected WebSocket peers  */
    private broadcast (response: string, node: string, args: unknown[]): void {
        const data = JSON.stringify({ response, node, args })
        for (const [ peer, info ] of this.wsPeers.entries()) {
            this.cli.log("debug", `HAPI: remote peer ${peer}: send ${data}`)
            if (info.ws.readyState === WebSocket.OPEN)
                info.ws.send(data, (err) => {
                    if (err)
                        this.cli.log("warning", `HAPI: remote peer ${peer}: send failed: ${err.message}`)
                })
        }
    }

    /*  start API server service  */
    async start (args: CLIOptions, graph: NodeGraph): Promise<void> {
        /*  remember graph for later cleanup  */
        this.graph = graph

        /*  establish REST/WebSocket API  */
        this.hapi = new HAPI.Server({
            address: args.a,
            port:    args.p
        })
        await this.hapi.register({ plugin: Inert })
        await this.hapi.register({ plugin: HAPIHeader, options: { Server: `${pkg.name}/${pkg.version}` } })
        await this.hapi.register({ plugin: HAPIWebSocket })
        this.setupLogging(this.hapi)
        this.setupRoutes(this.hapi, args, graph)

        /*  start up REST/WebSockets service  */
        await this.hapi.start()
        this.cli.log("info", `HAPI: started REST/WebSocket network service: http://${args.a}:${args.p}`)

        /*  hook into the graph nodes  */
        this.setupNodeHooks(args, graph)
    }

    /*  setup logging of HAPI events  */
    private setupLogging (hapi: HAPI.Server): void {
        hapi.events.on("response", (request: HAPI.Request) => {
            let protocol = `HTTP/${request.raw.req.httpVersion}`
            const ws = request.websocket()
            if (ws.mode === "websocket") {
                const wsVersion = (ws.ws as any).protocolVersion ??
                    request.headers["sec-websocket-version"] ?? "13?"
                protocol = `WebSocket/${wsVersion}+${protocol}`
            }
            const msg =
                "remote="   + request.info.remoteAddress + ", " +
                "method="   + request.method.toUpperCase() + ", " +
                "url="      + request.url.pathname + ", " +
                "protocol=" + protocol + ", " +
                "response=" + ("statusCode" in request.response ? request.response.statusCode : "<unknown>")
            this.cli.log("info", `HAPI: request: ${msg}`)
        })
        hapi.events.on({ name: "request", channels: [ "error" ] }, (_request: HAPI.Request, event: HAPI.RequestEvent, _tags: { [key: string]: true }) => {
            if (event.error instanceof Error)
                this.cli.log("error", `HAPI: request-error: ${event.error.message}`)
            else
                this.cli.log("error", `HAPI: request-error: ${event.error}`)
        })
        hapi.events.on("log", (event: HAPI.LogEvent, tags: { [key: string]: true }) => {
            if (tags.error) {
                const err = event.error
                if (err instanceof Error)
                    this.cli.log("error", `HAPI: log: ${err.message}`)
                else
                    this.cli.log("error", `HAPI: log: ${err}`)
            }
        })
    }

    /*  setup REST/WebSocket API endpoints  */
    private setupRoutes (hapi: HAPI.Server, args: CLIOptions, graph: NodeGraph): void {
        hapi.route({
            method: "GET",
            path: "/{param*}",
            handler: {
                directory: {
                    path: path.join(__dirname, "../../speechflow-ui-db/dst"),
                    redirectToSlash: true,
                    index: true
                }
            }
        })
        hapi.route({
            method: "GET",
            path:   "/api/dashboard",
            handler: (request: HAPI.Request, h: HAPI.ResponseToolkit) => {
                const config: { type: string, id: string, name: string }[] = []
                if (args.d === "")
                    return h.response(config).code(200)
                for (const block of args.d.split(",")) {
                    const parts = block.split(":")
                    if (parts.length !== 3)
                        continue
                    const [ type, id, name ] = parts
                    config.push({ type, id, name })
                }
                return h.response(config).code(200)
            }
        })
        hapi.route({
            method: "GET",
            path:   "/api/{req}/{node}/{params*}",
            handler: (request: HAPI.Request, h: HAPI.ResponseToolkit) => {
                const peer = request.info.remoteAddress
                const params = request.params.params as string ?? ""
                if (params.length > 1000)
                    return h.response({ response: "ERROR", data: "parameters too long" }).code(400)
                const req = {
                    request: request.params.req,
                    node:    request.params.node,
                    args:    params.split("/").filter((seg) => seg !== "")
                }
                this.cli.log("info", `HAPI: peer ${peer}: GET: ${JSON.stringify(req)}`)
                return this.consumeExternalRequest(graph, req)
                    .then(()     => h.response({ response: "OK" }).code(200))
                    .catch((error: unknown) => h.response({ response: "ERROR", data: util.ensureError(error).message }).code(417))
            }
        })
        hapi.route({
            method: "POST",
            path:   "/api",
            options: {
                payload: {
                    output:   "data",
                    parse:    true,
                    allow:    "application/json",
                    maxBytes: 1 * 1024 * 1024
                },
                plugins: {
                    websocket: {
                        autoping: 30 * 1000,
                        connect: ({ ctx, ws, req }) => {
                            const peer = `${req.socket.remoteAddress}:${req.socket.remotePort}`
                            ctx.peer = peer
                            this.wsPeers.set(peer, { ctx, ws, req })
                            this.cli.log("info", `HAPI: WebSocket: connect: peer ${peer}`)
                        },
                        disconnect: ({ ctx, ws }) => {
                            const peer = ctx.peer
                            this.wsPeers.delete(peer)
                            ws.removeAllListeners()
                            if (ws.readyState === WebSocket.OPEN)
                                ws.close()
                            this.cli.log("info", `HAPI: WebSocket: disconnect: peer ${peer}`)
                        }
                    }
                }
            },
            handler: (request: HAPI.Request, h: HAPI.ResponseToolkit) => {
                /*  on WebSocket message transfer  */
                const peer = request.info.remoteAddress
                const req = this.requestValidator(request.payload)
                if (req instanceof arktype.type.errors)
                    return h.response({ response: "ERROR", data: `invalid request: ${req.summary}` }).code(417)
                this.cli.log("info", `HAPI: peer ${peer}: POST: ${JSON.stringify(req)}`)
                return this.consumeExternalRequest(graph, req)
                    .then(()     => h.response({ response: "OK" }).code(200))
                    .catch((error: unknown) => h.response({ response: "ERROR", data: util.ensureError(error).message }).code(417))
            }
        })
    }

    /*  setup response, OSC and dashboard hooks of graph nodes  */
    private setupNodeHooks (args: CLIOptions, graph: NodeGraph): void {
        /*  hook for sendResponse method of nodes  */
        for (const node of graph.getGraphNodes()) {
            node.on("send-response", (argList: any[]) => {
                this.broadcast("NOTIFY", node.id, argList)
            })
        }

        /*  establish Open State Control (OSC) event emission  */
        if (args.o !== "") {
            const osc = new OSC({ plugin: new OSC.DatagramPlugin({ type: "udp4" }) })
            const m = args.o.match(/^(.+?):(\d+)$/)
            if (m === null)
                throw new Error("invalid OSC/UDP endpoint (expected <ip-address>:<udp-port>)")
            const host = m[1]
            const port = Number.parseInt(m[2], 10)
            this.sendOSC = (url: string, ...argList: any[]) => {
                const msg = new OSC.Message(url, ...argList)
                try {
                    osc.send(msg, { host, port })
                }
                catch (error: unknown) {
                    this.cli.log("warning", `OSC/UDP send to ${host}:${port} failed: ${util.ensureError(error).message}`)
                }
            }
        }

        /*  hook for send-dashboard method of nodes  */
        for (const node of graph.getGraphNodes()) {
            node.on("send-dashboard", async (info: {
                type: "audio" | "text",
                id:   string,
                kind: "final" | "intermediate",
                value: string | number,
                muted: boolean
            }) => {
                this.broadcast("DASHBOARD", "", [ info.type, info.id, info.kind, info.value, info.muted ])
                const promises: Promise<void>[] = []
                for (const n of graph.getGraphNodes()) {
                    promises.push(
                        util.withTimeout(
                            n.receiveDashboard(info.type, info.id, info.kind, info.value),
                            10 * 1000
                        ).catch((err: Error) => {
                            this.cli.log("warning", `sending dashboard info to node <${n.id}> failed: ${err.message}`)
                        })
                    )
                }
                await Promise.allSettled(promises)
                if (args.o !== "" && this.sendOSC)
                    this.sendOSC("/speechflow/dashboard", info.type, info.id, info.kind, info.value)
            })
        }
    }

    /*  stop API server service  */
    async stop (args: CLIOptions): Promise<void> {
        /*  remove event listeners from graph nodes  */
        if (this.graph) {
            for (const node of this.graph.getGraphNodes()) {
                node.removeAllListeners("send-response")
                node.removeAllListeners("send-dashboard")
            }
            this.graph = null
        }

        /*  clear WebSocket connections  */
        if (this.wsPeers.size > 0) {
            this.cli.log("info", "HAPI: closing WebSocket connections")
            const closePromises: Promise<void>[] = []
            for (const [ peer, info ] of this.wsPeers.entries()) {
                closePromises.push(new Promise<void>((resolve, reject) => {
                    if (info.ws.readyState !== WebSocket.OPEN)
                        resolve()
                    else {
                        const timeout = setTimeout(() => {
                            reject(new Error(`timeout for peer ${peer}`))
                        }, 2 * 1000)
                        info.ws.once("close", () => {
                            clearTimeout(timeout)
                            resolve()
                        })
                        info.ws.close()
                    }
                }))
            }
            await util.withTimeout(Promise.all(closePromises), 5 * 1000).catch((error: unknown) => {
                this.cli.log("warning", `HAPI: WebSockets failed to close: ${util.ensureError(error).message}`)
            })
            this.wsPeers.clear()
        }

        /*  shutdown HAPI service  */
        if (this.hapi) {
            this.cli.log("info", `HAPI: stopping REST/WebSocket network service: http://${args.a}:${args.p}`)
            await this.hapi.stop({ timeout: 2000 })
        }
    }

    /*  send information to dashboard on error  */
    sendErrorToDashboard (time: number, node: string, level: string, message: string) {
        this.broadcast("HINT", node, [ time, level, message ])
    }
}
