import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Política de privacidade" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Política de privacidade"
      updated="16 de novembro de 2026"
      sections={[
        {
          h: "Dados que coletamos",
          p: [
            "Nome, e-mail e foto de perfil (quando você entra com o Google), status da assinatura recebido da plataforma de pagamento e métricas públicas das redes que você conectar.",
            "Seus vídeos ficam armazenados no seu próprio aparelho. Trechos de áudio são enviados temporariamente para transcrição e não são guardados.",
          ],
        },
        {
          h: "Como usamos",
          p: ["Para liberar seu acesso, gerar os cortes, mostrar o desempenho dos seus vídeos e melhorar as sugestões de gancho para você."],
        },
        {
          h: "Seus direitos (LGPD)",
          p: [
            "Você pode pedir a qualquer momento acesso, correção ou exclusão dos seus dados pelo e-mail suporte@clipo.app. Tokens de redes sociais são criptografados e apagados ao desconectar.",
            "Instruções de exclusão de dados exigidas pela Meta e pelo Google: envie a solicitação para o e-mail acima e todos os dados vinculados à sua conta serão removidos em até 15 dias.",
          ],
        },
      ]}
    />
  );
}
