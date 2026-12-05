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
  description: string;
  library: Library | null;
  skill_md: string;
  study_status: "sem_estudo" | "estudando" | "pronto" | "erro";
  study_progress: string | null;
  study_error: string | null;
  created_at: string;
  updated_at: string;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Library = {
  resumo?: string;
  visual?: Record<string, any>;
  roteiro?: Record<string, any>;
  estatisticas?: Record<string, any>;
  gerado_em?: string;
};

export type Shot = {
  n: number;
  start_s: number;
  dur_s: number;
  frames: number;
  camera: { movimentos: string[]; zoom_total: number; pan_x: number; pan_y: number; easing: string; curva: number[] };
  movimento_elementos: number;
  paleta?: { hex: string; peso: number }[];
  thumb_key?: string;
};

export type InspirationVideo = {
  id: string;
  profile_id: string;
  youtube_url: string;
  title: string | null;
  r2_key: string | null;
  file_name: string | null;
  file_size: number | null;
  status: "aguardando_upload" | "enviado" | "analisando" | "pronto" | "erro";
  progress: string | null;
  duration_s: number | null;
  fps: number | null;
  frames: number | null;
  metrics: { shots: Shot[]; width?: number; height?: number } | null;
  visual: { fps_usado?: number; planos: Record<string, any>[] } | null;
  script: Record<string, any> | null;
  error: string | null;
  created_at: string;
};
/* eslint-enable @typescript-eslint/no-explicit-any */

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
  meta: { falhou?: boolean; erro?: string; pendente?: boolean; verificar_direitos?: boolean; [k: string]: unknown };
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
