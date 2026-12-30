
ChangeLog
=========

2.6.0 (2026-12-30)
------------------

- FEATURE [infr, othr]: add "t2a-kanti" node for tiny, embedded, local English text-to-speech
- IMPROVEMENT [code]: support option "--verbose", reject invalid log levels, and let option "-S" work standalone
- IMPROVEMENT [code, docs]: validate more node parameters (gender, meter, supertonic, vban) and the sample rate of "a2a-rnnoise"
- IMPROVEMENT [code]: reject malformed or wrongly typed chunks received by "xio-mqtt" and "xio-websocket" nodes
- IMPROVEMENT [code]: capture audio in Web Audio based nodes without re-allocations and copying
- BUGFIX [code]: avoid hanging process on short inputs and correctly shutdown on failing node open or shutdown
- BUGFIX [code]: make pruning of unnecessary node connections independent of the node order
- BUGFIX [code]: accept non-string arguments in API requests and regularly close WebSocket connections on shutdown
- BUGFIX [code]: await trailing transcripts at end of stream in "a2t-deepgram" and "a2t-openai" nodes
- BUGFIX [code]: fix suspending, timestamps, and "nova-3" keywords in "a2t-deepgram" node
- BUGFIX [code]: fix re-connect in "a2t-amazon" and fallback timestamps in "a2t-google" node
- BUGFIX [code]: fix lost trailing audio, stalling, and wrong classification in "a2a-filler", "a2a-gender", and "a2a-vad" nodes
- BUGFIX [code]: fix gain handling in "a2a-gain", "a2a-expander", and "a2a-compressor" (incl. shared bus) nodes
- BUGFIX [code]: report errors of "a2a-ffmpeg" process and no longer report regular closing of noise suppression nodes as errors
- BUGFIX [code]: avoid click noise in "t2a-google" and wrong usage percentage in "t2a-elevenlabs" node
- BUGFIX [code]: fix word timings and blank chunks in "t2t-sentence", and highlighting and VTT parsing in "t2t-subtitle" node
- BUGFIX [code]: ignore intermediate chunks and fix final timestamp in "t2t-summary", and retry on throttling in "t2t-amazon" node
- BUGFIX [code]: honor cache directory, Anthropic thinking blocks, and untagged Ollama models in LLM-based nodes
- BUGFIX [code]: fix packet format, channel count, clamping, and crashes on malformed packets in "xio-vban" node
- BUGFIX [code]: drop chunks instead of dying while "xio-websocket" and "xio-mqtt" nodes are not connected
- BUGFIX [code]: fix binary standard I/O in "xio-file", process exit in "xio-exec", and chunk durations in "xio-device" node
- BUGFIX [code]: no longer truncate audio chunks and enforce the connection limit in "xio-webrtc" node
- BUGFIX [code]: fix invisible subtitles, duplicate dashboard texts, and fade-out easing in the user interfaces
- BUGFIX [infr]: avoid crash on short option "-C" by no longer letting "node-pre-gyp" parse our arguments
- UPDATE [infr]: upgrade NPM dependencies and patches
- CLEANUP [code, docs]: **BREAKING**: remove parameter "segment" of "a2a-filler" node, which never had any effect
- CLEANUP [code, infr]: remove unused code, casts, checks, imports, and the Font Awesome dependency of the user interfaces
- REFACTOR [code]: factor out duplicated stream, queue, timeout, and broadcast code into shared utility functions

2.5.1 (2026-11-03)
------------------

- FEATURE [infr, othr]: add "t2t-numbers" node for spelling out numbers as words (de/en/fr/it)
- IMPROVEMENT [othr]: add German voice "Mark Smidt" to "t2a-elevenlabs" node
- IMPROVEMENT [othr]: meter bursty audio (e.g. TTS sentences) at real-time pace in "a2a-meter" node

2.5.0 (2026-11-02)
------------------

