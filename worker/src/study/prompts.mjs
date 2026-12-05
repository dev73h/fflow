// Prompts do estudo de vídeos de inspiração.

const fmtS = (s) => {
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(2).padStart(5, "0")}`;
};

/** Visão frame a frame de um trecho: o Gemini recebe todos os frames do trecho + a medição de cada plano. */
export function visualChunkPrompt(profile, chunk, fps) {
  const list = chunk.shots
    .map((s) => {
      const a = Math.max(0, s.start_frame - chunk.start_frame);
      const b = Math.min(chunk.frames, s.end_frame - chunk.start_frame + 1);
      return `Plano ${s.n}: segundos ${a}–${b} deste vídeo (${s.frames} frames, ${s.dur_s.toFixed(2)}s reais, começa em ${fmtS(s.start_s)} do original) · câmera medida: ${s.camera.movimentos.join("+")}${
        s.camera.movimentos[0] !== "parado" ? ` (zoom ${s.camera.zoom_total}, pan x ${s.camera.pan_x}, y ${s.camera.pan_y}, ${s.camera.easing})` : ""
      } · movimento dos elementos ${s.movimento_elementos}`;
    })
    .join("\n");
  return `Você é um diretor de arte e editor de vídeo analisando FRAME A FRAME um trecho de um vídeo de referência do canal "${profile.name}" (nicho: ${profile.niche || "geral"}).
O objetivo é documentar a linguagem visual para recriar o ESTILO (não copiar o conteúdo).

IMPORTANTE: este trecho foi "esticado": cada segundo deste vídeo é UM frame do original (o original roda a ${Math.round(fps)} fps). Então você está vendo TODOS os frames, um por um. Movimentos que aqui parecem lentos acontecem ${Math.round(fps)}× mais rápido no original — descreva como eles são no original (ex.: 12 frames = ${(12 / fps).toFixed(2)}s).

Os planos abaixo foram detectados por medição automática de todos os frames (cortes e números de câmera são exatos; use-os como verdade e descreva o que os números não mostram):
${list}

Para CADA plano, responda em português:
- enquadramento: plano (detalhe, close, médio, aberto, plano geral, tela cheia de gráfico/texto...)
- camera: como a câmera se move e como esse movimento é sentido (suave, brusco, parallax, câmera virtual 2.5D...)
- animacao: como os elementos/personagens se movem — quadros-chave, squash & stretch, se a animação é em 1s/2s/3s (quantos frames repetem), entradas e saídas, timing em frames
- textura: acabamento visual (flat, papel, grão, 3D, foto real, recorte, pintura, glow, sombra...)
- profundidade: camadas (fundo, meio, frente), desfoque, parallax, iluminação
- elementos: lista do que compõe a cena
- texto_na_tela: textos/legendas/números e como aparecem (fonte, cor, animação de entrada, em quantos frames)
- transicao_entrada: como este plano começa (corte seco, corte no movimento, fade, dissolve, wipe, zoom-through, whip pan, match cut, morph, glitch...) e quantos frames dura
- cores: cores dominantes e intenção (contraste, destaque)
- funcao: para que serve o plano na narrativa (mostrar dado, emoção, contexto, revelação, transição...)

JSON: {"planos": [{"n": 1, "enquadramento": "", "camera": "", "animacao": "", "textura": "", "profundidade": "", "elementos": [], "texto_na_tela": "", "transicao_entrada": "", "cores": "", "funcao": ""}]}
Inclua TODOS os planos listados (${chunk.shots.map((s) => s.n).join(", ")}).`;
}

/** Roteiro destrinchado e técnicas de retenção (vídeo inteiro, com áudio). */
export function scriptPrompt(profile) {
  return `Você é um roteirista especialista em retenção no YouTube. Assista/ouça o vídeo inteiro do canal de referência "${profile.name}" (nicho: ${profile.niche || "geral"}) e destrinche o roteiro para aprender as TÉCNICAS (não para copiar o conteúdo).

