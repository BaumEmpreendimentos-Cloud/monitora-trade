import { base44 } from '@/api/base44Client';

/**
 * Backup completo dos dados do usuário.
 * Exporta as entidades financeiras do dono dos dados e as preferências do perfil
 * em um único arquivo JSON, capaz de recriar tudo depois.
 */

export const BACKUP_APP = 'Monitora Trade';
export const BACKUP_VERSAO = 1;

// Ordem de restauração: entidades "pai" primeiro, para remapear as referências
export const ENTIDADES_BACKUP = [
  { nome: 'GrupoOperacao', rotulo: 'Grupos de operações', refs: {} },
  { nome: 'Operacao', rotulo: 'Operações', refs: { grupo_id: 'GrupoOperacao' } },
  { nome: 'Dividendo', rotulo: 'Dividendos', refs: { grupo_id: 'GrupoOperacao' } },
  { nome: 'Alerta', rotulo: 'Alertas', refs: { grupo_id: 'GrupoOperacao', operacao_id: 'Operacao' } },
  { nome: 'AiSnapshotMercado', rotulo: 'Snapshots de mercado', refs: {} },
  { nome: 'AiAnalise', rotulo: 'Análises do comitê', refs: { snapshot_id: 'AiSnapshotMercado' } },
  { nome: 'AiOportunidade', rotulo: 'Oportunidades da Monitora AI', refs: { grupo_operacao_id: 'GrupoOperacao' } },
  {
    nome: 'AiResultadoSinal',
    rotulo: 'Resultados de sinais',
    refs: { oportunidade_id: 'AiOportunidade', operacao_grupo_id: 'GrupoOperacao' },
  },
  { nome: 'ApuracaoMensal', rotulo: 'Apurações mensais de IR', refs: {} },
  { nome: 'ConfiguracaoFiscal', rotulo: 'Configuração fiscal', refs: {} },
];

export const CAMPOS_PERFIL = [
  'monitora_ativos',
  'monitora_estrategias',
  'monitora_collar_meta',
  'monitora_capital_ref',
  'carousel_tickers',
  'tracked_tickers',
  'notif_push',
  'notif_email',
  'notif_inapp',
];

const CAMPOS_SISTEMA = ['id', 'created_by_id', 'created_date', 'updated_date'];
const TAMANHO_LOTE = 200;

async function buscarTodos(nome) {
  const entidade = base44.entities[nome];
  const registros = [];
  let cursor = null;

  for (let pagina = 0; pagina < 100; pagina += 1) {
    const opcoes = { limit: 200, sort: 'created_date' };
    if (cursor) opcoes.cursor = cursor;
    const resultado = await entidade.filter({}, opcoes);

    if (Array.isArray(resultado)) {
      registros.push(...resultado);
      break;
    }

    registros.push(...(resultado?.items || []));
    if (!resultado?.has_more || !resultado?.next_cursor) break;
    cursor = resultado.next_cursor;
  }

  return registros;
}

export async function contarRegistros() {
  const pares = await Promise.all(
    ENTIDADES_BACKUP.map(async (e) => [e.nome, await base44.entities[e.nome].count({})])
  );
  return Object.fromEntries(pares);
}

export async function coletarBackup(user) {
  const entidades = {};
  const resumo = {};

  for (const e of ENTIDADES_BACKUP) {
    const registros = await buscarTodos(e.nome);
    entidades[e.nome] = registros;
    resumo[e.nome] = registros.length;
  }

  const perfil = {};
  CAMPOS_PERFIL.forEach((campo) => {
    if (user?.[campo] !== undefined && user?.[campo] !== null) perfil[campo] = user[campo];
  });

  const total = Object.values(resumo).reduce((soma, n) => soma + n, 0);

  return {
    conteudo: {
      app: BACKUP_APP,
      versao: BACKUP_VERSAO,
      gerado_em: new Date().toISOString(),
      usuario_email: user?.email || null,
      perfil,
      entidades,
    },
    resumo,
    total,
  };
}

export function baixarBackup(conteudo) {
  const json = JSON.stringify(conteudo, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const data = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `monitora-trade-backup-${data}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function lerArquivoBackup(file) {
  const texto = await file.text();
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  if (!dados || dados.app !== BACKUP_APP || !dados.entidades) {
    throw new Error('Este arquivo não é um backup da Monitora Trade.');
  }
  return dados;
}

export function resumirConteudo(conteudo) {
  const entidades = conteudo?.entidades || {};
  return ENTIDADES_BACKUP.reduce((resumo, e) => {
    resumo[e.nome] = Array.isArray(entidades[e.nome]) ? entidades[e.nome].length : 0;
    return resumo;
  }, {});
}

export async function restaurarBackup(conteudo, { substituir = false, userId, onProgress } = {}) {
  if (!conteudo || conteudo.app !== BACKUP_APP || !conteudo.entidades) {
    throw new Error('Arquivo de backup inválido.');
  }

  const mapa = {};
  const criadosResumo = {};

  if (substituir) {
    for (const e of ENTIDADES_BACKUP) {
      onProgress?.({ etapa: `Removendo ${e.rotulo.toLowerCase()}…` });
      await base44.entities[e.nome].deleteMany({ created_by_id: userId });
    }
  }

  for (const e of ENTIDADES_BACKUP) {
    const registros = Array.isArray(conteudo.entidades[e.nome]) ? conteudo.entidades[e.nome] : [];
    mapa[e.nome] = {};
    criadosResumo[e.nome] = 0;
    if (!registros.length) continue;

    const preparados = registros.map((registro) => {
      const limpo = { ...registro };
      CAMPOS_SISTEMA.forEach((campo) => delete limpo[campo]);
      Object.entries(e.refs).forEach(([campo, alvo]) => {
        const idAntigo = limpo[campo];
        if (idAntigo && mapa[alvo]?.[idAntigo]) limpo[campo] = mapa[alvo][idAntigo];
      });
      return limpo;
    });

    for (let i = 0; i < preparados.length; i += TAMANHO_LOTE) {
      const lote = preparados.slice(i, i + TAMANHO_LOTE);
      onProgress?.({
        etapa: `Restaurando ${e.rotulo.toLowerCase()}…`,
        atual: i,
        total: preparados.length,
      });

      const criados = await base44.entities[e.nome].bulkCreate(lote);
      if (!Array.isArray(criados) || criados.length !== lote.length) {
        throw new Error(`Não foi possível restaurar ${e.rotulo.toLowerCase()}.`);
      }

      lote.forEach((_, indice) => {
        const idAntigo = registros[i + indice]?.id;
        if (idAntigo) mapa[e.nome][idAntigo] = criados[indice].id;
      });
      criadosResumo[e.nome] += criados.length;
    }
  }

  if (conteudo.perfil && typeof conteudo.perfil === 'object') {
    const perfil = {};
    CAMPOS_PERFIL.forEach((campo) => {
      if (conteudo.perfil[campo] !== undefined) perfil[campo] = conteudo.perfil[campo];
    });
    if (Object.keys(perfil).length) await base44.auth.updateMe(perfil);
  }

  return criadosResumo;
}