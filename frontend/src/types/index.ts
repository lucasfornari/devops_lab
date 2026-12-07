import type { components, operations } from './api'

type Schemas = components['schemas']
type QueryDe<Operacao extends keyof operations> = NonNullable<operations[Operacao]['parameters']['query']>

export type Papel = Schemas['Papel']
export type StatusChamado = Schemas['StatusChamado']
export type OrdemChamados = Schemas['OrdemChamados']
export type AcaoAuditoria = Schemas['AcaoAuditoria']
export type FiltroAtribuicao = Schemas['FiltroAtribuicao']
export type TipoEvento = Schemas['TipoEvento']

export type Usuario = Schemas['UsuarioDto']
export type Categoria = Schemas['CategoriaDto']
export type Prioridade = Schemas['PrioridadeDto']
export type TipoChamado = Schemas['TipoChamadoDto']
export type Comentario = Schemas['ComentarioDto']
export type Chamado = Schemas['ChamadoDto']
export type PaginaChamados = Schemas['PaginaChamadosDto']
export type AuthResposta = Schemas['AutenticacaoRespostaDto']
export type LogAuditoria = Schemas['LogAuditoriaDto']
export type PaginaLogs = Schemas['PaginaLogsDto']
export type Dashboard = Schemas['DashboardDto']
export type ItemGrafico = Schemas['ItemGraficoDto']
export type EventoChamado = Schemas['EventoChamadoDto']

export type NovoChamado = Schemas['CriarChamadoDto']
export type EdicaoChamado = Schemas['AtualizarChamadoDto']
export type DadosCategoria = Schemas['SalvarCategoriaDto']
export type DadosPrioridade = Schemas['SalvarPrioridadeDto']
export type DadosTipo = Schemas['SalvarTipoDto']
export type NovoUsuario = Schemas['CriarUsuarioDto']
export type EdicaoUsuario = Schemas['AtualizarUsuarioDto']

export type FiltrosChamados = QueryDe<'ChamadosController_listar'>
export type FiltrosUsuarios = QueryDe<'UsuariosController_listar'>
export type FiltrosLogs = QueryDe<'AuditoriaController_listar'>
