<script setup lang="ts">
import Select from 'primevue/select'
import { ICONES } from '@/utils/rotulos'

defineProps<{ labelId?: string }>()
const icone = defineModel<string>({ required: true })
</script>

<template>
  <Select v-model="icone" :options="ICONES" :label-id="labelId" filter placeholder="Ícone" fluid>
    <template #value="{ value }">
      <span class="flex items-center gap-2"><i class="pi" :class="value"></i>{{ value.replace('pi-', '') }}</span>
    </template>
    <template #option="{ option }">
      <span class="flex items-center gap-2"><i class="pi" :class="option"></i>{{ option.replace('pi-', '') }}</span>
    </template>
  </Select>
</template>
