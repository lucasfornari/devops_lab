<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <main class="min-h-screen flex items-center justify-center p-4">
    <div class="w-full max-w-md">
      <div class="text-center mb-8">
        <span class="inline-flex w-14 h-14 rounded-2xl bg-primary text-primary-contrast items-center justify-center mb-4">
          <i class="pi pi-headphones !text-2xl"></i>
        </span>
        <h1 class="text-3xl font-bold text-color">Central de Chamados</h1>
        <p class="text-muted-color mt-1">Abra e acompanhe seus chamados de suporte</p>
      </div>

      <div class="painel !p-8 shadow-sm">
        <nav class="grid grid-cols-2 gap-1 p-1 mb-6 rounded-full bg-surface-100 dark:bg-surface-800">
          <RouterLink
            :to="{ name: 'login' }"
            class="text-center py-2 rounded-full font-medium text-muted-color transition-colors"
            active-class="!bg-surface-0 dark:!bg-surface-900 !text-color shadow-sm"
          >
            Entrar
          </RouterLink>
          <RouterLink
            :to="{ name: 'registrar' }"
            class="text-center py-2 rounded-full font-medium text-muted-color transition-colors"
            active-class="!bg-surface-0 dark:!bg-surface-900 !text-color shadow-sm"
          >
            Criar conta
          </RouterLink>
        </nav>

        <RouterView />
      </div>
    </div>
  </main>
</template>
