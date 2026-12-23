import { createRouter, createWebHistory } from 'vue-router'

import Home from '../views/Home.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'Task_1_product_cards',
      component: Home,
    },
    {
      path: '/about',
      name: 'Monaco_Task',
      // route level code-splitting
      // this generates a separate chunk (About.[hash].js) for this route
      // which is lazy-loaded when the route is visited.
      component: () => import('../views/JsonEditor.vue'),
    },
    {
      path: '/CodeMirrorTask',
      name: 'CodeMirror',
      // route level code-splitting
      // this generates a separate chunk (About.[hash].js) for this route
      // which is lazy-loaded when the route is visited.
      component: () => import('../views/CodeMirror.vue'),
    },
    
  ],
})

export default router