Responda em português, só JSON:
{
 "titulo_percebido": "",
 "duracao_s": 0,
 "palavras_por_minuto": 0,
 "estrutura": [{"inicio_s": 0, "fim_s": 0, "parte": "intro|contexto|desenvolvimento|virada|climax|recompensa|cta|outro", "resumo": "", "objetivo": ""}],
 "intro": {"duracao_s": 0, "tecnica": "como prende nos primeiros segundos", "frases_chave": ["trecho curto falado"], "promessa": "o que promete entregar"},
 "ganchos": [{"t_s": 0, "tipo": "pergunta|mistério|ameaça|contradição|número|promessa|teaser|cliffhanger", "como": "", "trecho": "frase curta"}],
 "loops_de_curiosidade": [{"abre_s": 0, "fecha_s": 0, "o_que": ""}],
 "potes_de_ouro": [{"t_s": 0, "entrega": "pequena recompensa entregue ao espectador", "por_que_funciona": ""}],
 "grande_recompensa": {"t_s": 0, "o_que": "", "como_foi_preparada": ""},
 "chamadas": [{"t_s": 0, "tipo": "inscrição|like|comentário|outro vídeo|produto", "como": ""}],
 "ritmo": {"tamanho_medio_frase": "", "variacao": "", "pausas": "", "musica_e_efeitos": "como trilha e efeitos sonoros acompanham"},
 "narracao": {"voz": "", "tom": "", "pessoa": "1ª/2ª/3ª", "recursos": ["humor", "suspense", "dados", "analogias"...]},
 "relacao_fala_imagem": "como o que é falado se conecta com o que aparece (literal, metafórico, antecipa, reforça...)",
 "tecnicas_de_retencao": ["lista das técnicas mais fortes, explicadas em 1 frase cada"]
}`;
}

/** Síntese: estatísticas medidas + análises dos vídeos → biblioteca + skill do canal. */
export function synthesisPrompt(profile, stats, visuals, scripts) {
  return {
    system:
      "Você é diretor criativo e roteirista-chefe. Transforma análises de vídeos de referência em um manual de estilo preciso e acionável para uma equipe (e para IAs) produzir vídeos novos com a mesma linguagem, sem copiar conteúdo. Usa os números medidos como regra. Responda só JSON.",
    user: `Canal: ${profile.name}
Nicho: ${profile.niche || "(geral)"}
Descrição do que o dono quer: ${profile.description || "(não informada)"}

ESTATÍSTICAS MEDIDAS EM TODOS OS FRAMES DOS VÍDEOS DE REFERÊNCIA (verdade, use os números):
${JSON.stringify(stats)}

ANÁLISE VISUAL POR PLANO (amostra):
${JSON.stringify(visuals)}

ROTEIROS DESTRINCHADOS:
${JSON.stringify(scripts)}

Monte a biblioteca do canal. JSON:
{
 "resumo": "a identidade do canal em 3 frases",
 "visual": {
  "ritmo_de_cortes": {"regra": "", "duracao_plano_s": {"mediana": 0, "min_tipico": 0, "max_tipico": 0}, "cortes_por_minuto": 0, "variacao": "quando acelera / quando segura"},
  "camera": {"regra": "", "movimentos": [{"tipo": "", "frequencia_pct": 0, "intensidade": "", "easing": "", "quando_usar": ""}]},
  "transicoes": [{"tipo": "", "frequencia_pct": 0, "quando_usar": ""}],
  "animacao": {"estilo": "", "timing": "", "como_personagens_se_movem": "", "entradas_saidas": ""},
  "textura_e_acabamento": "",
  "profundidade": "",
  "cores": {"paleta": [{"hex": "#000000", "uso": ""}], "regra": ""},
  "texto_na_tela": {"quando": "", "estilo": "", "animacao": ""},
  "tipos_de_cena": [{"nome": "", "descricao": "", "elementos": [], "quando_usar": ""}],
  "proibido": ["o que NÃO combina com o canal"]
 },
 "roteiro": {
  "estrutura": [{"parte": "", "duracao_pct": 0, "objetivo": "", "como": ""}],
  "intro": {"duracao_s": 0, "formula": "", "exemplos_de_padrao": [""]},
  "ganchos": {"frequencia": "a cada X segundos", "tipos": [{"tipo": "", "como": ""}]},
  "loops_de_curiosidade": {"regra": "", "exemplo_de_padrao": ""},
  "potes_de_ouro": {"frequencia": "", "regra": ""},
  "grande_recompensa": {"posicao": "", "como_preparar": ""},
  "chamadas": [{"tipo": "", "momento": "", "como": ""}],
  "narracao": {"palavras_por_minuto": 0, "tom": "", "pessoa": "", "frases": "", "recursos": []},
  "relacao_fala_imagem": ""
 },
 "skill_md": "O MANUAL DO CANAL em Markdown, em português, com seções: # Identidade · ## Roteiro (estrutura com tempos, fórmula da intro, ganchos e frequência, loops de curiosidade, potes de ouro, grande recompensa, chamadas, narração) · ## Visual (ritmo de cortes com números, câmera com números e easing, transições, animação, textura, profundidade, cores com hex, texto na tela, tipos de cena) · ## Checklist antes de aprovar · ## Nunca fazer. Regras curtas, imperativas, com números. É ele que as IAs vão seguir em roteiro, busca de imagem, geração, animação e edição."
}`,
  };
}
