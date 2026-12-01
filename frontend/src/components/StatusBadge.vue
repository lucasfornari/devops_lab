<script setup lang="ts">
import Tag from 'primevue/tag'
import type { StatusChamado } from '@/types'
import { ROTULOS_STATUS, SEVERIDADE_STATUS } from '@/utils/rotulos'

defineProps<{ status: StatusChamado }>()
</script>

<template>
  <Tag :severity="SEVERIDADE_STATUS[status]" rounded>
    <span class="flex items-center gap-1"><i class="pi pi-circle-fill !text-[0.45rem]"></i>{{ ROTULOS_STATUS[status] }}</span>
  </Tag>
</template>
