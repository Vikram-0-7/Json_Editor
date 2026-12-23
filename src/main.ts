import { createApp } from 'vue'

import App from './App.vue'

import { createVuetify } from 'vuetify'

import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'

import 'vuetify/styles'

import '@mdi/font/css/materialdesignicons.css'
import './services/monacoEnvironment'
import { aliases, mdi } from 'vuetify/iconsets/mdi'
import router from './router'

const vuetify = createVuetify({
  components,
  directives,

  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: {
      mdi
    }
  }
})

createApp(App)
  .use(vuetify)
  
  .use(router)
  .mount('#app')
