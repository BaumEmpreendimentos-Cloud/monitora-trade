import React, { useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Upload, Loader2, AlertTriangle, FileJson } from 'lucide-react';
import ResponsiveDialog from '@/components/ResponsiveDialog';
import { ENTIDADES_BACKUP, lerArquivoBackup, resumirConteudo } from '@/lib/backup';

const formatarData = (iso) => {
  if (!iso) return '';
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? '' : data.toLocaleString('pt-BR');
};

export default function CardRestaurarBackup({ onRestaurar, restaurando, progresso }) {
  const inputRef = useRef(null);
  const [conteudo, setConteudo] = useState(null);
  const [erro, setErro] = useState('');
  const [substituir, setSubstituir] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  const resumo = conteudo ? resumirConteudo(conteudo) : {};
  const total = Object.values(resumo).reduce((soma, n) => soma + n, 0);

  async function handleArquivo(evento) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!arquivo) return;
    setErro('');
    try {
      const dados = await lerArquivoBackup(arquivo);
      setConteudo(dados);
    } catch (err) {
      setConteudo(null);
      setErro(err.message || 'Não foi possível ler o arquivo.');
    }
  }

  async function handleConfirmar() {
    setConfirmar(false);
    await onRestaurar(conteudo, substituir);
    setConteudo(null);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5" /> Restaurar backup
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Envie um arquivo de backup da Monitora Trade para recriar seus dados. Os vínculos entre grupos,
          operações e alertas são refeitos automaticamente.
        </p>

        <input ref={inputRef} type="file" accept="application/json,.json" className="hidden" onChange={handleArquivo} />
        <Button variant="outline" className="min-h-[44px]" onClick={() => inputRef.current?.click()} disabled={restaurando}>
          <FileJson className="w-4 h-4 mr-2" /> Escolher arquivo de backup
        </Button>

        {erro && <p className="text-sm text-destructive">{erro}</p>}

        {conteudo && (
          <div className="space-y-3">
            <div className="rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground space-y-0.5">
              <p>Backup de {formatarData(conteudo.gerado_em)}</p>
              {conteudo.usuario_email && <p>Conta de origem: {conteudo.usuario_email}</p>}
              <p>{total} registro(s) no arquivo</p>
            </div>

            <div className="rounded-lg border divide-y max-h-56 overflow-y-auto">
              {ENTIDADES_BACKUP.filter((e) => resumo[e.nome] > 0).map((e) => (
                <div key={e.nome} className="flex items-center justify-between px-3 py-1.5 text-sm">
                  <span className="text-muted-foreground">{e.rotulo}</span>
                  <span className="tabular-nums font-medium">{resumo[e.nome]}</span>
                </div>
              ))}
              {!total && <p className="px-3 py-2 text-sm text-muted-foreground">O arquivo não contém registros.</p>}
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Como restaurar</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSubstituir(false)}
                  className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${!substituir ? 'border-primary bg-primary/5' : 'hover:bg-accent'}`}
                >
                  <span className="font-medium block">Adicionar aos dados atuais</span>
                  <span className="text-xs text-muted-foreground">Mantém o que já existe e inclui os registros do arquivo.</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubstituir(true)}
                  className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${substituir ? 'border-destructive bg-destructive/5' : 'hover:bg-accent'}`}
                >
                  <span className="font-medium block">Substituir meus dados</span>
                  <span className="text-xs text-muted-foreground">Apaga seus registros atuais dessas categorias antes de restaurar.</span>
                </button>
              </div>
            </div>

            {substituir && (
              <p className="text-xs text-destructive flex items-start gap-1">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                Seus dados atuais dessas categorias serão apagados antes da restauração. Gere um backup antes de continuar.
              </p>
            )}

            <Button
              onClick={() => setConfirmar(true)}
              disabled={restaurando || !total}
              variant={substituir ? 'destructive' : 'default'}
              className="min-h-[44px]"
            >
              {restaurando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
              {restaurando ? progresso?.etapa || 'Restaurando…' : 'Restaurar dados'}
            </Button>
          </div>
        )}

        <ResponsiveDialog
          open={confirmar}
          onOpenChange={setConfirmar}
          title="Confirmar restauração"
          footer={
            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirmar(false)}>Cancelar</Button>
              <Button variant={substituir ? 'destructive' : 'default'} size="sm" onClick={handleConfirmar}>
                Restaurar
              </Button>
            </div>
          }
        >
          <p className="text-sm text-muted-foreground">
            {substituir
              ? 'Seus registros atuais dessas categorias serão apagados e substituídos pelos do arquivo.'
              : 'Os registros do arquivo serão adicionados aos seus dados atuais.'}{' '}
            Serão restaurados {total} registro(s).
          </p>
        </ResponsiveDialog>
      </CardContent>
    </Card>
  );
}