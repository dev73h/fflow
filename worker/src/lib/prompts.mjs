// A "skill" de roteiro: regras por tipo de conteúdo + prompts de cada etapa.
// Multi-nicho: nada aqui é específico de um assunto; o perfil do canal traz nicho, tom e regras extras.

export const CONTENT_TYPES = {
  noticias: {
    label: "Notícias / atualidades",
    news: true,
    recentDays: 7,
    structure: "gancho com o fato mais forte → contexto rápido → o que aconteceu (fatos confirmados) → como cada lado/veículo está contando → o que ninguém está dizendo (ângulo próprio) → o que pode acontecer agora → fechamento",
    rules: [
      "Use apenas fatos confirmados por pelo menos 2 fontes independentes; o que só uma fonte diz deve ser dito como 'segundo [veículo]'.",
      "Priorize notícias dos últimos dias; deixe claro quando algo é antigo ou contexto.",
      "Compare como veículos de países/linhas editoriais diferentes cobrem o mesmo fato e aponte contradições.",
      "Nunca invente números, datas, nomes ou falas. Na dúvida, não afirme.",
      "Separe fato de análise: análise sempre sinalizada ('isso pode indicar', 'a leitura de especialistas é').",
      "Cite a fonte na narração quando o dado for forte ou polêmico.",
    ],
  },
  explicativo: {
    label: "Explicativo / educacional",
    news: false,
    structure: "pergunta-gancho → por que isso importa → explicação em camadas (do simples ao profundo) → exemplos concretos e analogias → erro comum / mito → resumo memorável → fechamento",
    rules: [
      "Toda afirmação técnica precisa estar apoiada nas fontes pesquisadas.",
      "Explique como para um público leigo e curioso: analogias do dia a dia, sem jargão sem explicação.",
      "Traga pelo menos um mito ou erro comum e corrija com base nas fontes.",
      "Prefira fontes de referência (universidades, órgãos oficiais, publicações especializadas).",
    ],
  },
  analise: {
    label: "Análise / opinião (esportes, mercado, cultura)",
    news: true,
    recentDays: 14,
    structure: "gancho com a tese → contexto e números → o que a maioria está dizendo → contraponto com dados → a tese do canal defendida com evidências → o que observar daqui pra frente → fechamento",
    rules: [
      "Opinião sempre apoiada em dados e fatos das fontes; deixe claro o que é opinião.",
      "Apresente o argumento mais forte do lado contrário antes de defender a tese.",
      "Números (estatísticas, valores, placares) só se estiverem nas fontes.",
    ],
  },
  narrativa: {
    label: "Narrativa / histórias (terror, mistério, casos)",
    news: false,
    structure: "abertura imersiva no meio da ação → apresentação do cenário e personagens → escalada de tensão → reviravolta → clímax → desfecho que fica na cabeça",
    rules: [
      "O roteiro é 100% original: a pesquisa serve só para inspiração, ambientação e detalhes verossímeis.",
      "Não copie enredos, nomes ou falas de histórias existentes.",
      "Se for baseado em caso real, separe claramente o que é registrado do que é dramatização.",
      "Escreva para ser ouvido: frases curtas, ritmo, suspense, descrições sensoriais.",
    ],
  },
  lista: {
    label: "Lista / curiosidades / top N",
    news: false,
    structure: "gancho com o item mais surpreendente (sem revelar tudo) → itens em ordem crescente de impacto → o melhor por último → fechamento",
    rules: [
      "Cada item precisa de pelo menos uma fonte que confirme a curiosidade.",
      "Evite itens óbvios ou repetidos em outros vídeos; traga o detalhe que surpreende.",
    ],
  },
  tutorial: {
    label: "Tutorial / receita / passo a passo",
    news: false,
    structure: "resultado final primeiro (o que a pessoa vai conseguir) → o que precisa → passo a passo numerado → erros comuns e dicas → fechamento",
    rules: [
      "Passos na ordem correta, com quantidades/medidas quando houver, confirmadas nas fontes.",
      "Avise sobre riscos e cuidados quando existirem.",
    ],
  },
};

export const typeOf = (profile) => CONTENT_TYPES[profile.content_type] ?? CONTENT_TYPES.explicativo;