- IMPROVEMENT: introduce optional node "prepare" phase, run for all nodes in parallel before "open"
- IMPROVEMENT: introduce optional node "dispose" phase, run for all nodes in parallel after "close"
- IMPROVEMENT: immediately dispose all nodes again in case a node fails in its "prepare" phase
- IMPROVEMENT: establish/release LLM in "prepare"/"dispose" phases of LLM-based "t2t-*" nodes
- IMPROVEMENT: show dashboard meter of "a2a-meter" in grey while a "bus"-paired "a2a-mute" mutes
- IMPROVEMENT: explicitly load the Ollama model into memory on LLM open
- IMPROVEMENT: make Ollama model keep-alive configurable and raise its default from 10m to 8h
- IMPROVEMENT: use "fast attack, slow release" meter ballistics instead of averaging in dashboard
- BUGFIX: avoid ever-growing latency and duplicate sample processing in "a2a-meter" node
- BUGFIX: explicitly unload the Ollama model from memory on LLM close
- BUGFIX: abort all in-flight (not only streamed) Ollama requests on LLM close
- BUGFIX: force a single "onnxruntime-node" version to avoid ORT API version conflicts on Windows

2.4.4 (2026-09-10)
------------------

- UPDATE: upgrade NPM dependencies and patches

2.4.3 (2026-07-23)
------------------

- UPDATE: upgrade NPM dependencies and patches

2.4.2 (2026-07-23)
------------------

- IMPROVEMENT: re-emit last intermediate chunk as final when suspending "a2t-deepgram" node
- IMPROVEMENT: skip balance fetch in "a2t-deepgram" status if no admin API key is configured
- BUGFIX: in "a2t-deepgram", mark node as no longer suspended only once the connection was re-opened
- BUGFIX: discard half-established connection on open failure in "a2t-deepgram" node
- BUGFIX: correctly destroy internal queue and avoid stale callback state in "a2t-deepgram" node
- UPDATE: upgrade to Deepgram SDK v5
- UPDATE: upgrade to Google SDK v2.1
- UPDATE: upgrade to HuggingFace Transformer v4
- UPDATE: upgrade SoundTouch audio worklet in "a2a-pitch" node
- UPDATE: switch sample configuration "etc/speechflow.yaml" to the msg Filmstudio variant
- UPDATE: explicitly allow NPM dependency install scripts via "allowScripts"
- UPDATE: upgrade NPM dependencies and patches
- CLEANUP: cleanup "a2t-deepgram" node (redundancies, naming, connection close reuse)

2.4.1 (2026-05-31)
------------------

- IMPROVEMENT: coerce argument values on API GET command requests (boolean/number)
- IMPROVEMENT: allow the "muteMode" to be initially configured in "a2a-mute" node
- IMPROVEMENT: proofread only final chunks for now in "t2t-proofread" node
- IMPROVEMENT: add receive/send text tracing in "t2t-google" node
- IMPROVEMENT: increase subtitle font and reduce dark border in "ui-st" component
- BUGFIX: avoid oscillation and fix intermediate chunk processing in "t2t-sentence" node
- BUGFIX: change ESLint configuration to avoid problems under Windows
- BUGFIX: increase LLM timeout to 240s to allow full model downloads
- UPDATE: upgrade NPM dependencies and patches
- CLEANUP: cleanup tracing in "t2t-proofread" node

2.4.0 (2026-05-29)
------------------

- IMPROVEMENT: add "suspended" option and internal suspended operation mode to "a2t-deepgram" node
- REFACTOR: merge "spellcheck" and "punctuation" nodes into new all-in-one "proofread" node
- BUGFIX: make stream graph processing more robust why not emitting errors from nodes directly
- BUGFIX: fix stream graph management: handle correctly terminal Duplex stream nodes
- UPDATE: update from Gemma 3 to Gemma 4 in four nodes
- UPDATE: upgrade NPM dependencies and patches

2.3.1 (2026-03-27)
------------------

