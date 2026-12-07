<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Menu from 'primevue/menu'
import type { MenuItem } from 'primevue/menuitem'
import { useAuthStore } from '@/stores/auth'
import AvatarIniciais from '@/components/AvatarIniciais.vue'
import { ROTULOS_PAPEL } from '@/utils/rotulos'

const emit = defineEmits<{ alternarMenu: [] }>()

const auth = useAuthStore()
const router = useRouter()
const menuUsuario = ref<InstanceType<typeof Menu>>()

const itensUsuario = computed<MenuItem[]>(() => [
  { label: auth.usuario?.email, disabled: true },
  { separator: true },
  { label: 'Sair', icon: 'pi pi-sign-out', command: sair },
])

async function sair() {
  await auth.encerrarSessao()
  router.push({ name: 'login' })
}
</script>

<template>
  <header
    class="fixed inset-x-0 top-0 z-40 h-16 flex items-center gap-3 px-4 lg:px-6 bg-surface-0 dark:bg-surface-900 border-b border-surface-200 dark:border-surface-700"
  >
    <Button text rounded severity="secondary" class="lg:!hidden" aria-label="Abrir menu" @click="emit('alternarMenu')">
      <i class="pi pi-bars"></i>
    </Button>

    <RouterLink :to="{ name: 'chamados' }" class="flex items-center gap-2 text-color">
      <span class="w-9 h-9 rounded-lg bg-primary text-primary-contrast flex items-center justify-center">
        <i class="pi pi-headphones"></i>
      </span>
      <span class="font-bold text-lg hidden sm:inline">Central de Chamados</span>
    </RouterLink>

    <div class="ml-auto flex items-center gap-2">
      <Button :as="RouterLink" :to="{ name: 'chamado-novo' }" rounded size="small" class="!hidden md:!inline-flex">
        <i class="pi pi-plus"></i> Novo chamado
      </Button>

      <Button
        v-if="auth.usuario"
        text
        severity="secondary"
        aria-haspopup="true"
        aria-controls="menu-usuario"
        @click="menuUsuario?.toggle($event)"
      >
        <AvatarIniciais :nome="auth.usuario.nome" />
        <span class="hidden sm:flex flex-col items-start leading-tight text-left">
          <span class="text-sm font-semibold text-color">{{ auth.usuario.nome }}</span>
          <span class="text-xs text-muted-color">{{ ROTULOS_PAPEL[auth.usuario.papel] }}</span>
        </span>
        <i class="pi pi-angle-down text-xs"></i>
      </Button>
      <Menu id="menu-usuario" ref="menuUsuario" :model="itensUsuario" popup />
    </div>
  </header>
</template>
