import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import LayoutPrincipal from '@/layouts/LayoutPrincipal.vue'
import LayoutAutenticacao from '@/layouts/LayoutAutenticacao.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    {
      path: '/',
      component: LayoutPrincipal,
      meta: { requerAuth: true },
      children: [
        {
          path: '',
          name: 'chamados',
          component: () => import('@/views/ChamadosListView.vue'),
          meta: { titulo: 'Chamados' },
        },
        {
          path: 'chamados/novo',
          name: 'chamado-novo',
          component: () => import('@/views/ChamadoFormView.vue'),
          meta: { titulo: 'Novo chamado' },
        },
        {
          path: 'chamados/:id(\\d+)',
          name: 'chamado-detalhe',
          component: () => import('@/views/ChamadoDetailView.vue'),
          props: true,
          meta: { titulo: 'Chamado' },
        },
        {
          path: 'chamados/:id(\\d+)/editar',
          name: 'chamado-editar',
          component: () => import('@/views/ChamadoFormView.vue'),
          props: true,
          meta: { titulo: 'Editar chamado' },
        },
        {
          path: 'admin',
          component: () => import('@/views/admin/AdminView.vue'),
          meta: { papeis: ['ADMIN'], titulo: 'Administração' },
          children: [
            { path: '', redirect: { name: 'admin-dashboard' } },
            {
              path: 'dashboard',
              name: 'admin-dashboard',
              component: () => import('@/views/admin/DashboardView.vue'),
              meta: { titulo: 'Dashboard' },
            },
            {
              path: 'categorias',
              name: 'admin-categorias',
              component: () => import('@/views/admin/CategoriasAdminView.vue'),
              meta: { titulo: 'Categorias' },
            },
            {
              path: 'prioridades',
              name: 'admin-prioridades',
              component: () => import('@/views/admin/PrioridadesAdminView.vue'),
              meta: { titulo: 'Prioridades' },
            },
            {
              path: 'tipos',
              name: 'admin-tipos',
              component: () => import('@/views/admin/TiposAdminView.vue'),
              meta: { titulo: 'Tipos de chamado' },
            },
            {
              path: 'usuarios',
              name: 'admin-usuarios',
              component: () => import('@/views/admin/UsuariosAdminView.vue'),
              meta: { titulo: 'Usuários' },
            },
            {
              path: 'auditoria',
              name: 'admin-auditoria',
              component: () => import('@/views/admin/AuditoriaView.vue'),
              meta: { titulo: 'Auditoria' },
            },
          ],
        },
      ],
    },
    {
      path: '/',
      component: LayoutAutenticacao,
      meta: { somenteVisitante: true },
      children: [
        {
          path: 'login',
          name: 'login',
          component: () => import('@/views/LoginView.vue'),
          meta: { titulo: 'Entrar' },
        },
        {
          path: 'registrar',
          name: 'registrar',
          component: () => import('@/views/RegistroView.vue'),
          meta: { titulo: 'Criar conta' },
        },
      ],
    },
    {
      path: '/:caminho(.*)*',
      name: 'nao-encontrado',
      component: () => import('@/views/NaoEncontradoView.vue'),
      meta: { titulo: 'Página não encontrada' },
    },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  if (!auth.estaAutenticado) {
    return to.meta.requerAuth ? { name: 'login', query: { redirecionar: to.fullPath } } : true
  }
  if (to.meta.somenteVisitante) {
    return { name: 'chamados' }
  }

  if (!auth.usuario) {
    try {
      await auth.conferirSessao()
    } catch {
      auth.sair()
      return { name: 'login' }
    }
  }

  // Só esconde a tela; quem barra de verdade é o backend.
  const papel = auth.usuario?.papel
  if (to.meta.papeis && (!papel || !to.meta.papeis.includes(papel))) {
    return { name: 'chamados' }
  }
})

router.afterEach((to) => {
  document.title = to.meta.titulo ? `${to.meta.titulo} · Central de Chamados` : 'Central de Chamados'
})

export default router