- BUGFIX: switch to standard textbook formulas for compressor and expander nodes
- BUGFIX: improve error handling in "xio-websocket" node
- BUGFIX: improve error handling in "a2t-amazon" node
- BUGFIX: improve error handling in "a2a-filler" node
- BUGFIX: improve closing procedure in "a2a-ffmpeg" node
- BUGFIX: fix "a2a-compressor" node for sidechain mode by correctly connecting to capture node
- BUGFIX: fix "a2a-compressor" node by using message passing to communicate gain reduction
- BUGFIX: fix "a2t-google" node by using better timestamp start calculation
- BUGFIX: fix memory leak in "a2t-supertonic" when re-creating the resampler
- BUGFIX: fix "xio-webrtc" node by using marker only initially
- BUGFIX: fix "t2a-kokoro" node by correctly disposing the model on closing
- BUGFIX: fix capturing audio data in WebAudio utility code
- BUGFIX: fix garbage collection of bufffers in "a2a-meter" node
- BUGFIX: fix "t2t-sentence" node by finally using the "timeout" parameter at all
- BUGFIX: fix "t2t-sentence" node by correctly adjusting timestamp end on merged chunks
- BUGFIX: fix "t2t-sentence" node by doing a more precide decision for preview chunks
- BUGFIX: fix "t2t-sentence" node by fixing Queue class to adjust foreign affected pointers on insert/delete
- BUGFIX: fix "t2t-sentence" node by reducing spurious events during trimming
- BUGFIX: fix "t2t-sentence" node by applying defensive guards for out-of-bound touches in queue
- BUGFIX: fix "t2t-sentence" node by avoiding listener accumulation and duplicate chunk pushes
- BUGFIX: fix "t2t-sentence" node by ensuring its workOffQueue does not drop calls on re-registration
- IMPROVEMENT: improve "t2t-sentence" node by using a more elaborative punctuation matching to support more edge cases
- REFACTOR: split work off queue in "t2t-sentence" into outer and inner parts
- CLEANUP: cleanup result type of audio classification pipeline in gender node

2.3.0 (2026-03-27)
------------------

- FEATURE: add a new "t2a-kitten" node which uses Kitten-TTS for text-to-speech
- REFACTOR: merge SingleQueue into AsyncQueue and use AsyncQueue in all nodes
- BUGFIX: avoid calling the transform callback twice in "t2a" nodes
- BUGFIX: avoid applying makeup gain twice in "a2a-compressor" node
- BUGFIX: fix hard-knee arithmetic in "a2a-expander" node
- BUGFIX: fix resource handling by tracking pending promises in "a2a" nodes
- BUGFIX: fix race condition between chunkQueue nulling and stream destruction in MQTT and VBAN nodes
- BUGFIX: fix start timestamp calculation in "a2t-google" node
- BUGFIX: fix error message in case a positional parameter does not match
- BUGFIX: fix shutdown procedure by avoiding double node deactivation
- BUGFIX: fix I16/F32 conversions in WebAudio and VBAN code
- BUGFIX: fix envelope double-writes in Compressor/Expander worklets
- BUGFIX: fix "a2t-openai" node handler by replacing a 50ms sleep with a close-event wait
- BUGFIX: fix "a2t-openai" node by improving close procedure to not loose results
- BUGFIX: fix "t2a-openai" node by allowing overlapping speech items to be received
- BUGFIX: fix "a2t-deepgram" where "open" promise had no error rejection handler
- BUGFIX: fix "t2a-kokoro" node for a timer leak on model load failure
- BUGFIX: fix "t2a-supertonic" node for automatically adapting to changing sampling rates
- BUGFIX: fix "t2t-subtitle" buffer handling for "import" mode
- BUGFIX: fix "t2t-subtitle" node by parsing VTT lines more correctly
- BUGFIX: fix "t2t-subtitle" node by checking the WebSocket ready state before sending
- BUGFIX: fix "t2t-subtitle" node by allowing large hours in parsing SRT format
- BUGFIX: fix "x2x-filter" node by not stumbling over undefined values
- BUGFIX: fix "x2x-filter" node by matching integer and float numbers more precisely
- BUGFIX: fix "xio-websocket" node by closing all client connections on destruction
- BUGFIX: fix "xio-websocket" node by correctly shutting down internal queue
- BUGFIX: fix "xio-webrtc" node by catching errors on listening
- BUGFIX: fix "xio-webrtc" node by catching errors on processing
- BUGFIX: fix "xio-device" node by shutdown the stream on destruction
- BUGFIX: fix "a2t-deepgram" chunk kind classification logic
- BUGFIX: fix StreamWrapper utility class to correctly flush data
- BUGFIX: fix "a2a-gtcrn" node by short-circuiting procedures in case of shutdown
- BUGFIX: fix "a2a-expander" node by guarding against IEEE 754 edge case
- BUGFIX: fix "a2t-amazon" race condition in ensureAudioStreamActive
- BUGFIX: fix "t2t-summary" node for accumulated results without sentence-ending punctuation
- BUGFIX: fix "t2t-summary" node for more correct counting of sentences
- BUGFIX: fix "t2t-google" node by awaiting the close method on shutdown
- BUGFIX: fix "a2a-filler" node by not terminating stream if a single chunk is invalid
- BUGFIX: fix "xio-vban" node by awaiting all VBANServer operations
- BUGFIX: fix "xio-file" node avoid double fs.close() on file descriptor in seekable write mode
- BUGFIX: fix "xio-file" node by avoiding unhandled promise rejection
- BUGFIX: fix "a2a-vad" node by avoiding the busy-polling event loop in unplugged mode for consecutive non-speech chunks
- BUGFIX: fix "a2a-rnnoise" by correctly clamping Int16 values
- BUGFIX: fix "a2a-gender" by not wasting buffers and fully filling them
- BUGFIX: fix "a2a-gender" by correctly calculating the duration of audio samples
- BUGFIX: avoid unbounded active captures memory growth in Audio Worklet
- BUGFIX: do not throw an exception from Stream::read() operations
- BUGFIX: signal handlers in main graph code discarded returned Promise and this way caused unhandled rejections
- BUGFIX: in node graph code avoid mutating a Set during iteration
- BUGFIX: in node graph code correctly deactivate nodes on shutdown
- BUGFIX: avoid dangling timers on shutdown by unreferencing sleep/timeout() timers
- BUGFIX: for SingleQueue.read() avoid conflating "queue empty" with "queue contains undefined"
- BUGFIX: correctly deep-clone the meta Map of nodes
- BUGFIX: in many audio transform nodes, clone chunks before mutating the payload to support chunk fan-out to multiple nodes
- BUGFIX: PromiseSet.awaitAll() can miss concurrently-added promises
- BUGFIX: In "a2a-speex" and "a2t-deepgram" ensure that Buffer extractions use correct slicing
- BUGFIX: fix Queue's walkBackwardUntil and searchBackward methods by correctly handling the element at position 0
- BUGFIX: remove event listeners from graph nodes on stop
- BUGFIX: honor little endian information in data conversions
- BUGFIX: in WebAudio code use a ready message instead of a time delay to ensure Worker is ready
- UPDATE: upgrade NPM dependencies and patches
- CLEANUP: remove second/dead "open" WebSocket handler in "t2a-openai" node
- CLEANUP: add missing type definitions for Kitten-TTS
- CLEANUP: update year in all copyright messages
- CLEANUP: fix version number and rename file

