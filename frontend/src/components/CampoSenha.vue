<script setup lang="ts">
import Password from 'primevue/password'

const props = defineProps<{
  id: string
  required?: boolean
  minlength?: string
  maxlength?: string
  autocomplete?: string
  placeholder?: string
}>()
const senha = defineModel<string>({ required: true })
</script>

<template>
  <Password
    v-model="senha"
    :input-id="props.id"
    :placeholder="props.placeholder"
    :input-props="{
      required: props.required,
      minlength: props.minlength,
      maxlength: props.maxlength,
      autocomplete: props.autocomplete,
    }"
    :feedback="false"
    toggle-mask
    fluid
  />
</template>
