<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import Drawer from 'primevue/drawer'
import AppMenu from '@/components/layout/AppMenu.vue'
import AppTopbar from '@/components/layout/AppTopbar.vue'

const route = useRoute()
const menuMovelAberto = ref(false)

watch(
  () => route.fullPath,
  () => {
    menuMovelAberto.value = false
  },
)
</script>

<template>
  <AppTopbar @alternar-menu="menuMovelAberto = !menuMovelAberto" />

  <aside
    class="hidden lg:block fixed left-0 top-16 bottom-0 w-64 p-4 overflow-y-auto bg-surface-0 dark:bg-surface-900 border-r border-surface-200 dark:border-surface-700"
  >
    <AppMenu />
  </aside>

  <Drawer v-model:visible="menuMovelAberto" header="Central de Chamados" class="!w-72">
    <AppMenu />
  </Drawer>

  <main class="pt-16 lg:pl-64 min-h-screen">
    <div class="max-w-6xl mx-auto p-4 lg:p-8">
      <RouterView />
    </div>
  </main>
</template>