2.2.1 (2026-02-23)
------------------

- BUGFIX: fix type of "text" field
- BUGFIX: fix indexing for Vue loops
- BUGFIX: fix CSS values in Dashboard UI
- CLEANUP: remove unnecessary comma operator and index, and downgrade to ESLint 9

2.2.0 (2026-02-23)
------------------

- IMPROVEMENT: add support for popup messages in Dashboard
- IMPROVEMENT: pass-through node errors to Dashboard
- IMPROVEMENT: improve optical appearance of subtitle rendering
- CLEANUP: distinguish between unhandled promise rejection and uncaught exceptions
- UPDATE: upgrade NPM dependencies

2.1.2 (2026-02-18)
------------------

- BUGFIX: fix build problems related to ESLint 10

2.1.1 (2026-02-18)
------------------

- IMPROVEMENT: add "endpointing" parameter to "a2t-deepgram" node
- IMPROVEMENT: allow queue handling to be silenced
- IMPROVEMENT: improve optical appearance of dashboard
- CLEANUP: remove "preview" feature on "t2t-sentence"
- BUGFIX: fix "t2t-sentence" processing for intermediate/final kinds and merging functionality
- UPDATE: upgrade NPM dependencies

2.1.0 (2026-01-27)
------------------

- BUGFIX: correctly support English ("en") as the source language in t2t-deepl node
- BUGFIX: improve rendering of LUFS-M audio meter in Dashboard
- BUGFIX: fix a2a-meter node by correcting the internal chunk buffer handling
- IMPROVEMENT: add "keywords" parameter to node "a2t-deepgram"
- IMPROVEMENT: improve readability of subtitle rendering
- IMPROVEMENT: improve profanity filtering node
- IMPROVEMENT: add a2a-gtcrn node for GTCRN-based local noise suppression
- IMPROVEMENT: support intermediate/final text chunk tagging in t2t-sentence node
- IMPROVEMENT: support timeout handling for incomplete text chunks in t2t-sentence node
- IMPROVEMENT: support keywords also for Nova-3 mode in a2t-deepgram node
- UPDATE: upgrade NPM dependencies

2.0.4 (2026-01-16)
------------------

- IMPROVEMENT: add TranslateGemma support to "t2t-translate" node
- CLEANUP: improve typing in various nodes
- CLEANUP: update documentation to reflect code
- UPDATE: upgrade NPM dependencies

