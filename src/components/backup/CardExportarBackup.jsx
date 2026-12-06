import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download, Loader2, Database, CheckCircle2 } from 'lucide-react';
import { ENTIDADES_BACKUP } from '@/lib/backup';

const formatarData = (iso) => {
  if (!iso) return '';
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? '' : data.toLocaleString('pt-BR');
};

export default function CardExportarBackup({ contagens = {}, carregando, exportando, onExportar, ultimo }) {
  const total = Object.values(contagens).reduce((soma, n) => soma + (Number(n) || 0), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="w-5 h-5" /> Exportar backup
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Gera um arquivo com todas as suas operações, grupos, dividendos, alertas, análises da Monitora AI,
          apurações de imposto e suas preferências. Guarde o arquivo em local seguro.
        </p>

        <div className="rounded-lg border divide-y">
          {ENTIDADES_BACKUP.map((e) => (
            <div key={e.nome} className="flex items-center justify-between px-3 py-1.5 text-sm">
              <span className="text-muted-foreground">{e.rotulo}</span>
              <span className="tabular-nums font-medium">{carregando ? '…' : Number(contagens[e.nome] || 0)}</span>
            </div>
          ))}
          <div className="flex items-center justify-between px-3 py-2 text-sm bg-muted/40">
            <span className="font-medium">Total de registros</span>
            <span className="tabular-nums font-semibold">{carregando ? '…' : total}</span>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Inclui também os ativos monitorados, estratégias preferidas, meta do Colar Perfeito, capital de referência,
          tickers da barra de cotações e preferências de notificação.
        </p>

        <Button onClick={onExportar} disabled={exportando || carregando} className="min-h-[44px]">
          {exportando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
          {exportando ? 'Gerando arquivo…' : 'Baixar backup (.json)'}
        </Button>

        {ultimo && (
          <p className="text-xs text-emerald-700 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Último backup gerado em {formatarData(ultimo.em)} · {ultimo.total} registro(s).
          </p>
        )}
      </CardContent>
    </Card>
  );
}