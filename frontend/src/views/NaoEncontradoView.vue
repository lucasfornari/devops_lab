<script setup lang="ts">
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
</script>

<template>
  <main class="min-h-screen flex items-center justify-center p-4">
    <div class="painel max-w-md w-full text-center !p-10">
      <i class="pi pi-map !text-5xl text-muted-color"></i>
      <h1 class="text-2xl font-bold mt-4">Página não encontrada</h1>
      <p class="text-muted-color mt-2 mb-6">O endereço acessado não existe ou foi removido.</p>
      <Button :as="RouterLink" :to="{ name: 'chamados' }" rounded>
        <i class="pi pi-arrow-left"></i> Voltar para chamados
      </Button>
    </div>
  </main>
</template>
