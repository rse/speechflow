/*
**  SpeechFlow - Speech Processing Flow Graph
**  Copyright (c) 2024-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  external dependencies  */
import * as Vue from "vue"
import               "typopro-web/web/TypoPRO-SourceSansPro/TypoPRO-SourceSansPro-Regular.css"
import               "typopro-web/web/TypoPRO-SourceSansPro/TypoPRO-SourceSansPro-Bold.css"

/*  internal dependencies  */
import App      from "./app.vue"
import               "./app.styl"

/*  mount application once the DOM is ready  */
document.addEventListener("DOMContentLoaded", () => {
    const app = Vue.createApp(App)
    app.mount("#app")
})

