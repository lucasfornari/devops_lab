<script setup lang="ts">
import { computed } from 'vue'
import ColorPicker from 'primevue/colorpicker'
import { PALETA_CORES } from '@/utils/rotulos'

const cor = defineModel<string>({ required: true })

const semCerquilha = computed({
  get: () => cor.value.replace('#', ''),
  set: (valor: string) => (cor.value = `#${valor}`),
})
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <button
      v-for="opcao in PALETA_CORES"
      :key="opcao"
      type="button"
      class="w-7 h-7 rounded-full cursor-pointer transition hover:scale-110 ring-offset-2 ring-offset-surface-0 dark:ring-offset-surface-900"
      :class="cor === opcao ? 'ring-2 ring-primary' : ''"
      :style="{ backgroundColor: opcao }"
      :aria-label="`Cor ${opcao}`"
      @click="cor = opcao"
    ></button>
    <ColorPicker v-model="semCerquilha" aria-label="Escolher outra cor" />
    <span class="text-xs font-mono text-muted-color">{{ cor }}</span>
  </div>
</template>
