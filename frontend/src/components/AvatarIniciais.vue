<script setup lang="ts">
import { computed } from 'vue'
import Avatar from 'primevue/avatar'

const props = withDefaults(defineProps<{ nome: string; tamanho?: 'normal' | 'large' | 'xlarge' }>(), {
  tamanho: 'normal',
})

const iniciais = computed(() =>
  props.nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join(''),
)
</script>

<template>
  <Avatar :label="iniciais" :size="tamanho" shape="circle" class="!bg-primary-100 !text-primary-700 dark:!bg-primary-900 dark:!text-primary-200 font-semibold shrink-0" />
</template>