2.0.3 (2025-12-24)
------------------

- IMPROVEMENT: add OxLint also to UI sub-projects
- CLEANUP: remove Biome from CLI sub-project as it makes trouble
- CLEANUP: cleanup code comments
- CLEANUP: make ESLint happy again
- UPDATE: upgrade NPM dependencies

2.0.2 (2025-12-20)
------------------

- REFACTOR: change "supertonic" node from plain ONNXRuntime-Node use to HugginFace Transformers.js
- UPDATE: upgrade NPM dependencies

2.0.1 (2025-12-15)
------------------

- CLEANUP: various code cleanups
- UPDATE: upgrade NPM dependencies

2.0.0 (2025-12-15)
------------------

- FEATURE: added "xio-exec" node for external command execution via stdin/stdout
- FEATURE: added "xio-vban" node for VBAN network audio streaming
- FEATURE: added "xio-webrtc" node for WebRTC audio streaming via WHIP/WHEP protocols
- FEATURE: added "a2t-google" node for Google Cloud Speech-to-Text processing
- FEATURE: added "t2a-google" node for Google Cloud Text-to-Speech processing
- FEATURE: added "t2t-punctuation" text-to-text punctuation node
- FEATURE: added "t2t-summary" text-to-text summarization node
- FEATURE: added "t2t-profanity" text-to-text profanity filtering node
- FEATURE: added "t2a-openai" text-to-speech node
- FEATURE: added "t2a-supersonic" text-to-speech node
- FEATURE: added "seekable" parameter to both "a2a-wav" and "xio-file" to allow correct WAV headers to be written
- REFACTOR: refactor "t2t-openai" and "t2t-ollama" into "t2t-spellcheck" and "t2t-translate"
- REFACTOR: rename "t2t-transformers" to "t2t-opus" and reduce its functionality to OPUS only
- UPDATE: upgrade NPM dependencies

1.7.1 (2025-12-08)
------------------

- CLEANUP: appy a large bunch of code cleanups

1.7.0 (2025-12-08)
------------------

- IMPROVEMENT: support timestamps on chunks also for OpenAI speech-to-text
- UPDATE: upgrade NPM dependencies
- BUGFIX: fix subtitle node by more correctly handling silence parts
- BUGFIX: fix stream finalization handling in many nodes
- CLEANUP: cleanup chunk handling
- CLEANUP: various code cleanups

1.6.7 (2025-10-05)
------------------

- CLEANUP: use reflection API instead of casting
- CLEANUP: various code cleanups
- UPDATE: upgrade NPM dependencies

1.6.6 (2025-09-21)
------------------

- IMPROVEMENT: implement new a2a-pitch node for GDPR-supporting pitch shifting
- BUGFIX: fix meta handling in a2t-deepgram, a2t-amazon and a2t-openai nodes to not destroy a2a-gender information
- BUGFIX: do not loose meta information in chunk processing
- BUGFIX: prevent more race conditions during closing of nodes
- CLEANUP: align destruction handling in a2a-gender node with other nodes
- CLEANUP: use consistent Error object handling in throwing exceptions
- CLEANUP: consistently use stream destruction procedure
- CLEANUP: move parameter sanity checking to constructor of all nodes

1.6.5 (2025-09-21)
------------------

- IMPROVEMENT: in a2a-gender node, classify an audio chunk as "unknown" if volume is too low
- IMPROVEMENT: switch a2a-meter node fom 3s LUFS-S to 0.4s LUFS-M measurement to be faster
- IMPROVEMENT: improve buffer handling within a2a-meter node
- BUGFIX: allow xio-device node to correctly produce audio chunks of arbitrary size
- BUGFIX: correctly construct the API URLs for WebSocket connections in UIs
- UPDATE: upgrade NPM dependencies

1.6.4 (2025-09-14)
------------------

- IMPROVEMENT: allow a2a-meter node to be a sink to simplify configurations
- IMPROVEMENT: allow x2x-trace node to be a sink to simplify configurations
- IMPROVEMENT: improve rendering of the subtitle Web UI
- BUGFIX: in the subtitle Web UI remove texts after time automatically
- BUGFIX: clear the meters in the dashboard on connection close
- UPDATE: upgrade NPM dependencies

1.6.3 (2025-09-08)
------------------

- BUGFIX: workaround problems on "device" node close caused by PortAudio's internals
- CLEANUP: cleanup code

