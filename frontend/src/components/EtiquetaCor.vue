<script setup lang="ts">
defineProps<{ nome: string; cor: string; icone?: string }>()
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap border"
    :style="{ color: cor, backgroundColor: `${cor}1a`, borderColor: `${cor}40` }"
  >
    <i v-if="icone" class="pi !text-[0.7rem]" :class="icone"></i>
    <span v-else class="w-2 h-2 rounded-full" :style="{ backgroundColor: cor }"></span>
    {{ nome }}
  </span>
</template>
