import type { ContentType, ProjectStatus } from "./types";

export const CONTENT_TYPES: { value: ContentType; label: string; hint: string }[] = [
  { value: "noticias", label: "Notícias / atualidades", hint: "Pesquisa recente em vários veículos (inclusive internacionais), compara lados e só afirma o que 2+ fontes confirmam." },
  { value: "explicativo", label: "Explicativo / educacional", hint: "Ciência, física, história, como funciona. Fontes de referência, analogias e correção de mitos." },
  { value: "analise", label: "Análise / opinião", hint: "Futebol, basquete, mercado, cultura. Tese própria defendida com dados, ouvindo o outro lado." },
  { value: "narrativa", label: "Narrativa / histórias", hint: "Terror, mistério, casos. A pesquisa só inspira; o roteiro é 100% original." },
  { value: "lista", label: "Lista / curiosidades", hint: "Top N e curiosidades, cada item confirmado por fonte." },
  { value: "tutorial", label: "Tutorial / receita", hint: "Gastronomia, passo a passo, com medidas e cuidados." },
];

export const contentLabel = (v: string) => CONTENT_TYPES.find((c) => c.value === v)?.label ?? v;

export const PROJECT_STATUS: Record<ProjectStatus, { text: string; tone: "neutral" | "info" | "warn" | "ok" | "bad" }> = {
  pesquisando: { text: "Pesquisando", tone: "info" },
  aguardando_aprovacao: { text: "Aguardando aprovação", tone: "warn" },
  coletando: { text: "Coletando materiais", tone: "info" },
  materiais_prontos: { text: "Materiais prontos", tone: "ok" },
  erro: { text: "Erro", tone: "bad" },
  cancelado: { text: "Cancelado", tone: "neutral" },
};

export const PROJECT_BUSY: ProjectStatus[] = ["pesquisando", "coletando"];
