<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Button from 'primevue/button'
import ProgressSpinner from 'primevue/progressspinner'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'
import { adicionarComentario, buscarChamado, excluirChamado } from '@/services/chamados'
import { useAuthStore } from '@/stores/auth'
import { useEventosStore } from '@/stores/eventos'
import type { Chamado } from '@/types'
import { mensagemDeErro } from '@/utils/erros'
import { podeEditarChamado, podeExcluirChamado } from '@/utils/permissoes'
import AlertError from '@/components/AlertError.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EtiquetaCor from '@/components/EtiquetaCor.vue'
import PriorityBadge from '@/components/PriorityBadge.vue'
import ComentarioForm from '@/components/ComentarioForm.vue'
import AvatarIniciais from '@/components/AvatarIniciais.vue'
import PainelAtendimento from '@/components/PainelAtendimento.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const auth = useAuthStore()
const eventos = useEventosStore()
const confirm = useConfirm()
const toast = useToast()

const chamado = ref<Chamado | null>(null)
const carregando = ref(true)
const erro = ref('')
const novoComentario = ref('')
const enviandoComentario = ref(false)
const excluindo = ref(false)

const podeEditar = computed(() => !!chamado.value && podeEditarChamado(chamado.value, auth.usuario))
const podeExcluir = computed(() => !!chamado.value && podeExcluirChamado(chamado.value, auth.usuario))

async function carregar(mostrarCarregando = true) {
  carregando.value = mostrarCarregando
  erro.value = ''
  try {
    chamado.value = await buscarChamado(Number(props.id))
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível carregar o chamado')
  } finally {
    carregando.value = false
  }
}

function aplicarAtualizacao(atualizado: Chamado) {
  chamado.value = { ...atualizado, comentarios: chamado.value?.comentarios }
}

function confirmarExclusao() {
  confirm.require({
    header: 'Excluir chamado',
    message: `Excluir o chamado #${props.id}? Essa ação não pode ser desfeita.`,
    icon: 'pi pi-exclamation-triangle',
    rejectLabel: 'Cancelar',
    acceptLabel: 'Excluir',
    rejectProps: { severity: 'secondary', variant: 'text' },
    acceptProps: { severity: 'danger' },
    accept: excluir,
  })
}

async function excluir() {
  excluindo.value = true
  try {
    await excluirChamado(Number(props.id))
    toast.add({ severity: 'success', summary: 'Chamado excluído', life: 3000 })
    router.push({ name: 'chamados' })
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível excluir o chamado')
    excluindo.value = false
  }
}

async function enviarComentario() {
  if (!chamado.value || !novoComentario.value.trim()) return
  enviandoComentario.value = true
  try {
    chamado.value = await adicionarComentario(chamado.value.id, novoComentario.value.trim())
    novoComentario.value = ''
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível adicionar o comentário')
  } finally {
    enviandoComentario.value = false
  }
}

onMounted(carregar)

watch(
  () => eventos.ultimo,
  (evento) => {
    if (evento?.chamadoId !== Number(props.id) || evento.autorId === auth.usuario?.id) return
    if (evento.tipo === 'CHAMADO_EXCLUIDO') {
      router.push({ name: 'chamados' })
      return
    }
    carregar(false)
  },
)
</script>

