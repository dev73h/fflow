export type JobStatus = "queued" | "rendering" | "uploading" | "done" | "error" | "canceled";

export type Job = {
  id: string;
  kind: string;
  status: JobStatus;
  payload: Record<string, unknown>;
  output_key: string | null;
  error: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

export type ContentType = "noticias" | "explicativo" | "analise" | "narrativa" | "lista" | "tutorial";

export type Profile = {
  id: string;
  name: string;
  content_type: ContentType;
  niche: string;
  language: string;
  tone: string;
  target_minutes: number;
  rules: string;
  preferred_sources: string[];
  blocked_sources: string[];
  use_youtube: boolean;
  writer_model: string;
  created_at: string;
  updated_at: string;
};

export type ProjectStatus =
  | "pesquisando"
  | "aguardando_aprovacao"
  | "coletando"
  | "materiais_prontos"
  | "erro"
  | "cancelado";

export type Material = { tipo: "manchete" | "imagem" | "grafico"; descricao: string; url?: string };
export type Scene = {
  n: number;
  narracao: string;
  duracao_s: number;
  visual: string;
  fontes: string[];
  materiais: Material[];
};
export type Script = {
  titulo: string;
  titulos_alternativos?: string[];
  gancho?: string;
  cenas: Scene[];
  descricao_youtube?: string;
  tags?: string[];
  aviso_editor?: string;
  palavras?: number;
  duracao_estimada_s?: number;
};

export type Dossier = {
  resumo?: string;
  fatos?: { fato: string; fontes: string[]; confirmado?: boolean }[];
  angulos_existentes?: { quem: string; angulo: string; url?: string }[];
  contradicoes?: { ponto: string; versoes: string[] }[];
  o_que_o_publico_pergunta?: string[];
  lacunas?: string[];
  angulo_proposto?: string;
  titulos?: string[];
};

export type Project = {
  id: string;
  profile_id: string;
  topic: string;
  status: ProjectStatus;
  progress: string | null;
  dossier: Dossier | null;
  script: Script | null;
  error: string | null;
  created_at: string;
  updated_at: string;
};

export type Source = {
  id: string;
  project_id: string;
  kind: "artigo" | "youtube";
  url: string;
  title: string | null;
  outlet: string | null;
  published_at: string | null;
  summary: string | null;
  angle: string | null;
  data: Record<string, unknown>;
};

export type Asset = {
  id: string;
  project_id: string;
  scene: number | null;
  kind: "manchete" | "imagem" | "grafico" | "outro";
  r2_key: string | null;
  source_url: string | null;
  credit: string | null;
  license: "livre" | "editorial";
  description: string | null;
  meta: { falhou?: boolean; erro?: string; pendente?: boolean; [k: string]: unknown };
};

export type Suggestion = {
  id: string;
  profile_id: string;
  title: string;
  reason: string | null;
  refs: string[];
  used: boolean;
  created_at: string;
};
