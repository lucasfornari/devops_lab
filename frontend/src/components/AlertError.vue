<script setup lang="ts">
import Message from 'primevue/message'

defineProps<{ mensagem: string }>()
</script>

<template>
  <Message severity="error" role="alert">
    <span class="flex items-center gap-2"><i class="pi pi-exclamation-circle"></i>{{ mensagem }}</span>
  </Message>
</template>