<template>
  <div class="flex flex-wrap items-center gap-2 mb-4">
    <Button :as="RouterLink" :to="{ name: 'chamados' }" variant="link" class="!px-0 mr-auto">
      <i class="pi pi-arrow-left"></i> Voltar para chamados
    </Button>
    <Button
      v-if="podeEditar"
      :as="RouterLink"
      :to="{ name: 'chamado-editar', params: { id } }"
      severity="secondary"
      variant="outlined"
      size="small"
      rounded
    >
      <i class="pi pi-pencil"></i> Editar
    </Button>
    <Button
      v-if="podeExcluir"
      severity="danger"
      variant="outlined"
      size="small"
      rounded
      :disabled="excluindo"
      @click="confirmarExclusao"
    >
      <i class="pi pi-trash"></i> Excluir
    </Button>
  </div>

  <div v-if="carregando" class="flex justify-center py-12">
    <ProgressSpinner style="width: 2.5rem; height: 2.5rem" stroke-width="4" />
  </div>
  <AlertError v-else-if="erro && !chamado" :mensagem="erro" />

  <div v-else-if="chamado" class="grid lg:grid-cols-3 gap-6">
    <div class="lg:col-span-2 flex flex-col gap-6">
      <section class="painel">
        <span class="text-sm font-semibold text-muted-color">
          #{{ chamado.id }} · aberto em {{ new Date(chamado.criadoEm).toLocaleString('pt-BR') }}
        </span>
        <h1 class="text-2xl font-bold mt-1 mb-3">{{ chamado.titulo }}</h1>
        <div class="flex flex-wrap items-center gap-1 mb-6">
          <StatusBadge :status="chamado.status" />
          <PriorityBadge :prioridade="chamado.prioridade" />
          <EtiquetaCor v-if="chamado.tipo" :nome="chamado.tipo.nome" :cor="chamado.tipo.cor" :icone="chamado.tipo.icone" />
        </div>
        <p class="whitespace-pre-wrap leading-relaxed">{{ chamado.descricao }}</p>
      </section>

      <section class="painel">
        <h2 class="font-bold flex items-center gap-2 mb-6">
          <i class="pi pi-comments"></i>Comentários
          <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-emphasis text-muted-color">
            {{ chamado.comentarios?.length ?? 0 }}
          </span>
        </h2>

        <p v-if="!chamado.comentarios?.length" class="text-sm text-muted-color mb-6">Nenhum comentário ainda.</p>
        <ul v-else class="flex flex-col gap-4 mb-6">
          <li v-for="comentario in chamado.comentarios" :key="comentario.id" class="flex gap-3">
            <AvatarIniciais :nome="comentario.autor.nome" />
            <div class="flex-1 min-w-0">
              <div class="flex flex-wrap items-baseline gap-2 mb-1">
                <strong class="text-sm">{{ comentario.autor.nome }}</strong>
                <small class="text-muted-color">{{ new Date(comentario.criadoEm).toLocaleString('pt-BR') }}</small>
              </div>
              <div class="bg-emphasis rounded-lg px-3 py-2 text-sm whitespace-pre-wrap">{{ comentario.mensagem }}</div>
            </div>
          </li>
        </ul>

        <ComentarioForm v-model="novoComentario" :enviando="enviandoComentario" @enviar="enviarComentario" />
      </section>

      <AlertError v-if="erro" :mensagem="erro" />
    </div>

    <div class="flex flex-col gap-6">
      <PainelAtendimento v-if="auth.ehEquipeSuporte" :chamado="chamado" @atualizado="aplicarAtualizacao" />

      <section class="painel">
        <h2 class="font-bold mb-4">Detalhes</h2>
        <dl class="flex flex-col gap-4 text-sm">
          <div>
            <dt class="text-muted-color mb-1">Solicitante</dt>
            <dd class="flex items-center gap-2">
              <AvatarIniciais :nome="chamado.solicitante.nome" />
              {{ chamado.solicitante.nome }}
            </dd>
          </div>
          <div>
            <dt class="text-muted-color mb-1">Responsável</dt>
            <dd class="flex items-center gap-2">
              <template v-if="chamado.responsavel">
                <AvatarIniciais :nome="chamado.responsavel.nome" />
                {{ chamado.responsavel.nome }}
              </template>
              <span v-else class="italic text-muted-color">Não atribuído</span>
            </dd>
          </div>
          <div>
            <dt class="text-muted-color mb-1">Categoria</dt>
            <dd>
              <EtiquetaCor
                v-if="chamado.categoria"
                :nome="chamado.categoria.nome"
                :cor="chamado.categoria.cor"
                :icone="chamado.categoria.icone"
              />
              <span v-else class="italic text-muted-color">Sem categoria</span>
            </dd>
          </div>
          <div v-if="chamado.resolvidoEm">
            <dt class="text-muted-color mb-1">Resolvido em</dt>
            <dd><i class="pi pi-check-circle !text-xs mr-1"></i>{{ new Date(chamado.resolvidoEm).toLocaleString('pt-BR') }}</dd>
          </div>
          <div>
            <dt class="text-muted-color mb-1">Última atualização</dt>
            <dd><i class="pi pi-clock !text-xs mr-1"></i>{{ new Date(chamado.atualizadoEm).toLocaleString('pt-BR') }}</dd>
          </div>
        </dl>
      </section>
    </div>
  </div>
</template>