1.6.2 (2025-09-07)
------------------

- CLEANUP: cleanup code

1.6.1 (2025-09-06)
------------------

- CLEANUP: cleanup code
- REFACTOR: splitted large utils code
- REFACTOR: splitted large main code

1.6.0 (2025-09-06)
------------------

- REFACTORING: all nodes now have a prefix
- IMPROVEMENT: add "t2t-modify" node for text replacements
- BUGFIX: fix writing to stdout where the program was hanging
- UPDATE: upgrade NPM dependencies

1.5.1 (2025-09-02)
------------------

- IMPROVEMENT: add Google Translate node
- BUGFIX: improve error handling by ensuring we have always an Error object at hand
- UPDATE: upgrade NPM dependencies

1.5.0 (2025-08-31)
------------------

- IMPROVEMENT: add improved dashboard infrastructure and allow nodes to publish dashboard info
- IMPROVEMENT: add CLI option for exporting dashboard info via OSC
- IMPROVEMENT: add new audio processing nodes (compressor with sidechain, expander, gain, filler)
- IMPROVEMENT: add AWS integration nodes (Polly, Translate, Transcribe)
- IMPROVEMENT: add OpenAI Transcribe node for speech-to-text
- IMPROVEMENT: add noise suppression nodes (rnnoise, speex)
- IMPROVEMENT: provide audio helper utilities and access bus functionality
- IMPROVEMENT: improve types and error handling
- IMPROVEMENT: switch to GPT-5 with improved error handling and timeout support
- IMPROVEMENT: switch from native compressor to custom implementation
- BUGFIX: fix usage of AudioIO quit and abort methods
- BUGFIX: fix operator order in audio processing
- BUGFIX: reset envelope array when channels change
- BUGFIX: fix parameter configuration in audio nodes
- BUGFIX: fix private field access and remove unnecessary casts
- UPDATE: upgrade NPM dependencies
- UPDATE: update OxLint rules and configuration
- CLEANUP: cleanup and simplify code throughout project
- CLEANUP: cleanup expander node implementation and remove stereoLink feature
- CLEANUP: cleanup gender, ffmpeg, filler, and AWS nodes
- CLEANUP: reduce code depth in multiple components
- CLEANUP: align identifiers with remaining code
- CLEANUP: make code compliant with updated linter rules
- CLEANUP: fix indentation and remove duplicate entries

1.4.5 (2025-08-07)
------------------

- IMPROVEMENT: better CLI option handling
- IMPROVEMENT: better optical appearance of dashboard
- BUGFIX: do not complain if no .env file is found
- BUGFIX: avoid read-timeouts in "deepgram" node
- CLEANUP: output stack traces only for "info" and "debug" verbosity levels

1.4.4 (2025-08-07)
------------------

- BUGFIX: do not ignore "dst" files in NPM distribution
- UPGRADE: upgrade NPM dependencies

1.4.3 (2025-08-06)
------------------

- IMPROVEMENT: better fatal error handling in main program
- IMPROVEMENT: better optical appearance of dashboard
- IMPROVEMENT: better reporting of STX build CWD
- UPGRADE: upgrade NPM dependencies

1.4.2 (2025-08-05)
------------------

- CLEANUP: various code cleanups

1.4.1 (2025-08-05)
------------------

- CLEANUP: fix logo references
- BUGFIX: fix top-level exports after refactoring

1.4.0 (2025-08-05)
------------------

- IMPROVEMENT: add dashboard infrastructure and expose information from "meter" and "trace" nodes
- IMPROVEMENT: add subtitle web interface for real-time subtitle display
- IMPROVEMENT: allow "deepgram" node to optionally provide "interim" results (primarily for subtitle)
- IMPROVEMENT: allow "filter" node to filter on chunk kind and type
- IMPROVEMENT: disable endpointing in "deepgram" node as it makes no sense for us
- IMPROVEMENT: allow -d (dashboard) option to accept a name which is displayed below the dashboard columns
- IMPROVEMENT: display names below the dashboard columns in UI
- IMPROVEMENT: move text columns in dashboard UI always to the bottom of the screen
- IMPROVEMENT: in dashboard UI adjust all colors to be blue as the main theme and make font sizes more eligible
- BUGFIX: switch back "deepgram" node to use "nova-2" model (as it supports numerals feature, etc)
- CLEANUP: in "deepgram" node remove ancient initialization workaround
- CLEANUP: simplify codebase structure and remove redundancy
- UPGRADE: upgrade NPM dependencies

