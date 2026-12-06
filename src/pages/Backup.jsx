import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import CardExportarBackup from '@/components/backup/CardExportarBackup';
import CardRestaurarBackup from '@/components/backup/CardRestaurarBackup';
import { contarRegistros, coletarBackup, baixarBackup, restaurarBackup } from '@/lib/backup';

export default function Backup() {
  const { user, checkUserAuth } = useAuth();
  const [contagens, setContagens] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [exportando, setExportando] = useState(false);
  const [restaurando, setRestaurando] = useState(false);
  const [progresso, setProgresso] = useState(null);
  const [ultimo, setUltimo] = useState(null);

  async function carregarContagens() {
    setCarregando(true);
    try {
      setContagens(await contarRegistros());
    } catch (erro) {
      toast({ title: 'Não foi possível contar os registros', description: erro?.message, variant: 'destructive' });
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarContagens();
  }, []);

  async function handleExportar() {
    setExportando(true);
    try {
      const { conteudo, total } = await coletarBackup(user);
      baixarBackup(conteudo);
      setUltimo({ em: conteudo.gerado_em, total });
      toast({ title: 'Backup gerado', description: `${total} registro(s) exportados no arquivo.` });
    } catch (erro) {
      toast({ title: 'Falha ao gerar o backup', description: erro?.message, variant: 'destructive' });
    } finally {
      setExportando(false);
    }
  }

  async function handleRestaurar(conteudo, substituir) {
    setRestaurando(true);
    setProgresso({ etapa: 'Preparando restauração…' });
    try {
      const criados = await restaurarBackup(conteudo, {
        substituir,
        userId: user?.id,
        onProgress: setProgresso,
      });
      const total = Object.values(criados).reduce((soma, n) => soma + n, 0);
      toast({ title: 'Backup restaurado', description: `${total} registro(s) restaurados.` });
      await checkUserAuth();
      await carregarContagens();
    } catch (erro) {
      toast({ title: 'Falha ao restaurar', description: erro?.message, variant: 'destructive' });
    } finally {
      setRestaurando(false);
      setProgresso(null);
    }
  }

  return (
    <div className="p-4 md:p-8">
      <div className="max-w-[1000px] mx-auto space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-bold">Backup dos dados</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Exporte uma cópia completa da sua conta e restaure quando precisar.
          </p>
        </div>

        <CardExportarBackup
          contagens={contagens}
          carregando={carregando}
          exportando={exportando}
          onExportar={handleExportar}
          ultimo={ultimo}
        />

        <CardRestaurarBackup
          onRestaurar={handleRestaurar}
          restaurando={restaurando}
          progresso={progresso}
        />

        <p className="text-xs text-muted-foreground flex items-start gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          O backup inclui apenas os seus dados. Compartilhamentos com outros usuários e mensagens internas não são copiados.
        </p>
      </div>
    </div>
  );
}