const profileBlock = (p) => {
  const t = typeOf(p);
  return [
    `Canal: ${p.name}`,
    `Nicho: ${p.niche || "(geral)"}`,
    p.description ? `O que o canal quer: ${p.description}` : "",
    `Tipo de conteúdo: ${t.label}`,
    `Tom de voz: ${p.tone || "envolvente, claro e direto"}`,
    `Idioma do vídeo: português do Brasil`,
    `Regras do tipo:\n- ${t.rules.join("\n- ")}`,
    p.rules ? `Regras extras do canal:\n${p.rules}` : "",
    p.skill_md
      ? `SKILL DO CANAL (manual aprendido dos vídeos de inspiração — tem prioridade sobre as regras genéricas do tipo; siga à risca):\n${p.skill_md.slice(0, 12000)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
};

// ---------- 1. Planejar a pesquisa ----------
export function planPrompt(profile, topic, feedback) {
  const t = typeOf(profile);
  return {
    system:
      "Você é um produtor de pesquisa de um canal de vídeos. Planeja buscas que cobrem o tema por vários ângulos e fontes. Responda só JSON.",
    user: `${profileBlock(profile)}

Tema do vídeo: ${topic}
${feedback ? `Pedido de ajuste do editor (considere na pesquisa): ${feedback}\n` : ""}
Crie as buscas:
- "web": 5 a 7 buscas para a web. Cubra ângulos diferentes (fatos, contexto/histórico, dados, opiniões divergentes, desdobramentos). ${
      t.news
        ? "Como é notícia/atualidade, inclua buscas em inglês e em outros idiomas relevantes ao tema para pegar veículos internacionais."
        : "Inclua pelo menos 1 busca em inglês para fontes de referência."
    }
- "youtube": 2 buscas para encontrar os vídeos mais relevantes sobre o tema no YouTube (em português e inglês).

Para cada busca, "lang" é o idioma da busca (pt, en, es, fr, de, it...).
JSON: {"web": [{"q": "...", "lang": "pt"}], "youtube": [{"q": "...", "lang": "pt"}]}`,
  };
}

// ---------- 2. Gemini assiste um vídeo de referência ----------
export function videoPrompt(topic) {
  return `Você está analisando um vídeo do YouTube sobre o tema "${topic}" para um produtor que vai fazer um vídeo próprio sobre o mesmo assunto.
Responda em português, só JSON:
{
 "resumo": "o que o vídeo diz, em 3-5 frases",
 "lado_abordado": "qual a posição, viés ou recorte do vídeo",
 "argumentos": ["principais afirmações/argumentos, com números se houver"],
 "omissoes": ["o que o vídeo NÃO cobriu, simplificou demais ou pode estar errado"],
 "ganchos": ["como o vídeo prende a atenção (abertura, perguntas, ritmo)"],
 "formato": "estilo visual e de narração"
}`;
}

// ---------- 3. Dossiê ----------
export function dossierPrompt(profile, topic, articles, videos, feedback) {
  const arts = articles
    .map(
      (a, i) =>
        `[A${i + 1}] ${a.title} — ${a.outlet}${a.published_at ? ` (${a.published_at})` : ""}\nURL: ${a.url}\n${a.content}`,
    )
    .join("\n\n---\n\n");
  const vids = videos
    .map(
      (v, i) =>
        `[V${i + 1}] "${v.title}" — canal ${v.channel}${v.views ? `, ${v.views.toLocaleString("pt-BR")} views` : ""}\nURL: ${v.url}\nAnálise: ${JSON.stringify(v.analysis)}\nComentários mais relevantes: ${v.comments
          .slice(0, 12)
          .map((c) => c.text)
          .join(" | ")}`,
    )
    .join("\n\n");
  return {
    system:
      "Você é um editor-chefe de pesquisa rigoroso. Cruza fontes, separa fato de opinião, encontra contradições e lacunas. Nunca inventa nada que não esteja nas fontes. Responda só JSON.",
    user: `${profileBlock(profile)}

Tema: ${topic}
${feedback ? `Pedido de ajuste do editor: ${feedback}\n` : ""}
FONTES DA WEB:
${arts || "(nenhuma)"}

VÍDEOS DE REFERÊNCIA NO YOUTUBE:
${vids || "(nenhum)"}

Monte o dossiê. Use as URLs exatamente como aparecem acima.
JSON:
{
 "resumo": "o tema em 3 frases",
 "fatos": [{"fato": "...", "fontes": ["url", "url"], "confirmado": true}],
 "angulos_existentes": [{"quem": "veículo ou canal", "angulo": "como está contando", "url": "..."}],
 "contradicoes": [{"ponto": "...", "versoes": ["fonte X diz...", "fonte Y diz..."]}],
 "o_que_o_publico_pergunta": ["dúvidas e opiniões dos comentários"],
 "lacunas": ["o que ninguém está explicando bem"],
 "angulo_proposto": "o ângulo diferente que o NOSSO vídeo vai ter e por que é mais interessante",
 "titulos": ["5 opções de título chamativas e honestas, sem clickbait mentiroso"]
}
"confirmado" = true só se 2+ fontes independentes dizem o mesmo.`,
  };
}

// ---------- 4. Roteiro ----------
export function scriptPrompt(profile, topic, dossier, feedback) {
  const t = typeOf(profile);
  const minutes = profile.target_minutes || 10;
  const wpm = Number(profile.library?.roteiro?.narracao?.palavras_por_minuto) || 150;
  const words = Math.round(minutes * wpm);
  const rot = profile.library?.roteiro;
  return {
    system:
      "Você é um roteirista profissional de YouTube que escreve narração para ser OUVIDA (voz em off). Texto natural, ritmo bom, sem enrolação. Segue as regras do canal à risca e só usa fatos do dossiê. Responda só JSON.",
    user: `${profileBlock(profile)}

Tema: ${topic}
Duração-alvo: ${minutes} minutos (~${words} palavras de narração no total, somando todas as cenas).
Estrutura: ${rot?.estrutura?.length ? `a do canal (skill) — ${rot.estrutura.map((e) => `${e.parte} ~${e.duracao_pct}%`).join(" → ")}` : t.structure}
${rot ? `Aplique as técnicas de retenção da skill: fórmula da intro, ganchos na frequência indicada, loops de curiosidade abertos e fechados, potes de ouro até a grande recompensa, chamadas nos momentos indicados.\n` : ""}
${feedback ? `Pedido de ajuste do editor (prioridade máxima): ${feedback}\n` : ""}
DOSSIÊ:
${JSON.stringify(dossier)}

Escreva o roteiro dividido em cenas${rot ? " (o \"visual\" de cada cena deve seguir os tipos de cena, ritmo de cortes, câmera e transições da skill)" : " de 15 a 40 segundos"}. Para cada cena diga quais materiais visuais ela precisa:
- "manchete": print da manchete de uma matéria (informe a URL da matéria em "url")
- "imagem": foto/ilustração (descreva o que mostrar em "descricao"; se for de uma matéria específica, informe "url")
- "grafico": gráfico/número na tela (descreva os dados)

JSON:
{
 "titulo": "melhor título",
 "titulos_alternativos": ["...", "..."],
 "gancho": "primeira frase do vídeo (os 5 primeiros segundos)",
 "cenas": [
  {
   "n": 1,
   "narracao": "texto exato que será narrado",
   "duracao_s": 25,
   "visual": "o que aparece na tela",
   "fontes": ["url usada nesta cena"],
   "materiais": [{"tipo": "manchete|imagem|grafico", "descricao": "...", "url": "opcional"}]
  }
 ],
 "descricao_youtube": "descrição com resumo e lista de fontes",
 "tags": ["..."],
 "aviso_editor": "pontos que o editor deve conferir antes de aprovar (ex.: dado que só 1 fonte confirmou)"
}`,
  };
}

// ---------- Sugestão de pautas ----------
export function suggestPrompt(profile, articles, videos, recentTopics) {
  return {
    system: "Você é o editor de pauta de um canal de vídeos. Escolhe temas com potencial de audiência e que o canal consegue cobrir bem. Responda só JSON.",
    user: `${profileBlock(profile)}

O QUE ESTÁ EM ALTA NA WEB:
${articles.map((a) => `- ${a.title} (${a.outlet}) ${a.url}`).join("\n") || "(nada)"}

VÍDEOS RECENTES NO YOUTUBE SOBRE O NICHO:
${videos.map((v) => `- "${v.title}" — ${v.channel}${v.views ? `, ${v.views.toLocaleString("pt-BR")} views` : ""} ${v.url}`).join("\n") || "(nada)"}

Temas que o canal já fez recentemente (não repita): ${recentTopics.join("; ") || "(nenhum)"}

Sugira 6 pautas. JSON: {"pautas": [{"titulo": "tema do vídeo em uma frase", "motivo": "por que agora e por que vai funcionar", "refs": ["url"]}]}`,
  };
}
