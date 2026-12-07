import { Papel } from '@prisma/client';

export interface UsuarioAutenticado {
    id: number;
    papel: Papel;
    email?: string;
}

export interface DadosDoToken {
    id: number;
    iat?: number;
}

export interface RequisicaoAutenticada {
    headers: { authorization?: string };
    usuario?: UsuarioAutenticado;
}
