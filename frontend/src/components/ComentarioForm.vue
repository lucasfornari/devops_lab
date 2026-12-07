<script setup lang="ts">
import Button from 'primevue/button'
import Textarea from 'primevue/textarea'

defineProps<{ enviando: boolean }>()
const emit = defineEmits<{ enviar: [] }>()
const mensagem = defineModel<string>({ required: true })
</script>

<template>
  <form class="flex flex-col gap-2" @submit.prevent="emit('enviar')">
    <Textarea
      v-model="mensagem"
      rows="3"
      maxlength="2000"
      auto-resize
      placeholder="Escreva um comentário..."
      required
      aria-label="Comentário"
      fluid
    />
    <div class="flex justify-end">
      <Button type="submit" rounded :disabled="enviando">
        <i class="pi" :class="enviando ? 'pi-spin pi-spinner' : 'pi-send'"></i>
        {{ enviando ? 'Enviando...' : 'Comentar' }}
      </Button>
    </div>
  </form>
</template>