1.3.2 (2025-08-04)
------------------

- BUGFIX: many timeout handling fixes in many nodes
- CLEANUP: many code cleanups

1.3.1 (2025-07-31)
------------------

- BUGFIX: wait a longer time for "deepgram" node to open
- IMPROVEMENT: keep word information as meta information in "deepgram" node
- IMPROVEMENT: support words in subtitle generation in "subtitle" node
- BUGFIX: fix WebVTT format generation in "subtitle" node
- UPGRADE: upgrade NPM dependencies

1.3.0 (2025-07-26)
------------------

- IMPROVEMENT: add new "sentence" node for sentence splitting/merging
- BUGFIX: more robust shutdown in main program
- BUGFIX: more robust shutdown in "gender" node
- CLEANUP: log less under "info" log level
- UPGRADE: upgrade NPM dependencies

1.2.8 (2025-07-22)
------------------

- BUGFIX: fix "shebang" line generation

1.2.7 (2025-07-22)
------------------

- UPGRADE: upgrade NPM dependencies (to fix "stx" under Windows once again)

1.2.6 (2025-07-21)
------------------

- UPGRADE: upgrade NPM dependencies (to fix "stx" under Windows)

1.2.5 (2025-07-21)
------------------

- UPGRADE: upgrade NPM dependencies

1.2.4 (2025-07-21)
------------------

- CLEANUP: improve logging outputs

1.2.3 (2025-07-21)
------------------

- UPGRADE: upgrade NPM dependencies
- BUGFIX: set highwatermark to 1 for all object-mode streams
- BUGFIX: fix comparison in filter node
- CLEANUP: remove unused NPM dependencies
- CLEANUP: update studio-translation config

1.2.2 (2025-07-21)
------------------

- CLEANUP: cleanup usage information
- UPGRADE: upgrade NPM dependencies

1.2.1 (2025-07-21)
------------------

- CLEANUP: cleanup usage information
- IMPROVEMENT: add optional "build-pkg" build target for creating an all-in-one-package

1.2.1 (2025-07-21)
------------------

- CLEANUP: refactor main cleanup procedure
- CLEANUP: consistenly use "<xxx>" for nodes in outputs
- UPGRADE: upgrade NPM dependencies

1.2.0 (2025-07-21)
------------------

- IMPROVEMENT: rewrite "wav" node to be self-contained and preserve chunk information (time, meta)
- IMPROVEMENT: the "trace" node now also outputs meta information
- IMPROVEMENT: add "gender" node for male/female speaker detection (result is passed as meta information)
- IMPROVEMENT: add "filter" node for filtering based on meta information
- IMPROVEMENT: do not segment audio stream chunks for "vad" node even if it internally has to segment it
- IMPROVEMENT: allow chunking duration/size to be controlled for device/file nodes
- UPGRADE: upgrade NPM dependencies

1.1.0 (2025-07-19)
------------------

- IMPROVEMENT: allow querying the status of nodes: currently used for gathering credit/usage information
- BUGFIX: add "final" callback to Stream.Transform of "meter" node
- BUGFIX: fix positional argument usage in "meter" node
- UPGRADE: upgrade NPM dependencies

1.0.0 (2025-07-16)
------------------

- IMPROVEMENT: add "vad" node for voice audio detection
- IMPROVEMENT: add "mute" node for audio muting
- IMPROVEMENT: add "meter" node for audio loudness metering
- IMPROVEMENT: add REST/WebSocket API for external requests to nodes and events from nodes

0.9.9 (2025-07-13)
------------------

- IMPROVEMENT: add "openai" node for text-to-text translation and spellchecking
- IMPROVEMENT: add "kokoro" node for local text-to-speech generation
- CLEANUP: switch "trace" node to output log messages with "debug" level
- CLEANUP: cleanup CLI option parsing
- UPGRADE: upgrade NPM dependencies

0.9.8 (2025-07-12)
------------------

- CLEANUP: provide start scripts and move config to sub-directory

0.9.7 (2025-07-12)
------------------

- IMPROVEMENT: replace "nps" with "stx" for NPM scripting

0.9.6 (2025-07-12)
------------------

- IMPROVEMENT: major refactoring to object-mode streaming for supporting timestamps
- UPGRADE: upgrade NPM dependencies

0.9.5 (2025-04-27)
------------------

(first rough cut of program)

