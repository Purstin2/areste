import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Termos de uso" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Termos de uso"
      updated="16 de novembro de 2026"
      sections={[
        {
          h: "1. O serviço",
          p: [
            "O Clipo é uma ferramenta por assinatura que transforma vídeos longos em cortes curtos, com legendas, enquadramento e métricas de desempenho das redes sociais conectadas.",
            "O processamento de vídeo acontece no navegador do usuário. Apenas o áudio necessário para a transcrição é enviado, de forma temporária, ao provedor de transcrição.",
          ],
        },
        {
          h: "2. Seu conteúdo",
          p: [
            "Você declara ter os direitos sobre os vídeos que envia, incluindo imagem, voz e trilhas. Cortes de conteúdo de terceiros (por exemplo, podcasts) exigem autorização do titular.",
            "Você é responsável pelo que publica nas redes sociais a partir dos cortes gerados.",
          ],
        },
        {
          h: "3. Assinatura e acesso",
          p: [
            "O acesso é liberado automaticamente para o e-mail usado na compra e mantido enquanto a assinatura estiver ativa. Em caso de atraso, há um período de carência de 3 dias.",
            "Reembolsos dentro dos 7 dias de garantia encerram o acesso. A franquia mensal de horas de vídeo não é cumulativa.",
          ],
        },
        {
          h: "4. Integrações",
          p: ["Ao conectar uma rede social, você autoriza o Clipo a ler métricas públicas e, quando solicitado, publicar em seu nome. Você pode desconectar a qualquer momento."],
        },
      ]}
    />
  );
}
