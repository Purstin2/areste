// Central place for configuration. Every integration is optional:
// when a key is missing the app falls back to a demo/local behaviour.

const list = (v?: string) =>
  (v ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

export const env = {
  googleClientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "",
  demoMode: process.env.NEXT_PUBLIC_DEMO_MODE === "1",
  adminEmails: list(process.env.ADMIN_EMAILS),
  caktoSecret: process.env.CAKTO_WEBHOOK_SECRET ?? "",
  caktoCheckoutUrl: process.env.NEXT_PUBLIC_CAKTO_CHECKOUT_URL ?? "",
  supportWhatsapp: process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP ?? "",
  groqKey: process.env.GROQ_API_KEY ?? "",
  openaiKey: process.env.OPENAI_API_KEY ?? "",
  anthropicKey: process.env.ANTHROPIC_API_KEY ?? "",
  claudeModel: process.env.CLAUDE_MODEL ?? "claude-opus-5-5",
  youtubeKey: process.env.YOUTUBE_API_KEY ?? "",
  resendKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "Clipo <onboarding@resend.dev>",
  databaseUrl: process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? "",
  lateKey: process.env.LATE_API_KEY ?? "",
  r2: {
    accountId: process.env.R2_ACCOUNT_ID ?? "",
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
    bucket: process.env.R2_BUCKET ?? "",
  },
  graceDays: Number(process.env.ACCESS_GRACE_DAYS ?? 3),
};

export function integrationStatus() {
  return {
    google: Boolean(env.googleClientId),
    database: Boolean(env.databaseUrl),
    cakto: Boolean(env.caktoSecret),
    transcription: Boolean(env.groqKey || env.openaiKey),
    transcriptionProvider: env.groqKey ? "Groq Whisper" : env.openaiKey ? "OpenAI Whisper" : null,
    claude: Boolean(env.anthropicKey),
    youtube: Boolean(env.youtubeKey),
    email: Boolean(env.resendKey),
    late: Boolean(env.lateKey),
    r2: Boolean(env.r2.accountId && env.r2.accessKeyId && env.r2.secretAccessKey && env.r2.bucket),
    demoMode: env.demoMode,
  };
}

export type IntegrationStatus = ReturnType<typeof integrationStatus>;
