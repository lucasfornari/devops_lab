<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import { listarCategorias } from '@/services/categorias'
import { atualizarChamado, buscarChamado, criarChamado } from '@/services/chamados'
import { listarPrioridades } from '@/services/prioridades'
import { listarTipos } from '@/services/tipos'
import { useAuthStore } from '@/stores/auth'
import type { Categoria, Prioridade, TipoChamado } from '@/types'
import { mensagemDeErro } from '@/utils/erros'
import AlertError from '@/components/AlertError.vue'

const props = defineProps<{ id?: string }>()
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()

const idEdicao = computed(() => (props.id ? Number(props.id) : null))
const destinoAoSair = computed(() =>
  idEdicao.value ? { name: 'chamado-detalhe', params: { id: idEdicao.value } } : { name: 'chamados' },
)

const titulo = ref('')
const descricao = ref('')
const categoriaId = ref<number | null>(null)
const prioridadeId = ref<number | null>(null)
const tipoId = ref<number | null>(null)
const categorias = ref<Categoria[]>([])
const prioridades = ref<Prioridade[]>([])
const tipos = ref<TipoChamado[]>([])
const enviando = ref(false)
const erro = ref('')

async function preencherComChamado(id: number) {
  const chamado = await buscarChamado(id)
  titulo.value = chamado.titulo
  descricao.value = chamado.descricao
  prioridadeId.value = chamado.prioridade.id
  tipoId.value = chamado.tipo?.id ?? null
  categoriaId.value = chamado.categoria?.id ?? null
}

onMounted(async () => {
  try {
    const [listaCategorias, listaPrioridades, listaTipos] = await Promise.all([
      listarCategorias(),
      listarPrioridades(),
      listarTipos(),
      idEdicao.value ? preencherComChamado(idEdicao.value) : undefined,
    ])
    categorias.value = listaCategorias
    prioridades.value = listaPrioridades
    tipos.value = listaTipos
    prioridadeId.value ??= listaPrioridades.find((p) => p.padrao)?.id ?? null
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível carregar o formulário')
  }
})

async function salvar() {
  const dados = {
    titulo: titulo.value,
    descricao: descricao.value,
    prioridadeId: auth.ehEquipeSuporte ? (prioridadeId.value ?? undefined) : undefined,
  }

  const chamado = idEdicao.value
    ? await atualizarChamado(idEdicao.value, { ...dados, categoriaId: categoriaId.value, tipoId: tipoId.value })
    : await criarChamado({
        ...dados,
        categoriaId: categoriaId.value ?? undefined,
        tipoId: tipoId.value ?? undefined,
      })
  toast.add({ severity: 'success', summary: idEdicao.value ? 'Chamado atualizado' : 'Chamado criado', life: 3000 })
  router.push({ name: 'chamado-detalhe', params: { id: chamado.id } })
}

async function enviar() {
  erro.value = ''
  enviando.value = true
  try {
    await salvar()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível salvar o chamado')
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <Button :as="RouterLink" :to="destinoAoSair" variant="link" class="!px-0 mb-4">
    <i class="pi pi-arrow-left"></i> Voltar
  </Button>

  <div class="painel max-w-3xl mx-auto !p-8">
    <div class="flex items-center gap-4 mb-8">
      <span class="w-12 h-12 rounded-full bg-highlight flex items-center justify-center">
        <i class="pi pi-pencil !text-xl"></i>
      </span>
      <div>
        <h1 class="text-xl font-bold">{{ idEdicao ? `Editar chamado #${idEdicao}` : 'Novo chamado' }}</h1>
        <p class="text-sm text-muted-color">Descreva o problema com o máximo de detalhes</p>
      </div>
    </div>

    <form class="flex flex-col gap-6" @submit.prevent="enviar">
      <div class="flex flex-col gap-2">
        <label for="titulo" class="font-medium">Título</label>
        <InputText
          id="titulo"
          v-model="titulo"
          required
          maxlength="150"
          placeholder="Ex.: Impressora do 2º andar não imprime"
          size="large"
          fluid
        />
      </div>

      <div class="flex flex-col gap-2">
        <label for="descricao" class="font-medium">Descrição</label>
        <Textarea
          id="descricao"
          v-model="descricao"
          required
          maxlength="4000"
          rows="6"
          auto-resize
          placeholder="O que aconteceu? Desde quando? Já tentou algo?"
          fluid
        />
      </div>

      <div v-if="auth.ehEquipeSuporte" class="flex flex-col gap-2">
        <span id="rotulo-prioridade" class="font-medium">Prioridade</span>
        <SelectButton
          v-model="prioridadeId"
          :options="prioridades"
          option-label="nome"
          option-value="id"
          :allow-empty="false"
          aria-labelledby="rotulo-prioridade"
          fluid
        >
          <template #option="{ option }">
            <span class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full" :style="{ backgroundColor: option.cor }"></span>{{ option.nome }}
            </span>
          </template>
        </SelectButton>
      </div>

      <div class="grid md:grid-cols-2 gap-6">
        <div v-if="tipos.length > 0" class="flex flex-col gap-2">
          <label for="tipo" class="font-medium">Tipo</label>
          <Select
            v-model="tipoId"
            label-id="tipo"
            :options="tipos"
            option-label="nome"
            option-value="id"
            placeholder="Sem tipo"
            show-clear
            fluid
          >
            <template #option="{ option }">
              <span class="flex items-center gap-2"><i class="pi" :class="option.icone" :style="{ color: option.cor }"></i>{{ option.nome }}</span>
            </template>
          </Select>
        </div>

        <div v-if="categorias.length > 0" class="flex flex-col gap-2">
          <label for="categoria" class="font-medium">Categoria</label>
          <Select
            v-model="categoriaId"
            label-id="categoria"
            :options="categorias"
            option-label="nome"
            option-value="id"
            placeholder="Sem categoria"
            show-clear
            fluid
          >
            <template #option="{ option }">
              <span class="flex items-center gap-2"><i class="pi" :class="option.icone" :style="{ color: option.cor }"></i>{{ option.nome }}</span>
            </template>
          </Select>
        </div>
      </div>

      <AlertError v-if="erro" :mensagem="erro" />

      <div class="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
        <Button :as="RouterLink" :to="destinoAoSair" severity="secondary" variant="text" rounded>Cancelar</Button>
        <Button type="submit" rounded :disabled="enviando">
          <i class="pi" :class="enviando ? 'pi-spin pi-spinner' : 'pi-check'"></i>
          {{ enviando ? 'Salvando...' : idEdicao ? 'Salvar alterações' : 'Criar chamado' }}
        </Button>
      </div>
    </form>
  </div>
</template>
