/* MINDSIDE — camada de dados 100% estática (compatível com GitHub Pages).
   Substitui o cliente da API FastAPI original: todos os dados ficam no localStorage do
   navegador e já vêm com um cenário de exemplo na primeira visita. Sem backend, sem build. */
const API_BASE = ""; // mantido por compatibilidade — não há servidor

/* ---- Motor Inteligente Local (interpreta texto livre direto no navegador, sem servidor) ---- */
const LocalMindsideEngine = (() => {
  const WEEKDAYS = {
    "segunda-feira": 0, segunda: 0,
    "terça-feira": 1, "terca-feira": 1, "terça": 1, terca: 1,
    "quarta-feira": 2, quarta: 2,
    "quinta-feira": 3, quinta: 3,
    "sexta-feira": 4, sexta: 4,
    "sábado": 5, sabado: 5,
    domingo: 6,
  };

  const ACTION_VERBS = [
    "preciso", "precisamos", "quero", "tenho", "temos", "devo", "devemos", "vou", "vamos",
    "falta", "lembrar", "terminar", "comprar", "fazer", "estudar", "revisar", "entregar",
    "enviar", "subir", "atualizar", "ler", "escrever", "preparar", "resolver", "mandar",
    "pagar", "agendar", "ligar", "buscar", "limpar", "arrumar", "organizar", "concluir",
    "finalizar", "ir", "assistir", "praticar", "corrigir", "implementar", "criar", "testar",
    "ver", "levar", "trazer", "pegar", "passar", "responder", "confirmar", "marcar",
    "visitar", "treinar", "correr", "montar", "editar", "publicar", "commitar", "checar",
    "baixar", "instalar", "pesquisar", "completar",
  ];

  const NOTE_TRIGGERS = [
    "ficou decidido", "ficou combinado", "ficou definido", "ficou acordado",
    ...ACTION_VERBS,
  ];

  const VERBS_ALT = ACTION_VERBS.slice().sort((a, b) => b.length - a.length).join("|");
  const SPLIT_REGEX = new RegExp(
    `(?:\\.{2,}|[.;\\n]+|,?\\s+(?:depois|em\\s+seguida|tamb[ée]m|al[ée]m\\s+disso)\\b|,\\s*(?:e\\s+)?(?=(?:eu\\s+|n[óo]s\\s+)?(?:${VERBS_ALT}|(?:o|a)\\s+[A-Za-zÀ-ÿ]{2,}\\s+(?:vai|ir[áa]|deve|precisa)|ficou\\b))|\\s+e\\s+(?=(?:eu\\s+|n[óo]s\\s+|tamb[ée]m\\s+|depois\\s+)?(?:${VERBS_ALT}|(?:o|a)\\s+[A-Za-zÀ-ÿ]{2,}\\s+(?:vai|ir[áa]|deve|precisa)|ficou\\b)))`,
    "i"
  );

  const TEMPORAL_SUFFIX_RE = new RegExp(
    "(?:\\s+(?:at[ée](?:\\s+(?:a|o))?|para(?:\\s+(?:a|o))?|antes\\s+d[aeo]s?|ainda|nesta|neste|na|no|em|pela|de))?" +
      "\\s*(?:\\b(?:pr[óo]xim[oa]|essa|esta)\\s+)?\\b(?:" +
      "segunda(?:-feira)?|ter[cç]a(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|s[aá]bado|domingo" +
      "|amanh[aã](?:\\s+(?:de\\s+manh[aã]|cedo|[àa]\\s+tarde|[àa]\\s+noite|tarde|noite))?" +
      "|ainda\\s+hoje|hoje(?:\\s+(?:cedo|[àa]\\s+tarde|[àa]\\s+noite|de\\s+manh[aã]|tarde|noite))?" +
      "|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?" +
      ")(?![A-Za-zÀ-ÿ0-9])(?:\\s+(?:de\\s+manh[aã]|cedo|[àa]s?\\s+\\d{1,2}(?:[:h]\\d{2}|h)?|[àa]\\s+tarde|[àa]\\s+noite))?.*$",
    "i"
  );

  function addDays(baseDate, offset) {
    const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset, 12, 0, 0, 0);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function nextWeekdayIso(baseDate, targetWd) {
    // Python weekday: Mon=0..Sun=6 | JS getDay: Sun=0..Sat=6
    const currentWd = (baseDate.getDay() + 6) % 7;
    let ahead = (targetWd - currentWd + 7) % 7;
    if (ahead === 0) ahead = 7;
    return addDays(baseDate, ahead);
  }

  function extractDeadlineIso(clause, baseDate = new Date()) {
    // normaliza acentos: \b do JavaScript não reconhece letras como "ã" ou "ç"
    const low = String(clause || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (/\bhoje\b/.test(low)) return addDays(baseDate, 0);
    if (/\bamanha\b/.test(low)) return addDays(baseDate, 1);
    for (const [word, idx] of Object.entries(WEEKDAYS)) {
      const asciiWord = word.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const re = new RegExp(`\\b${asciiWord}\\b`, "i");
      if (re.test(low)) return nextWeekdayIso(baseDate, idx);
    }
    return null;
  }

  function splitClauses(text) {
    const normalized = String(text || "").trim().replace(/\.{3,}/g, ". ");
    const parts = normalized.split(SPLIT_REGEX);
    const out = [];
    for (const part of parts) {
      const cleaned = (part || "")
        .trim()
        .replace(/^(?:e\s+|e,\s*|depois\s+|tamb[ée]m\s+)+/i, "")
        .replace(/^[\s,.-]+|[\s,.-]+$/g, "");
      if (cleaned.length >= 4) out.push(cleaned);
    }
    return out.length ? out.slice(0, 8) : [normalized];
  }

  function cleanActionTitle(clause) {
    let title = String(clause || "").trim();
    title = title.replace(
      /^(?:tamb[ée]m\s+)?(?:ficou\s+(?:decidido|combinado|acordado|definido)\s+que\s+(?:o\s+|a\s+)?|lembrete(?:\s+importante)?\s*:\s*|nota\s*:\s*)/i,
      ""
    );
    title = title.replace(
      /^([A-Za-zÀ-ÿ]{2,30})\s+(?:vai|ir[áa]|deve|precisa)\s+([a-zà-ÿ]{3,}(?:ar|er|ir)\b)/i,
      (_, person, verb) => `${person.charAt(0).toUpperCase() + person.slice(1)} ${verb.toLowerCase()}`
    );
    title = title.replace(
      /^(?:(?:eu|n[óo]s)\s+)?(?:tenho\s+que\s+|temos\s+que\s+|tenho\s+uma?\s+|tenho\s+|preciso\s+|precisamos\s+|quero\s+|vou\s+|vamos\s+|devo\s+|falta\s+)/i,
      ""
    );
    title = title.replace(TEMPORAL_SUFFIX_RE, "");
    title = title.replace(/\s+(?:[àa]s|as)\s+\d{1,2}(?:[:h]\d{2}|h)?.*$/i, "");
    title = title.replace(/\s+\b(?:at[ée]|para|ainda|na|no|em)\s*$/i, "");
    title = title.replace(/\s{2,}/g, " ").replace(/^[\s,.-]+|[\s,.-]+$/g, "");
    if (title.length < 3) title = String(clause || "").trim().slice(0, 120);
    return (title.charAt(0).toUpperCase() + title.slice(1)).slice(0, 120);
  }

  function inferPriorityDb(lower) {
    if (/\b(?:urgente|urg[êe]ncia|muito importante|importante|prazo final|apresenta[çc][ãa]o|defesa|prova|exame|entregar|entrega)\b/i.test(lower)) {
      return "alta";
    }
    if (/\b(?:comprar|caf[ée]|mercado|supermercado|feira|farm[áa]cia|[áa]gua|limpar|arrumar|lavar|passear|descansar)\b/i.test(lower)
      && !/\b(?:relat[óo]rio|estudar|trabalho|slides|c[óo]digo|github|revisar)\b/i.test(lower)) {
      return "baixa";
    }
    return "media";
  }

  function inferCategoryDb(lower) {
    if (/\b(?:prova|estudar|mat[ée]ria|faculdade|aula|banco de dados|sql|slides|programa[çc][ãa]o|matem[áa]tica)\b/i.test(lower)) return "estudo";
    if (/\b(?:relat[óo]rio|github|c[óo]digo|reuni[ãa]o|projeto|trabalho)\b/i.test(lower)) return "trabalho";
    if (/\b(?:treino|academia|corrida|m[ée]dico)\b/i.test(lower)) return "saude";
    if (/\b(?:cinema|festa|passeio)\b/i.test(lower)) return "lazer";
    if (/\b(?:comprar|caf[ée]|mercado)\b/i.test(lower)) return "pessoal";
    return "geral";
  }

  function hasActionObligation(clause) {
    const low = clause.toLowerCase();
    if (NOTE_TRIGGERS.some((t) => low.includes(t))) return true;
    return /\b(?:vai|ir[áa]|deve|precisa|vamos|temos)\s+[a-zà-ÿ]{3,}(?:ar|er|ir)\b/i.test(low);
  }

  function cleanStudyTopic(raw) {
    let cleaned = String(raw || "").trim();
    cleaned = cleaned.replace(/,?\s*\bestudando\b.*$/i, "");
    cleaned = cleaned.replace(/\s+\bpara\s+(?:uma\s+|um\s+|a\s+|o\s+)?(?:prova|exame|teste|concurso|avalia[çc][ãa]o|entrevista|vestibular|enem|trabalho|apresenta[çc][ãa]o)\b.*$/i, "");
    cleaned = cleaned.replace(/\b(?:em\s+\d+\s*dias?|\d+\s*(?:h|horas?|min|minutos?)(?:\s*(?:por|ao)\s*dia)?|por\s+dia)\b/gi, "");
    cleaned = cleaned.replace(/^(?:(?:eu\s+)?(?:preciso|quero|gostaria\s+de|vou)\s+)?(?:criar\s+(?:um\s+)?plano\s+de\s+estudos?\s+(?:de|sobre|para)\s+|aprender\s+|estudar\s+|revisar\s+|dominar\s+)/i, "");
    cleaned = cleaned.replace(/\s{2,}/g, " ").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "");
    if (cleaned.length < 3) cleaned = String(raw || "").trim().slice(0, 70);

    const acronyms = new Set(["sql", "api", "html", "css", "js", "ts", "poo", "json", "http", "git", "tcc", "bi", "ia", "ml", "ux", "ui"]);
    const lowerWords = new Set(["e", "em", "de", "da", "do", "das", "dos", "para", "com", "no", "na", "nos", "nas", "a", "o", "por"]);
    return cleaned
      .split(/\s+/)
      .map((tok, i) => {
        const low = tok.toLowerCase();
        if (acronyms.has(low)) return low.toUpperCase();
        if (i > 0 && lowerWords.has(low)) return low;
        return tok.charAt(0).toUpperCase() + tok.slice(1);
      })
      .join(" ")
      .slice(0, 90);
  }

  const COMPLEX_TASK_RE = /\b(?:prova|provas|exame|exames|avalia[çc][ãa]o|avalia[çc][õo]es|relat[óo]rio|relat[óo]rios|trabalho|trabalhos|projeto|projetos|sistema|sistemas|c[óo]digo|c[óo]digos|github|programar|programa[çc][ãa]o|implementar|api|sql|banco de dados|apresenta[çc][ãa]o|apresenta[çc][õo]es|slides?|semin[áa]rio|semin[áa]rios|estudar|estudando|estudo|estudos|revisar|revis[ãa]o|plano|planejar|planejamento|pesquisa|pesquisar|artigo|tcc|monografia|documenta[çc][ãa]o|arquitetura|deploy|refatorar|bug|organizar evento|faxina completa|curso|m[óo]dulo|exerc[íi]cios?|cap[íi]tulo|lista de|simulado)\b/i;

  const SIMPLE_TASK_RE = /\b(?:comprar(?:\s+[a-zà-ÿ0-9-]+){0,3}|ir\s+(?:ao\s+mercado|ao\s+supermercado|na\s+padaria|[àa]\s+padaria|[àa]\s+farm[áa]cia|ao\s+banco)|beber\s+[áa]gua|tomar\s+(?:[áa]gua|rem[ée]dio|vitamina|caf[ée])|ligar\s+para|telefonar(?:\s+para)?|pagar\s+(?:a\s+|o\s+)?(?:conta|boleto|fatura|luz|[áa]gua|internet|aluguel|cart[ãa]o)|enviar\s+(?:um\s+|o\s+)?(?:e-?mail|mensagem|[áa]udio)|mandar\s+(?:um\s+|o\s+)?(?:e-?mail|mensagem|zap|whatsapp|[áa]udio)|responder\s+(?:a\s+|o\s+)?(?:e-?mail|mensagem|whatsapp)|levar\s+(?:o\s+)?lixo|tirar\s+(?:o\s+)?lixo|lavar\s+(?:a\s+)?lou[çc]a|arrumar\s+(?:a\s+)?cama|buscar\s+encomenda|pegar\s+encomenda|agendar\s+consulta|marcar\s+consulta)\b/i;

  function isTaskComplex(titleOrObj, description = "", category = "geral") {
    const isObj = Boolean(titleOrObj && typeof titleOrObj === "object");
    const title = isObj ? (titleOrObj.title || titleOrObj.titulo || "") : String(titleOrObj || "");
    const desc = isObj ? (titleOrObj.description || "") : String(description || "");
    const cat = (isObj ? (titleOrObj.category || "geral") : String(category || "geral")).toLowerCase().trim();

    const titleLow = title.toLowerCase().trim();
    if (!titleLow) return false;

    const hasComplexInTitle = COMPLEX_TASK_RE.test(titleLow);
    const hasSimpleInTitle = SIMPLE_TASK_RE.test(titleLow);
    if (hasSimpleInTitle && !hasComplexInTitle) return false;
    if (hasComplexInTitle) return true;

    const descLow = desc.toLowerCase().trim();
    if (descLow && !hasSimpleInTitle && COMPLEX_TASK_RE.test(descLow)) return true;

    const words = titleLow.split(/\s+/).filter(Boolean);
    if (words.length <= 3 && cat !== "estudo" && cat !== "trabalho") return false;
    return true;
  }

  const GOAL_STOPWORDS = new Set([
    "para", "com", "sem", "uma", "uns", "umas", "dos", "das", "nos", "nas",
    "que", "por", "meu", "minha", "meus", "minhas", "seu", "sua", "sobre",
    "fazer", "preciso", "tenho", "quero", "vou", "devo", "hoje", "amanha",
    "sexta", "segunda", "terca", "quarta", "quinta", "sabado", "domingo",
    "ainda", "tudo", "mais", "menos", "entre", "tarefa", "estudar",
    "aprender", "revisar", "preparar", "terminar", "entrega", "entregar",
  ]);

  const GOAL_EXPANSIONS = {
    sql: ["banco", "dados", "queries", "joins", "subqueries", "prova"],
    banco: ["sql", "dados", "relacional", "modelagem"],
    dados: ["sql", "banco"],
    github: ["codigo", "projeto", "sistema", "git", "prototipo", "api"],
    codigo: ["github", "projeto", "sistema", "programacao", "api"],
    api: ["sistema", "projeto", "codigo", "backend", "github"],
    slides: ["apresentar", "apresentacao", "pitch", "seminario", "roteiro"],
    pitch: ["apresentar", "apresentacao", "slides", "roteiro"],
    roteiro: ["apresentar", "pitch", "slides", "seminario"],
    apresentar: ["slides", "pitch", "roteiro", "seminario"],
    sic: ["cientifica", "pesquisa", "apresentar", "mindside", "prototipo", "pitch"],
    tcc: ["monografia", "artigo", "pesquisa", "faculdade", "formatura"],
    relatorio: ["documento", "projeto", "pesquisa"],
  };

  function stripAccentsLower(s) {
    return String(s || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function meaningfulTokens(s) {
    const tokens = stripAccentsLower(s).match(/[a-z0-9]{3,}/g) || [];
    return new Set(tokens.filter((t) => !GOAL_STOPWORDS.has(t)));
  }

  function matchGoalIdLocal(title, description = "") {
    const goals = (typeof Api !== "undefined" && typeof Api.getCachedGoals === "function")
      ? Api.getCachedGoals().filter((g) => !g.status || g.status === "ativo")
      : [];
    if (!goals.length) return null;

    const taskTokens = meaningfulTokens(`${title} ${description}`);
    if (!taskTokens.size) return null;

    const expanded = new Set(taskTokens);
    for (const tok of taskTokens) {
      for (const syn of (GOAL_EXPANSIONS[tok] || [])) expanded.add(syn);
    }

    let bestId = null;
    let bestScore = 0;
    for (const g of goals) {
      if (g?.id == null) continue;
      const goalTokens = meaningfulTokens(`${g.title || ""} ${g.description || ""}`);
      if (!goalTokens.size) continue;
      let direct = 0;
      for (const tok of taskTokens) if (goalTokens.has(tok)) direct++;
      let extra = 0;
      for (const tok of expanded) if (!taskTokens.has(tok) && goalTokens.has(tok)) extra++;
      const score = direct * 2 + extra;
      if (score >= 2 && score > bestScore) {
        bestScore = score;
        bestId = g.id;
      }
    }
    return bestId;
  }

  function computeDomainSteps(title, description = "", category = "geral") {
    if (!isTaskComplex(title, description, category)) return [];
    const lower = `${title || ""} ${description || ""}`.toLowerCase();
    const catLow = String(category || "geral").toLowerCase();
    const isExamOrStudy =
      /\b(?:prova|provas|exame|avalia[çc][ãa]o|estud|mat[ée]ria|aula|exerc[íi]cios?|simulado|cap[íi]tulo|disciplina)\b/i.test(lower)
      || (catLow === "estudo" && !/\b(?:slides?|apresenta[çc][ãa]o|relat[óo]rio|trabalho|tcc)\b/i.test(lower));
    const isCodeOrDev = /\b(?:c[óo]digo|codigo|github|sistema|programar|programa[çc][ãa]o|implementar|api|deploy|bug|refatorar|servidor|frontend|backend)\b/i.test(lower);
    const isReportOrPres = /\b(?:relat[óo]rio|relatorio|apresenta[çc][ãa]o|apresentacao|trabalho|slides?|semin[áa]rio|tcc|artigo|monografia|documento|resenha|proposta)\b/i.test(lower);

    let tpl;
    if (isExamOrStudy) {
      tpl = [
        ["Revisar conceitos principais e anotações", 20],
        ["Resolver exercícios práticos do tema", 25],
        ["Anotar pontos de dúvida para revisão final", 15],
      ];
    } else if (isCodeOrDev) {
      tpl = [
        ["Estruturar lógica principal e requisitos", 20],
        ["Implementar código e testar funcionamento local", 25],
        ["Fazer commit e validar entrega", 15],
      ];
    } else if (isReportOrPres || /\b(?:projeto|sql|banco de dados)\b/i.test(lower)) {
      if (/\b(?:sql|banco de dados)\b/i.test(lower)) {
        tpl = [
          ["Revisar conceitos principais e anotações", 20],
          ["Resolver exercícios práticos do tema", 25],
          ["Anotar pontos de dúvida para revisão final", 15],
        ];
      } else {
        tpl = [
          ["Definir tópicos principais e estrutura", 20],
          ["Redigir conteúdo central e exemplos", 25],
          ["Revisar formatação e versão final", 15],
        ];
      }
    } else {
      tpl = [
        ["Listar itens prioritários e etapas de execução", 15],
        ["Executar etapa principal da atividade", 25],
        ["Conferir pendências finais e concluir", 15],
      ];
    }

    return tpl.map(([stepTitle, duration_min], idx) => ({
      id: `s_${Date.now()}_${idx + 1}`,
      title: stepTitle,
      duration_min,
      done: false,
    }));
  }

  function nextId(list) {
    const max = (list || []).reduce((acc, item) => Math.max(acc, Number(item?.id) || 0), 0);
    return max + 1;
  }

  return {
    isTaskComplex,
    matchGoalIdLocal,
    computeDomainSteps,
    splitClauses,
    cleanActionTitle,
    inferPriorityDb,
    inferCategoryDb,
    extractDeadlineIso,
    hasActionObligation,
    addDays,

    brainDump(text) {
      const clauses = splitClauses(text);
      const existing = Api.getCachedTasks();
      const created = [];
      clauses.forEach((cl) => {
        const low = cl.toLowerCase();
        const title = cleanActionTitle(cl);
        const cat = inferCategoryDb(low);
        const complex = isTaskComplex(title, cl, cat);
        const matchedGoalId = matchGoalIdLocal(title, cl);
        const task = {
          id: nextId([...existing, ...created]),
          title,
          description: cl,
          priority: inferPriorityDb(low),
          category: cat,
          category_id: null,
          goal_id: matchedGoalId,
          deadline: extractDeadlineIso(cl),
          duration: low.includes("prova") ? 60 : 30,
          status: "pendente",
          scheduled_date: null,
          scheduled_time: null,
          subtasks: [],
          precisa_destrinchar: complex,
        };
        created.push(task);
      });
      Api.cacheTasks([...created, ...existing]);
      return {
        items: created.map((t) => ({
          titulo: t.title,
          prioridade: t.priority === "alta" ? "Alta" : t.priority === "baixa" ? "Baixa" : "Média",
          prazo_sugerido: t.deadline,
          categoria: t.category,
          goal_id: t.goal_id,
          precisa_destrinchar: t.precisa_destrinchar,
        })),
        created_tasks: created,
        commentary: `${created.length} tarefa(s) identificada(s) e salva(s) localmente pelo MindSide.`,
        provider: "local_js_fallback",
        fallback_used: true,
      };
    },

    extractNotes(text) {
      const clauses = splitClauses(text);
      const existing = Api.getCachedTasks();
      const created = [];
      clauses.forEach((cl) => {
        if (!hasActionObligation(cl)) return;
        const low = cl.toLowerCase();
        const rawCat = inferCategoryDb(low);
        const cat = rawCat === "geral" ? "estudo" : rawCat;
        const title = cleanActionTitle(cl);
        const matchedGoalId = matchGoalIdLocal(title, cl);
        const task = {
          id: nextId([...existing, ...created]),
          title,
          description: cl,
          priority: inferPriorityDb(low),
          category: cat,
          category_id: null,
          goal_id: matchedGoalId,
          deadline: extractDeadlineIso(cl),
          duration: 30,
          status: "pendente",
          scheduled_date: null,
          scheduled_time: null,
          subtasks: [],
          precisa_destrinchar: isTaskComplex(title, cl, cat),
        };
        created.push(task);
      });
      if (!created.length) {
        const fbTitle = "Revisar pontos-chave da anotação";
        created.push({
          id: nextId(existing),
          title: fbTitle,
          description: text.slice(0, 180),
          priority: "media",
          category: "estudo",
          goal_id: matchGoalIdLocal(fbTitle, text.slice(0, 180)),
          deadline: null,
          duration: 30,
          status: "pendente",
          subtasks: [],
          precisa_destrinchar: true,
        });
      }
      Api.cacheTasks([...created, ...existing]);
      return {
        resumo_filtrado: `${created.length} ação(ões) extraída(s) localmente sem ruído.`,
        created_tasks: created,
        provider: "local_js_fallback",
        fallback_used: true,
      };
    },

    createStudyPlan(promptText) {
      const subject = cleanStudyTopic(promptText);
      const dMatch = promptText.match(/(\d+)\s*dias?/i);
      const hMatch = promptText.match(/(\d+)\s*(?:h|horas?)\b/i);
      const mMatch = promptText.match(/(\d+)\s*(?:min|minutos?)\b/i);
      const totalDays = dMatch ? Math.min(Math.max(parseInt(dMatch[1], 10), 2), 14) : 5;
      const dailyMin = hMatch
        ? Math.min(Math.max(parseInt(hMatch[1], 10) * 60, 20), 240)
        : (mMatch ? Math.min(Math.max(parseInt(mMatch[1], 10), 20), 240) : 60);

      const templates = [
        [
          `Fundamentos e mapa mental de ${subject}`,
          "Leia o básico sem travar nos detalhes e escreva um resumo de 1 página com suas palavras.",
          ["Identificar conceitos centrais e termos-chave", "Ler exemplos iniciais comentados", "Criar 5 perguntas rápidas de auto-teste"],
        ],
        [
          `Prática guiada e exercícios de ${subject}`,
          "Resolva 3 a 5 exercícios simples em sequência alternando teoria e prática.",
          ["Fazer 2 exercícios básicos com consulta", "Resolver 2 exercícios sem olhar o gabarito", "Anotar os erros mais comuns"],
        ],
        [
          `Aprofundamento e casos reais de ${subject}`,
          "Use técnica Feynman: explique em voz alta como resolver problemas intermediários.",
          ["Praticar casos intermediários do tema", "Conectar o tópico com problemas típicos de prova", "Revisar dúvidas da etapa anterior"],
        ],
        [
          `Consolidação cronometrada de ${subject}`,
          "Cronometre um bloco de exercícios mistos para ganhar fluência.",
          ["Bloco de prática cronometrada", "Corrigir falhas passo a passo", "Montar checklist de pontos críticos"],
        ],
        [
          `Simulado final e revisão ativa de ${subject}`,
          "Faça revisão espaçada priorizando apenas os pontos que ainda geram dúvida.",
          ["Simulado completo cronometrado", "Revisar exclusivamente erros e lacunas", "Descanso leve antes da avaliação"],
        ],
      ];

      const now = new Date();
      const stages = Array.from({ length: totalDays }, (_, idx) => {
        const tpl = templates[Math.min(idx, templates.length - 1)];
        return {
          index: idx,
          dia_ou_etapa: `Dia ${idx + 1}`,
          topico_principal: tpl[0],
          tempo_estimado_min: dailyMin,
          como_estudar: tpl[1],
          suggested_date: addDays(now, idx),
          task_id: null,
          subtopicos: tpl[2].map((s, j) => ({ id: `loc_${Date.now()}_${idx}_${j}`, title: s, done: false })),
        };
      });

      const plans = Api.getCachedStudyPlans();
      const plan = {
        id: nextId(plans),
        title: `Plano de Estudos — ${subject}`,
        goal_summary: `Dominar ${subject} em ${totalDays} etapas progressivas de ${dailyMin} min/dia.`,
        total_days: totalDays,
        daily_minutes: dailyMin,
        stages,
        provider_used: "local_js_fallback",
        created_at: new Date().toISOString(),
      };
      Api.cacheStudyPlans([plan, ...plans]);
      return { plan, provider: "local_js_fallback", fallback_used: true };
    },

    breakdownTask(taskId) {
      const tasks = Api.getCachedTasks();
      const target = tasks.find((t) => String(t.id) === String(taskId));
      if (!target) return null;

      if (!isTaskComplex(target.title, target.description, target.category)) {
        const msg = "Esta é uma tarefa rápida e direta — não precisa de sub-etapas!";
        return {
          task: target,
          skipped_simple: true,
          message: msg,
          dica_foco: msg,
          fallback_used: true,
        };
      }

      const steps = computeDomainSteps(target.title, target.description, target.category);
      target.subtasks = steps;
      Api.cacheTasks(tasks);
      return {
        task: target,
        skipped_simple: false,
        dica_foco: "Comece pela primeira etapa prática e avance sem sobrecarga.",
        fallback_used: true,
      };
    },

    dailyBriefing() {
      const pending = Api.getCachedTasks().filter((t) => t.status !== "concluida");
      if (!pending.length) {
        return {
          recomendacao_principal: "Sua lista de pendências está livre! Use a Caixa de Entrada Inteligente para organizar seu dia.",
          tarefa_foco_titulo: null,
          tarefa_foco_id: null,
          motivo_estrategico: "Nenhuma pendência no painel.",
          generated_at: new Date().toTimeString().slice(0, 5),
        };
      }
      const rank = { urgente: 0, alta: 1, media: 2, baixa: 3 };
      const sorted = [...pending].sort((a, b) => {
        const pa = rank[a.priority] ?? 2;
        const pb = rank[b.priority] ?? 2;
        if (pa !== pb) return pa - pb;
        return String(a.deadline || "9999").localeCompare(String(b.deadline || "9999"));
      });
      const top = sorted[0];
      return {
        recomendacao_principal: `Comece agora por "${top.title}". Ela possui maior prioridade${top.deadline ? ` e prazo (${top.deadline})` : ""}.`,
        tarefa_foco_titulo: top.title,
        tarefa_foco_id: top.id,
        motivo_estrategico: "Foco na tarefa de maior impacto.",
        generated_at: new Date().toTimeString().slice(0, 5),
      };
    },

    parseRoutineText(text) {
      const CANON_DAYS = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"];
      const DAY_IDX = {
        segunda: 0, seg: 0, terca: 1, ter: 1, quarta: 2, qua: 2,
        quinta: 3, qui: 3, sexta: 4, sex: 4, sabado: 5, sab: 5, domingo: 6, dom: 6,
      };
      const splitRe = /[,;\n.]+|\s+e\s+(?=(?:eu\s+|tamb[ée]m\s+)?(?:estudo|estudar|fa[çc]o|fazer|trabalho|trabalhar|treino|treinar|durmo|dormir|acordo|tenho|vou|almo[çc]o|janto|curso|aula|escola|faculdade))/i;
      const rangeRe = /(?:das?\s+)?(\d{1,2})(?::(\d{2})|h(\d{2})?)?\s*(?:às|as|até|ate|-)\s*(\d{1,2})(?::(\d{2})|h(\d{2})?)?/i;

      const extractDays = (clause) => {
        const low = stripAccentsLower(clause);
        if (/todos os dias|todo dia|diariamente|seg a dom|segunda a domingo/.test(low)) return [...CANON_DAYS];
        if (/fim de semana|fins de semana/.test(low)) return ["Sabado", "Domingo"];
        const days = [];
        const rm = low.match(/\b(seg(?:unda)?|ter(?:ca)?|qua(?:rta)?|qui(?:nta)?|sex(?:ta)?|sab(?:ado)?|dom(?:ingo)?)(?:-feira)?\s+(?:a|ate)\s+(seg(?:unda)?|ter(?:ca)?|qua(?:rta)?|qui(?:nta)?|sex(?:ta)?|sab(?:ado)?|dom(?:ingo)?)(?:-feira)?\b/);
        if (rm) {
          const k1 = Object.keys(DAY_IDX).find((k) => rm[1].startsWith(k));
          const k2 = Object.keys(DAY_IDX).find((k) => rm[2].startsWith(k));
          if (k1 && k2) {
            const i1 = DAY_IDX[k1], i2 = DAY_IDX[k2];
            if (i1 <= i2) for (let i = i1; i <= i2; i++) days.push(CANON_DAYS[i]);
            else {
              for (let i = i1; i < 7; i++) days.push(CANON_DAYS[i]);
              for (let i = 0; i <= i2; i++) days.push(CANON_DAYS[i]);
            }
          }
        }
        const matches = low.match(/\b(?:seg(?:unda)?|ter(?:ca)?|qua(?:rta)?|qui(?:nta)?|sex(?:ta)?|sab(?:ado)?|dom(?:ingo)?)(?:-feira)?\b/g) || [];
        for (const token of matches) {
          const clean = token.replace(/-feira$/, "");
          const k = Object.keys(DAY_IDX).find((p) => clean.startsWith(p));
          if (k && !days.includes(CANON_DAYS[DAY_IDX[k]])) days.push(CANON_DAYS[DAY_IDX[k]]);
        }
        return days.length ? days : CANON_DAYS.slice(0, 5);
      };

      const parts = String(text || "").split(splitRe).map((s) => s.trim()).filter((s) => s.length >= 3);
      const blocks = [];
      let nextBlkId = 1;

      parts.forEach((cl) => {
        const low = stripAccentsLower(cl);
        const days = extractDays(cl);
        let title = "Rotina fixa";
        let cat = "rotina";
        if (/durmo|dormir|sono/.test(low)) { title = "Sono / Descanso"; cat = "sono"; }
        else if (/curso tecnico/.test(low)) { title = "Curso técnico"; cat = "estudo"; }
        else if (/curso|faculdade|escola|aula/.test(low)) { title = "Aulas / Curso"; cat = "estudo"; }
        else if (/estud/.test(low)) { title = "Horário de Estudos"; cat = "estudo"; }
        else if (/trabalh|estagio|expediente/.test(low)) { title = "Trabalho"; cat = "trabalho"; }
        else if (/academia|treino|corrida/.test(low)) { title = "Treino / Saúde"; cat = "saude"; }

        const rm = cl.match(rangeRe);
        if (rm) {
          const sh = parseInt(rm[1], 10), sm = parseInt(rm[2] || rm[3] || "0", 10);
          const eh = parseInt(rm[4], 10), em = parseInt(rm[5] || rm[6] || "0", 10);
          if (sh <= 23 && sm <= 59 && eh <= 24 && em <= 59) {
            const st = `${String(sh).padStart(2, "0")}:${String(sm).padStart(2, "0")}`;
            const et = eh === 24 ? "23:59" : `${String(eh).padStart(2, "0")}:${String(em).padStart(2, "0")}`;
            days.forEach((d) => blocks.push({ id: nextBlkId++, title, day_of_week: d, start_time: st, end_time: et, category: cat }));
            return;
          }
        }

        const smMatch = cl.match(/\b(?:durmo|dormir|sono)\s+(?:[àa]s|por volta das?)?\s*(\d{1,2})(?::(\d{2})|h(\d{2})?)?/i);
        if (smMatch) {
          const sh = parseInt(smMatch[1], 10), mn = parseInt(smMatch[2] || smMatch[3] || "0", 10);
          if (sh <= 23 && mn <= 59) {
            const sleepDays = /seg|ter|qua|qui|sex|sab|dom/i.test(cl) ? days : [...CANON_DAYS];
            const st = `${String(sh).padStart(2, "0")}:${String(mn).padStart(2, "0")}`;
            sleepDays.forEach((d) => blocks.push({ id: nextBlkId++, title: "Sono / Descanso", day_of_week: d, start_time: st, end_time: "23:59", category: "sono" }));
          }
        }
      });

      const result = {
        routine_text: String(text || "").trim(),
        blocks,
        has_routine: Boolean(String(text || "").trim() || blocks.length),
        summary: `${blocks.length} bloco(s) fixo(s) de rotina identificado(s) localmente.`,
        provider: "local_js_fallback",
        fallback_used: true,
      };
      Api.cacheRoutine(result);
      return result;
    },

    breakdownGoal(goalId, payload = {}) {
      const goals = Api.getCachedGoals();
      const goal = goals.find((g) => String(g.id) === String(goalId));
      const title = goal?.title || "Objetivo";
      const desc = goal?.description || "";
      const combined = stripAccentsLower(`${title} ${desc}`);

      let suggested = payload?.selected_tasks;
      if (!Array.isArray(suggested) || !suggested.length) {
        if (/aprendiz|vaga|estagio|emprego|entrevista|carreira|curriculo|\bti\b/.test(combined)) {
          suggested = [
            { titulo: `Atualizar currículo destacando habilidades para ${title.slice(0, 65)}`, prioridade: "Alta", categoria: "trabalho", duracao_min: 40, resumo: "Liste experiências, cursos e projetos alinhados à vaga." },
            { titulo: "Organizar LinkedIn e portfólio no GitHub com projetos práticos", prioridade: "Alta", categoria: "trabalho", duracao_min: 35, resumo: "Deixe resumo e repositórios claros para recrutadores." },
            { titulo: "Mapear vagas abertas e enviar candidaturas direcionadas", prioridade: "Alta", categoria: "trabalho", duracao_min: 45, resumo: "Separe ao menos 5 oportunidades compatíveis." },
            { titulo: "Treinar perguntas frequentes de entrevista e pitch pessoal", prioridade: "Média", categoria: "trabalho", duracao_min: 30, resumo: "Estruture respostas objetivas sobre aprendizados." },
          ];
        } else if (/prova|passar|banco de dados|sql|estudar|materia|disciplina|vestibular|enem|concurso|curso/.test(combined)) {
          suggested = [
            { titulo: `Mapear ementa e tópicos prioritários de ${title.slice(0, 65)}`, prioridade: "Alta", categoria: "estudo", duracao_min: 35, resumo: "Liste os assuntos de maior peso nas avaliações." },
            { titulo: `Revisar conceitos centrais e montar resumo prático de ${title.slice(0, 55)}`, prioridade: "Alta", categoria: "estudo", duracao_min: 45, resumo: "Foque nos conceitos essenciais." },
            { titulo: `Resolver lista de exercícios e provas anteriores de ${title.slice(0, 50)}`, prioridade: "Alta", categoria: "estudo", duracao_min: 50, resumo: "Identifique erros recorrentes e consolide a prática." },
            { titulo: "Realizar simulado cronometrado e revisar lacunas finais", prioridade: "Média", categoria: "estudo", duracao_min: 40, resumo: "Valide o domínio do conteúdo antes da prova." },
          ];
        } else {
          suggested = [
            { titulo: `Definir plano semanal e marcos iniciais para ${title.slice(0, 65)}`, prioridade: "Alta", categoria: "pessoal", duracao_min: 30, resumo: "Estabeleça o primeiro passo prático." },
            { titulo: `Executar etapa principal de ${title.slice(0, 60)}`, prioridade: "Alta", categoria: "pessoal", duracao_min: 45, resumo: "Avance na entrega de maior impacto." },
            { titulo: `Revisar progresso e concluir pendências de ${title.slice(0, 55)}`, prioridade: "Média", categoria: "pessoal", duracao_min: 35, resumo: "Feche os detalhes finais da meta." },
          ];
        }
      }

      const created = [];
      if (payload?.auto_create) {
        const existing = Api.getCachedTasks();
        let nextTId = nextId(existing);
        suggested.forEach((it) => {
          created.push({
            id: nextTId++,
            goal_id: Number(goalId),
            title: String(it.titulo || it.title || "").slice(0, 200),
            description: String(it.resumo || it.description || ""),
            priority: String(it.prioridade || it.priority || "media").toLowerCase().includes("alta") ? "alta" : "media",
            category: String(it.categoria || it.category || "geral").toLowerCase(),
            deadline: null,
            duration: Number(it.duracao_min || 35),
            status: "pendente",
            subtasks: [],
            time_spent_seconds: 0,
            precisa_destrinchar: true,
          });
        });
        Api.cacheTasks([...created, ...existing]);
      }

      return {
        goal: goal || { id: Number(goalId), title },
        suggested_tasks: suggested,
        estrategia_objetivo: `Meta dividida em ${suggested.length} tarefas práticas conectadas.`,
        created_tasks: created,
        provider: "local_js_fallback",
        fallback_used: true,
      };
    },
  };
})();


/* =====================================================================
   BANCO DE DADOS LOCAL (localStorage) + helpers de agenda
   Tudo roda no navegador: nada é enviado a servidor algum.
   ===================================================================== */
const LS = (() => {
  try {
    const probe = "__mindside_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    // Navegação privada / armazenamento bloqueado: usa memória (dura só até fechar a aba)
    const mem = new Map();
    return {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => { mem.set(k, String(v)); },
      removeItem: (k) => { mem.delete(k); },
    };
  }
})();

const DB_KEYS = {
  tasks: "mindside_cached_tasks",
  goals: "mindside_goals_cache_v1",
  plans: "mindside_study_plans",
  routine: "mindside_routine_v1",
  briefing: "mindside_daily_briefing",
  timers: "mindside_task_timers_v1",
  chat: "mindside_ai_chat_history_v1",
  appts: "mindside_appointments_v1",
  slots: "mindside_availability_v1",
  cats: "mindside_categories_v1",
  suggs: "mindside_suggestions_v1",
  decisions: "mindside_decisions_v1",
  validations: "mindside_validations_v1",
  history: "mindside_history_v1",
  seeded: "mindside_demo_seeded_v1",
  accounts: "mindside_demo_accounts_v1",
};

const DEFAULT_CATEGORIES = [
  { name: "Estudo", slug: "estudo", tipo_categoria: "Estudo", color: "#4fb2ff", description: "Provas, aulas, leituras e trabalhos acadêmicos" },
  { name: "Trabalho", slug: "trabalho", tipo_categoria: "Trabalho", color: "#f0c93a", description: "Reuniões, projetos e entregas profissionais" },
  { name: "Saúde & Treino", slug: "saude", tipo_categoria: "Saude", color: "#2be6a0", description: "Academia, corrida, consultas e bem-estar" },
  { name: "Lazer", slug: "lazer", tipo_categoria: "Lazer", color: "#ff9a4c", description: "Descanso, cultura, amigos e hobbies" },
  { name: "Pessoal", slug: "pessoal", tipo_categoria: "Pessoal", color: "#b07bff", description: "Organização doméstica e compromissos pessoais" },
  { name: "Geral", slug: "geral", tipo_categoria: "Outros", color: "#7c8ea0", description: "Atividades gerais da rotina" },
];

const DAY_PT = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"];
const DAY_ASCII = ["segunda", "terca", "quarta", "quinta", "sexta", "sabado", "domingo"];

function dbRead(key, fallback) {
  try {
    const raw = LS.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
function dbWrite(key, value) {
  try { LS.setItem(key, JSON.stringify(value)); } catch { /* cota excedida */ }
}
function pad2(n) { return String(n).padStart(2, "0"); }
function isoFromDate(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function parseIso(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}
function isoAdd(iso, n) { const d = parseIso(iso); d.setDate(d.getDate() + n); return isoFromDate(d); }
function isoToday() { return isoFromDate(new Date()); }
function weekdayIdx(iso) { return (parseIso(iso).getDay() + 6) % 7; }
function nowHM() { const d = new Date(); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
function hm(t) { return t ? String(t).slice(0, 5) : ""; }
function hms(t) { if (!t) return null; const s = String(t); return s.length === 5 ? `${s}:00` : s.slice(0, 8); }
function toMin(t) {
  if (!t) return null;
  const [h, m] = String(t).slice(0, 5).split(":").map(Number);
  return (Number.isNaN(h) || Number.isNaN(m)) ? null : h * 60 + m;
}
function fromMin(m) {
  const v = Math.max(0, Math.min(Math.round(m), 1439));
  return `${pad2(Math.floor(v / 60))}:${pad2(v % 60)}`;
}
function overlaps(aS, aE, bS, bE) { return aS < bE && bS < aE; }
function normAscii(s) {
  return String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}
function nextIdOf(list) {
  return (list || []).reduce((acc, it) => Math.max(acc, Number(it?.id) || 0), 0) + 1;
}
function fail(status, message, raw = null) { throw { status, message, raw }; }
function failConflict(conflicts, message = "Conflito de horário detectado.") {
  fail(409, message, { detail: { message, conflicts } });
}

function addHistory(action, description, whenIso = null) {
  const list = dbRead(DB_KEYS.history, []);
  list.unshift({
    id: nextIdOf(list),
    action,
    description,
    created_at: whenIso || new Date().toISOString(),
  });
  dbWrite(DB_KEYS.history, list.slice(0, 200));
}

function ensureCategories() {
  let cats = dbRead(DB_KEYS.cats, null);
  if (!Array.isArray(cats) || !cats.length) {
    cats = DEFAULT_CATEGORIES.map((c, i) => ({ id: i + 1, ...c }));
    dbWrite(DB_KEYS.cats, cats);
  }
  return cats;
}

/* Conflitos entre compromissos, tarefas agendadas e blocos de rotina fixa */
function conflictsFor(dateIso, startHM, endHM, { ignoreApptId = null, ignoreTaskId = null } = {}) {
  const out = [];
  const s = toMin(startHM);
  const e = toMin(endHM);
  if (!dateIso || s === null || e === null) return out;

  dbRead(DB_KEYS.appts, []).forEach((a) => {
    if (a.date !== dateIso) return;
    if (ignoreApptId !== null && String(a.id) === String(ignoreApptId)) return;
    if (overlaps(s, e, toMin(a.start_time), toMin(a.end_time))) {
      out.push({ type: "appointment", id: a.id, title: a.title, start_time: hm(a.start_time), end_time: hm(a.end_time) });
    }
  });

  dbRead(DB_KEYS.tasks, []).forEach((t) => {
    if (t.scheduled_date !== dateIso || !t.scheduled_time || t.status === "concluida") return;
    if (ignoreTaskId !== null && String(t.id) === String(ignoreTaskId)) return;
    const ts = toMin(t.scheduled_time);
    const te = Math.min(ts + (Number(t.duration) || 30), 1439);
    if (overlaps(s, e, ts, te)) {
      out.push({ type: "task", id: t.id, title: t.title, start_time: hm(t.scheduled_time), end_time: fromMin(te) });
    }
  });

  const dayName = DAY_PT[weekdayIdx(dateIso)];
  const routine = dbRead(DB_KEYS.routine, { blocks: [] });
  (routine.blocks || []).forEach((b) => {
    if (b.day_of_week !== dayName) return;
    if (overlaps(s, e, toMin(b.start_time), toMin(b.end_time))) {
      out.push({ type: "routine", id: b.id, title: `Rotina fixa: ${b.title}`, start_time: hm(b.start_time), end_time: hm(b.end_time) });
    }
  });
  return out;
}

function taskConflicts(dateIso, startHM, durationMin, ignoreTaskId = null) {
  const s = toMin(startHM);
  if (s === null) return [];
  return conflictsFor(dateIso, startHM, fromMin(s + (Number(durationMin) || 30)), { ignoreTaskId });
}

function withinAvailability(dateIso, startHM, endHM) {
  const dayName = DAY_PT[weekdayIdx(dateIso)];
  const slots = dbRead(DB_KEYS.slots, []).filter((sl) => sl.day_of_week === dayName && sl.status === "Ativo");
  if (!slots.length) return true;
  const s = toMin(startHM);
  const e = toMin(endHM);
  return slots.some((sl) => toMin(sl.start_time) <= s && e <= toMin(sl.end_time));
}

function findNextFreeSlot(startIso, durationMin, afterHM = null) {
  const dur = Math.max(15, Number(durationMin) || 30);
  const slots = dbRead(DB_KEYS.slots, [])
    .filter((s) => s.status === "Ativo")
    .sort((a, b) => toMin(a.start_time) - toMin(b.start_time));

  if (slots.length) {
    const byDay = {};
    slots.forEach((s) => { (byDay[normAscii(s.day_of_week)] ||= []).push(s); });
    for (let off = 0; off < 14; off++) {
      const day = isoAdd(startIso, off);
      const key = DAY_ASCII[weekdayIdx(day)];
      for (const slot of (byDay[key] || [])) {
        const sMin = toMin(slot.start_time);
        const eMin = toMin(slot.end_time);
        let cur = sMin;
        if (off === 0 && afterHM) {
          const minAfter = toMin(afterHM) + 30;
          if (cur < minAfter) cur = Math.ceil(minAfter / 30) * 30;
        }
        while (cur + dur <= eMin && cur + dur < 1440) {
          if (!conflictsFor(day, fromMin(cur), fromMin(cur + dur)).length) {
            return { date: day, time: fromMin(cur) };
          }
          cur += 30;
        }
      }
    }
  }

  const hours = [9, 10, 11, 14, 15, 16, 17, 18, 19, 20];
  for (let off = 0; off < 7; off++) {
    const day = isoAdd(startIso, off);
    for (const h of hours) {
      if (off === 0 && afterHM && h <= Number(String(afterHM).slice(0, 2))) continue;
      const endMin = h * 60 + dur;
      if (endMin >= 1440) continue;
      if (!conflictsFor(day, fromMin(h * 60), fromMin(endMin)).length) {
        return { date: day, time: fromMin(h * 60) };
      }
    }
  }
  return { date: isoAdd(startIso, 1), time: "14:00" };
}

function recalcGoalProgress(goalId) {
  if (goalId === null || goalId === undefined || goalId === "") return;
  const goals = dbRead(DB_KEYS.goals, []);
  const goal = goals.find((g) => String(g.id) === String(goalId));
  if (!goal) return;
  const linked = dbRead(DB_KEYS.tasks, []).filter((t) => String(t.goal_id) === String(goalId));
  if (!linked.length) return;
  const done = linked.filter((t) => t.status === "concluida").length;
  goal.progress = Math.round((done / linked.length) * 100);
  if (goal.progress === 100) goal.status = "concluido";
  else if (goal.status === "concluido") goal.status = "ativo";
  dbWrite(DB_KEYS.goals, goals);
}
function recalcAllGoals() {
  dbRead(DB_KEYS.goals, []).forEach((g) => recalcGoalProgress(g.id));
}

function normalizeTask(t) {
  const out = { ...t };
  out.subtasks = Array.isArray(t.subtasks) ? t.subtasks : [];
  out.time_spent_seconds = Number(t.time_spent_seconds || t.tempo_gasto_segundos || 0);
  out.tempo_gasto_segundos = out.time_spent_seconds;
  out.precisa_destrinchar = LocalMindsideEngine.isTaskComplex(t.title || "", t.description || "", t.category || "geral");
  return out;
}

/* ---- Interpretador local de texto livre do Assistente (substitui a IA do servidor) ---- */
const EVENT_RE = /\b(?:consulta|reuni[ãa]o|aula|prova|exame|entrevista|encontro|dentista|m[ée]dico|call|apresenta[çc][ãa]o|defesa|treino|academia|jantar|almo[çc]o|cinema|show|festa|workshop|palestra|mentoria|plant[ãa]o|visita|compromisso)\b/i;

function extractDuration(text) {
  const re = /(?:\b(?:por|durante)\s+)?(\d+(?:[.,]\d+)?)\s*(horas?|h|minutos?|min)\b/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    const isHour = /^h/i.test(m[2]);
    const hasPrep = /^(?:por|durante)\b/i.test(m[0]);
    // "14h" sem "por/durante" é horário, não duração
    if (isHour && !hasPrep) continue;
    const val = parseFloat(m[1].replace(",", "."));
    const minutes = Math.round(isHour ? val * 60 : val);
    if (minutes < 5 || minutes > 720) continue;
    return { minutes, rest: text.replace(m[0], " ") };
  }
  return { minutes: null, rest: text };
}

function extractTime(text) {
  let h = null;
  let mi = 0;
  let m = text.match(/\b(\d{1,2}):(\d{2})\b/);
  if (m) { h = +m[1]; mi = +m[2]; }
  if (h === null) {
    m = text.match(/\b(\d{1,2})\s*h(?:\s*(\d{2}))?\b/i);
    if (m) { h = +m[1]; mi = m[2] ? +m[2] : 0; }
  }
  if (h === null) {
    m = text.match(/(?:^|\s)[àa]s\s+(\d{1,2})(?:\s*horas?)?(?![\dh:])/i);
    if (m) h = +m[1];
  }
  if (h === null || h > 23 || mi > 59) return null;
  if (/\bda\s+(?:tarde|noite)\b/i.test(text) && h < 12) h += 12;
  return `${pad2(h)}:${pad2(mi)}`;
}

function extractDateIso(text) {
  const base = new Date();
  const dm = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (dm) {
    const day = +dm[1];
    const mon = +dm[2];
    let year = dm[3] ? +dm[3] : base.getFullYear();
    if (year < 100) year += 2000;
    if (day >= 1 && day <= 31 && mon >= 1 && mon <= 12) {
      let iso = `${year}-${pad2(mon)}-${pad2(day)}`;
      if (!dm[3] && iso < isoToday()) iso = `${year + 1}-${pad2(mon)}-${pad2(day)}`;
      return iso;
    }
  }
  const direct = LocalMindsideEngine.extractDeadlineIso(text, base);
  if (direct) return direct;
  if (/\b(?:esta|essa|nesta|nessa)\s+semana\b/i.test(text)) {
    const idx = weekdayIdx(isoToday());
    if (idx <= 4) return isoAdd(isoToday(), 4 - idx);
    return isoAdd(isoToday(), 7 - idx + 4);
  }
  return null;
}

function localAnalyze(rawText) {
  const text = String(rawText || "").trim();
  const clausesRaw = LocalMindsideEngine.splitClauses(text);
  const hasSignal = (p) => Boolean(extractDateIso(p) || extractTime(p) || EVENT_RE.test(p));

  // separa "uma consulta amanhã e uma prova na sexta" em dois itens
  const clauses = [];
  clausesRaw.forEach((cl) => {
    const parts = cl.split(/\s+e\s+(?=(?:uma?|o|a|os|as)\s)/i);
    if (parts.length > 1 && parts.filter(hasSignal).length >= 2) clauses.push(...parts);
    else clauses.push(cl);
  });

  const items = [];
  clauses.slice(0, 5).forEach((clause) => {
    const low = clause.toLowerCase();
    const dur = extractDuration(clause);
    const time = extractTime(dur.rest);
    let date = extractDateIso(clause);
    const isEvent = EVENT_RE.test(clause);

    let title = null;
    let priority = LocalMindsideEngine.inferPriorityDb(low);
    let category = LocalMindsideEngine.inferCategoryDb(low);
    let durationDefault = null;

    if (/\b(?:muitas|v[áa]rias|tantas)\s+tarefas\b|acumulad|sobrecarreg|bagun[çc]a/i.test(clause)) {
      title = "Listar e priorizar todas as tarefas acumuladas";
      priority = "alta"; category = "pessoal"; durationDefault = 40;
    } else if (/organizar\s+(?:minha\s+|a\s+)?rotina|montar\s+(?:uma\s+|minha\s+)?rotina/i.test(clause)) {
      title = /estud/i.test(clause) ? "Montar rotina semanal de estudos" : "Montar rotina semanal organizada";
      priority = "media"; category = /estud/i.test(clause) ? "estudo" : "pessoal"; durationDefault = 45;
    } else {
      const forVerb = clause.match(/\b(?:tenho|temos|preciso\s+de|tem)\s+(.+?)\s+para\s+(entregar|estudar|fazer|terminar|resolver)\b(.*)$/i);
      if (forVerb) {
        const verb = forVerb[2].charAt(0).toUpperCase() + forVerb[2].slice(1).toLowerCase();
        title = `${verb} ${forVerb[1]}${forVerb[3] ? forVerb[3].replace(/\s+/g, " ") : ""}`.replace(/\s+/g, " ").trim();
      }
    }
    if (!title) {
      title = LocalMindsideEngine.cleanActionTitle(clause)
        .replace(/^(?:uma?|o|a|os|as)\s+/i, "")
        .replace(/\s{2,}/g, " ")
        .trim();
      title = title.charAt(0).toUpperCase() + title.slice(1);
    }
    if (category === "geral" && /\b(?:consulta|dentista|psic[óo]log|fisioterap)/i.test(clause)) category = "saude";
    if (category === "geral" && /\btrabalhos?\b/i.test(clause)) category = "trabalho";

    const signal = hasSignal(clause) || LocalMindsideEngine.hasActionObligation(clause) || Boolean(durationDefault)
      || /\b(?:trabalhos?|tarefas?|entreg|estud|estudar)\b/i.test(clause);
    if (!signal || title.length < 3) return;

    // data padrão quando só há horário
    let when = date;
    if (time && !when) {
      when = time > nowHM() ? isoToday() : isoAdd(isoToday(), 1);
    }

    const isCompromisso = Boolean(time && when && isEvent);
    const durationMin = dur.minutes || durationDefault || (isCompromisso ? 60 : 30);
    items.push({
      type: isCompromisso ? "compromisso" : "tarefa",
      title: title.slice(0, 120),
      description: clause.slice(0, 300),
      priority: ["baixa", "media", "alta", "urgente"].includes(priority) ? priority : "media",
      date: when || null,
      time: time || null,
      duration_minutes: durationMin,
      category: ["estudo", "trabalho", "saude", "lazer", "pessoal", "geral"].includes(category) ? category : "geral",
    });
  });
  return items;
}

/* ---- Cenário de exemplo (datas sempre relativas a "hoje") ---- */
function buildDemoScenario() {
  const today = isoToday();
  const d = (n) => isoAdd(today, n);
  const nowIso = new Date().toISOString();

  ensureCategories();

  // 1. Horários disponíveis
  const slots = [
    { id: 1, day_of_week: "Segunda", start_time: "14:00:00", end_time: "18:00:00", status: "Ativo" },
    { id: 2, day_of_week: "Quarta", start_time: "14:00:00", end_time: "18:00:00", status: "Ativo" },
    { id: 3, day_of_week: "Sexta", start_time: "14:00:00", end_time: "20:00:00", status: "Ativo" },
  ];
  dbWrite(DB_KEYS.slots, slots);

  // 2. Objetivos
  const goals = [
    { id: 3, title: "Passar na prova de Banco de Dados", description: "Dominar SQL (JOINs e subqueries) com prática diária até a data da prova.", start_date: d(-7), deadline: d(4), progress: 0, status: "ativo" },
    { id: 2, title: "Equilíbrio de Rotina Acadêmica e Saúde", description: "Conciliar estudos de programação e matemática com 3 sessões semanais de atividade física.", start_date: d(-5), deadline: d(45), progress: 0, status: "ativo" },
    { id: 1, title: "Apresentação Final — Samsung Innovation Campus 2026", description: "Entregar MVP funcional do MindSide com validação Python, persistência SQL e controle humano.", start_date: d(-10), deadline: d(30), progress: 0, status: "ativo" },
  ];
  dbWrite(DB_KEYS.goals, goals);

  // 3. Rotina fixa (protege horários contra sugestões)
  const routineText = "Trabalho das 8h às 12h de seg a sex e durmo às 23h";
  LocalMindsideEngine.parseRoutineText(routineText);

  // 4. Compromissos
  const appts = [
    { id: 1, title: "Mentoria Técnica SENAI Anchieta — SIC", description: "Revisão da arquitetura Python + IA e validação de requisitos", date: today, start_time: "15:00:00", end_time: "16:30:00", category: "estudo", category_id: null, status: "Agendada" },
    { id: 2, title: "Aula de Cálculo e Álgebra", description: "Preparação para avaliação semanal", date: d(1), start_time: "18:00:00", end_time: "19:30:00", category: "estudo", category_id: null, status: "Agendada" },
    { id: 3, title: "Reunião de Alinhamento do Grupo MindSide", description: "Divisão do pitch e ensaio da demonstração ao vivo", date: d(2), start_time: "14:00:00", end_time: "15:30:00", category: "trabalho", category_id: null, status: "Agendada" },
    { id: 4, title: "Consulta de rotina — Dentista", description: "Revisão semestral", date: d(3), start_time: "13:00:00", end_time: "14:00:00", category: "saude", category_id: null, status: "Agendada" },
    { id: 5, title: "Encontro com a turma", description: "Pizza para comemorar a entrega do protótipo", date: d(5), start_time: "19:00:00", end_time: "21:00:00", category: "lazer", category_id: null, status: "Agendada" },
  ];
  dbWrite(DB_KEYS.appts, appts);

  // 5. Tarefas
  const base = { description: "", category_id: null, scheduled_date: null, scheduled_time: null, time_spent_seconds: 0, subtasks: [] };
  const tasks = [
    { ...base, id: 10, goal_id: 1, title: "Montar slides do pitch final", description: "Estrutura: problema, solução, demonstração e próximos passos", priority: "alta", category: "trabalho", deadline: d(5), duration: 60, status: "pendente" },
    { ...base, id: 9, goal_id: null, title: "Pagar a conta de internet", priority: "media", category: "pessoal", deadline: d(2), duration: 10, status: "pendente" },
    { ...base, id: 8, goal_id: null, title: "Enviar relatório semanal ao orientador", description: "Resumo do que foi entregue e bloqueios da semana", priority: "alta", category: "trabalho", deadline: d(-1), duration: 30, status: "pendente" },
    { ...base, id: 7, goal_id: null, title: "Comprar café e frutas no mercado", priority: "baixa", category: "pessoal", deadline: d(1), duration: 20, status: "pendente" },
    { ...base, id: 6, goal_id: 3, title: "Resolver 10 exercícios de JOIN e subqueries", description: "Lista do professor, capítulos 4 e 5", priority: "media", category: "estudo", deadline: d(-1), duration: 50, status: "concluida", completed_at: nowIso, time_spent_seconds: 3120 },
    { ...base, id: 5, goal_id: 3, title: "Estudar para a prova de Banco de Dados (SQL)", description: "Revisar modelagem relacional, JOINs e agregações", priority: "alta", category: "estudo", deadline: d(4), duration: 90, status: "pendente",
      subtasks: [
        { id: "s_demo_5_1", title: "Revisar conceitos principais e anotações", duration_min: 20, done: true },
        { id: "s_demo_5_2", title: "Resolver exercícios práticos do tema", duration_min: 25, done: false },
        { id: "s_demo_5_3", title: "Anotar pontos de dúvida para revisão final", duration_min: 15, done: false },
      ] },
    { ...base, id: 4, goal_id: 2, title: "Resolver lista de exercícios de programação em Python", description: "Estruturas de dados e validação com Pydantic", priority: "alta", category: "estudo", deadline: d(2), duration: 60, status: "pendente" },
    { ...base, id: 3, goal_id: 2, title: "Treino funcional e corrida leve (40 min)", description: "Pausa ativa para reduzir sobrecarga cognitiva", priority: "media", category: "saude", deadline: d(1), duration: 40, status: "pendente", scheduled_date: d(1), scheduled_time: "16:30:00" },
    { ...base, id: 2, goal_id: 1, title: "Ensaiar demonstração de 4 minutos para a banca SIC", description: "Demonstrar criação de sugestão pela IA, conflito e aprovação humana", priority: "alta", category: "estudo", deadline: d(1), duration: 45, status: "em_andamento", scheduled_date: today, scheduled_time: "17:00:00", time_spent_seconds: 840,
      subtasks: [
        { id: "s_demo_2_1", title: "Estruturar lógica principal e requisitos", duration_min: 20, done: true },
        { id: "s_demo_2_2", title: "Implementar código e testar funcionamento local", duration_min: 25, done: false },
        { id: "s_demo_2_3", title: "Fazer commit e validar entrega", duration_min: 15, done: false },
      ] },
    { ...base, id: 1, goal_id: 1, title: "Validar suíte de testes automatizados (pytest)", description: "Garantir 100% dos testes passando antes da banca", priority: "urgente", category: "trabalho", deadline: today, duration: 45, status: "concluida", completed_at: nowIso, scheduled_date: today, scheduled_time: "13:00:00", time_spent_seconds: 2700 },
  ];
  dbWrite(DB_KEYS.tasks, tasks);
  recalcAllGoals();

  // 6. Plano de estudos
  const planRes = LocalMindsideEngine.createStudyPlan("Criar plano de estudos de SQL e banco de dados em 5 dias, 1h por dia");
  const plans = dbRead(DB_KEYS.plans, []);
  if (plans[0]?.stages?.[0]) {
    plans[0].stages[0].subtopicos = plans[0].stages[0].subtopicos.map((s, i) => ({ ...s, done: i < 2 }));
    dbWrite(DB_KEYS.plans, plans);
  }
  void planRes;

  // 7. Sugestões da IA aguardando decisão
  const tomorrow = d(1);
  const s1Data = {
    type: "tarefa",
    title: "Revisar slides e métricas da apresentação SIC",
    description: "Revisar slides e métricas da apresentação SIC",
    priority: "alta", date: tomorrow, time: "14:30", duration_minutes: 45, category: "estudo",
    goal_id: 1, goal_title: goals.find((g) => g.id === 1).title,
    precisa_destrinchar: true,
    subtasks: LocalMindsideEngine.computeDomainSteps("Revisar slides e métricas da apresentação SIC", "", "estudo"),
  };
  const s2Data = {
    type: "compromisso",
    title: "Grupo de estudo — Revisão de Cálculo",
    description: "Conflito intencional de demonstração com a Aula de Cálculo e Álgebra",
    priority: "alta", date: tomorrow, time: "18:30", duration_minutes: 60, category: "estudo",
    goal_id: null, goal_title: null, precisa_destrinchar: false, subtasks: [],
  };
  const suggs = [];
  const validations = [];
  [s1Data, s2Data].forEach((data, idx) => {
    const conflicts = conflictsFor(data.date, data.time, fromMin(toMin(data.time) + data.duration_minutes));
    const within = withinAvailability(data.date, data.time, fromMin(toMin(data.time) + data.duration_minutes));
    data.conflicts = conflicts;
    data.within_availability = within;
    if (conflicts.length || !within) data.suggested_free_slot = findNextFreeSlot(data.date, data.duration_minutes);
    const id = idx + 1;
    suggs.push({
      id, analysis_id: 1, type: data.type, action_type: "Criar",
      content: `${data.title} — ${data.date} às ${data.time}`,
      structured_data: JSON.stringify(data), status: "pending", created_at: nowIso, decided_at: null,
    });
    const hint = data.suggested_free_slot ? ` Horário livre sugerido: ${data.suggested_free_slot.date} às ${data.suggested_free_slot.time}.` : "";
    validations.push({
      id, suggestion_id: id, is_valid: true, formato_valido: true, campos_validos: true,
      possui_conflito: conflicts.length > 0, dentro_disponibilidade: within,
      message: conflicts.length
        ? `Conflito detectado com ${conflicts.length} atividade(s) na agenda.${hint}`
        : (within ? "Estrutura JSON, campos obrigatórios e agenda verificados sem conflitos." : `Horário fora da disponibilidade cadastrada.${hint}`),
      validated_at: nowIso,
    });
  });
  dbWrite(DB_KEYS.suggs, suggs);
  dbWrite(DB_KEYS.validations, validations);
  dbWrite(DB_KEYS.decisions, []);

  // 8. Histórico de atividades (últimos dias)
  const ago = (hours) => new Date(Date.now() - hours * 3600 * 1000).toISOString();
  dbWrite(DB_KEYS.history, []);
  [
    [52, "objetivo_criado", "Você criou o objetivo 'Apresentação Final — Samsung Innovation Campus 2026'."],
    [50, "tarefa_criada", "Você criou a tarefa 'Montar slides do pitch final'."],
    [47, "compromisso_criado", "Você criou o compromisso 'Mentoria Técnica SENAI Anchieta — SIC'."],
    [30, "objetivo_criado", "Você criou o objetivo 'Passar na prova de Banco de Dados'."],
    [29, "plano_estudo_criado", "Plano de estudos de SQL criado pelo Assistente."],
    [26, "tarefa_concluida", "Você concluiu a tarefa 'Resolver 10 exercícios de JOIN e subqueries'."],
    [24, "analise_ia", "Você enviou um texto ao Assistente e recebeu 2 sugestões para revisar."],
    [8, "sugestao_aprovada", "Você aprovou a sugestão 'Ensaiar demonstração de 4 minutos para a banca SIC'."],
    [5, "tarefa_concluida", "Você concluiu a tarefa 'Validar suíte de testes automatizados (pytest)'."],
    [2, "rotina_configurada", "Rotina fixa atualizada com 12 bloco(s) de proteção."],
    [0, "cenario_demo_carregado", "Cenário de exemplo carregado com sucesso."],
  ].forEach(([h, action, desc]) => addHistory(action, desc, ago(h)));

  return {
    status: "ok",
    tasks_created: tasks.length,
    appointments_created: appts.length,
    goals_created: goals.length,
    suggestions_created: suggs.length,
    available_slots_created: slots.length,
  };
}

function clearDemoData({ keepHistory = true } = {}) {
  [DB_KEYS.tasks, DB_KEYS.goals, DB_KEYS.plans, DB_KEYS.routine, DB_KEYS.briefing, DB_KEYS.timers,
    DB_KEYS.chat, DB_KEYS.appts, DB_KEYS.slots, DB_KEYS.suggs, DB_KEYS.decisions, DB_KEYS.validations,
  ].forEach((k) => LS.removeItem(k));
  if (!keepHistory) LS.removeItem(DB_KEYS.history);
}

/* =====================================================================
   API — mesma interface do projeto original, agora 100% local
   ===================================================================== */
const Api = {
  token() { return LS.getItem("mindside_token"); },
  getToken() { return this.token(); },
  setToken(t) { LS.setItem("mindside_token", t); },

  clearToken() {
    // "Nova sessão": apaga tudo e, no próximo carregamento, o cenário de exemplo volta do zero.
    ["mindside_token", "mindside_user", DB_KEYS.seeded, DB_KEYS.cats].forEach((k) => LS.removeItem(k));
    clearDemoData({ keepHistory: false });
  },

  _readCache(key, fallback = null) { return dbRead(key, fallback); },
  _writeCache(key, value) { dbWrite(key, value); },
  getCachedTasks() { return dbRead(DB_KEYS.tasks, []); },
  cacheTasks(tasks) { if (Array.isArray(tasks)) dbWrite(DB_KEYS.tasks, tasks); },
  getCachedGoals() { return dbRead(DB_KEYS.goals, []); },
  cacheGoals(goals) { if (Array.isArray(goals)) dbWrite(DB_KEYS.goals, goals); },
  getCachedStudyPlans() { return dbRead(DB_KEYS.plans, []); },
  cacheStudyPlans(plans) { if (Array.isArray(plans)) dbWrite(DB_KEYS.plans, plans); },
  getCachedBriefing() { return dbRead(DB_KEYS.briefing, null); },
  cacheBriefing(b) { if (b && typeof b === "object") dbWrite(DB_KEYS.briefing, b); },
  getCachedRoutine() { return dbRead(DB_KEYS.routine, { routine_text: "", blocks: [], has_routine: false }); },
  cacheRoutine(r) { if (r && typeof r === "object") dbWrite(DB_KEYS.routine, r); },

  setUser(u, { applyMode = true, forceServerMode = false } = {}) {
    if (!u) return;
    const localPref = (window.MindsideMode && typeof window.MindsideMode.getStoredPreference === "function")
      ? window.MindsideMode.getStoredPreference()
      : (() => {
          const direct = LS.getItem("mindside_interface_mode");
          return (direct === "complete" || direct === "simplified") ? direct : null;
        })();

    const userCopy = { ...u };
    let targetMode = null;

    if (!forceServerMode && localPref) {
      userCopy.interface_mode = localPref;
      targetMode = localPref;
    } else if (u.interface_mode === "complete" || u.interface_mode === "simplified") {
      LS.setItem("mindside_interface_mode", u.interface_mode);
      targetMode = u.interface_mode;
    }

    LS.setItem("mindside_user", JSON.stringify(userCopy));

    if (applyMode && targetMode && window.MindsideMode && typeof window.MindsideMode.apply === "function") {
      window.MindsideMode.apply(targetMode, { persistLocal: false, syncBackend: false, dispatch: true });
    }
  },

  user() {
    try { return JSON.parse(LS.getItem("mindside_user") || "null"); }
    catch { return null; }
  },

  /* Cria o visitante local e carrega o cenário de exemplo na primeira visita. */
  _bootstrap() {
    if (!this.token()) this.setToken("demo-local-token");
    if (!this.user()) {
      const mode = (window.MindsideMode?.getStoredPreference?.()) || "complete";
      this.setUser({
        id: 1, name: "Visitante", email: "guest_demo@example.com",
        interface_mode: mode, created_at: new Date().toISOString(),
      }, { applyMode: false });
    }
    ensureCategories();
    if (!LS.getItem(DB_KEYS.seeded)) {
      try { buildDemoScenario(); } catch (e) { console.error("Falha ao montar cenário de exemplo", e); }
      LS.setItem(DB_KEYS.seeded, "1");
    }
  },

  async ensureGuestSession() { this._bootstrap(); return this.token(); },

  async request() {
    fail(0, "Esta versão do MindSide roda somente no navegador (sem servidor).");
  },

  // ---- Auth (modo demonstração: sem servidor, sem senha armazenada) ----
  async register(payload) {
    const name = String(payload?.name || "").trim();
    const email = String(payload?.email || "").trim().toLowerCase();
    if (!name) fail(400, "Informe seu nome.");
    if (!email || !email.includes("@")) fail(400, "Informe um e-mail válido.");
    if (!payload.password || payload.password.length < 6) fail(400, "A senha deve ter pelo menos 6 caracteres.");
    if (payload.password !== payload.password_confirm) fail(400, "As senhas não conferem.");
    const accounts = dbRead(DB_KEYS.accounts, {});
    accounts[email] = { name };
    dbWrite(DB_KEYS.accounts, accounts);
    const user = { id: 1, name, email, interface_mode: window.MindsideMode?.getStoredPreference?.() || "complete", created_at: new Date().toISOString() };
    return { access_token: "demo-local-token", token_type: "bearer", user };
  },
  async login(payload) {
    const email = String(payload?.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) fail(400, "Informe um e-mail válido.");
    const accounts = dbRead(DB_KEYS.accounts, {});
    const name = accounts[email]?.name || (email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "Visitante");
    const user = { id: 1, name, email, interface_mode: window.MindsideMode?.getStoredPreference?.() || "complete", created_at: new Date().toISOString() };
    return { access_token: "demo-local-token", token_type: "bearer", user };
  },
  async me() { this._bootstrap(); return this.user(); },
  async updateProfile(payload = {}) {
    this._bootstrap();
    const current = this.user() || {};
    const next = { ...current };
    if (typeof payload.name === "string" && payload.name.trim()) next.name = payload.name.trim().slice(0, 120);
    if (payload.interface_mode === "complete" || payload.interface_mode === "simplified") next.interface_mode = payload.interface_mode;
    LS.setItem("mindside_user", JSON.stringify(next));
    if (payload.interface_mode) {
      addHistory("modo_interface_alterado", `Modo de interface alterado para ${payload.interface_mode === "simplified" ? "Simplificado" : "Completo"}.`);
    }
    return next;
  },

  // ---- Categorias & Disponibilidade ----
  async listCategories() { return ensureCategories(); },
  async createCategory(p) {
    const name = String(p?.name || "").trim();
    if (!name) fail(400, "Informe o nome da categoria.");
    const cats = ensureCategories();
    const slug = (p.slug || name.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || "personalizada").slice(0, 50);
    const cat = {
      id: nextIdOf(cats), name: name.slice(0, 50), slug,
      description: p.description || "", tipo_categoria: p.tipo_categoria || "Outros", color: p.color || "#2be6a0",
    };
    dbWrite(DB_KEYS.cats, [...cats, cat]);
    addHistory("categoria_criada", `Categoria '${cat.name}' criada.`);
    return cat;
  },
  async deleteCategory(id) {
    dbWrite(DB_KEYS.cats, ensureCategories().filter((c) => String(c.id) !== String(id)));
    return null;
  },
  async listAvailability() { return dbRead(DB_KEYS.slots, []); },
  async createAvailability(p) {
    const clean = String(p?.day_of_week || "").replace(/ç/g, "c").replace(/á/g, "a");
    const day = clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
    const valid = new Set(["Domingo", ...DAY_PT]);
    if (!valid.has(day)) fail(400, `Dia da semana inválido (${p?.day_of_week}).`);
    const st = hms(p.start_time);
    const en = hms(p.end_time);
    if (!st || !en || toMin(st) >= toMin(en)) fail(400, "O horário final deve ser posterior ao horário inicial.");
    const slots = dbRead(DB_KEYS.slots, []);
    const slot = { id: nextIdOf(slots), day_of_week: day, start_time: st, end_time: en, status: p.status || "Ativo" };
    dbWrite(DB_KEYS.slots, [...slots, slot]);
    addHistory("disponibilidade_cadastrada", `Horário disponível cadastrado: ${day} (${hm(st)}–${hm(en)}).`);
    return slot;
  },
  async deleteAvailability(id) {
    dbWrite(DB_KEYS.slots, dbRead(DB_KEYS.slots, []).filter((s) => String(s.id) !== String(id)));
    return null;
  },

  // ---- Tarefas ----
  async listTasks() { return dbRead(DB_KEYS.tasks, []).map(normalizeTask); },
  async createTask(p = {}) {
    const title = String(p.title || "").trim();
    if (!title) fail(422, "Informe o título da tarefa.");
    const list = dbRead(DB_KEYS.tasks, []);
    const schedTime = p.scheduled_time ? hms(p.scheduled_time) : null;
    if (p.scheduled_date && schedTime) {
      const conf = taskConflicts(p.scheduled_date, schedTime, p.duration || 30);
      if (conf.length) failConflict(conf);
    }
    if (p.goal_id && !dbRead(DB_KEYS.goals, []).some((g) => String(g.id) === String(p.goal_id))) {
      fail(404, "Objetivo vinculado não encontrado.");
    }
    const task = {
      id: nextIdOf(list),
      title: title.slice(0, 200),
      description: p.description || "",
      priority: p.priority || "media",
      category: p.category || "geral",
      category_id: p.category_id ?? null,
      goal_id: p.goal_id ?? null,
      deadline: p.deadline || null,
      duration: p.duration || 30,
      status: p.status || "pendente",
      scheduled_date: p.scheduled_date || null,
      scheduled_time: schedTime,
      subtasks: Array.isArray(p.subtasks) ? p.subtasks : [],
      time_spent_seconds: Number(p.time_spent_seconds) || 0,
      completed_at: (p.status === "concluida") ? new Date().toISOString() : null,
      created_at: new Date().toISOString(),
    };
    dbWrite(DB_KEYS.tasks, [task, ...list]);
    recalcGoalProgress(task.goal_id);
    addHistory("tarefa_criada", `Você criou a tarefa '${task.title}'.`);
    return normalizeTask(task);
  },
  async updateTask(id, p = {}) {
    const list = dbRead(DB_KEYS.tasks, []);
    const idx = list.findIndex((t) => String(t.id) === String(id));
    if (idx < 0) fail(404, "Tarefa não encontrada.");
    const prev = list[idx];
    const data = { ...p };
    if ("tempo_gasto_segundos" in data) {
      const v = data.tempo_gasto_segundos;
      delete data.tempo_gasto_segundos;
      if (!("time_spent_seconds" in data) && v !== null && v !== undefined) data.time_spent_seconds = v;
    }
    if ("scheduled_time" in data) data.scheduled_time = data.scheduled_time ? hms(data.scheduled_time) : null;

    const scheduleTouched = ["scheduled_date", "scheduled_time", "duration"].some((k) => k in data);
    const sDate = "scheduled_date" in data ? data.scheduled_date : prev.scheduled_date;
    const sTime = "scheduled_time" in data ? data.scheduled_time : prev.scheduled_time;
    const dur = ("duration" in data ? data.duration : prev.duration) || 30;
    if (scheduleTouched && sDate && sTime) {
      const conf = taskConflicts(sDate, sTime, dur, prev.id);
      if (conf.length) failConflict(conf);
    }
    if ("goal_id" in data && data.goal_id !== null && data.goal_id !== undefined
      && !dbRead(DB_KEYS.goals, []).some((g) => String(g.id) === String(data.goal_id))) {
      fail(404, "Objetivo vinculado não encontrado.");
    }

    const next = { ...prev, ...data };
    if (next.status === "concluida" && !next.completed_at) next.completed_at = new Date().toISOString();
    else if (next.status !== "concluida") next.completed_at = null;
    list[idx] = next;
    dbWrite(DB_KEYS.tasks, list);

    if (prev.goal_id && String(prev.goal_id) !== String(next.goal_id)) recalcGoalProgress(prev.goal_id);
    recalcGoalProgress(next.goal_id);

    const quietKeys = new Set(["subtasks", "time_spent_seconds"]);
    const onlyQuiet = Object.keys(data).every((k) => quietKeys.has(k));
    if (!onlyQuiet) {
      if (prev.status !== "concluida" && next.status === "concluida") addHistory("tarefa_concluida", `Você concluiu a tarefa '${next.title}'.`);
      else addHistory("tarefa_atualizada", `Você alterou a tarefa '${next.title}'.`);
    }
    return normalizeTask(next);
  },
  async deleteTask(id) {
    const list = dbRead(DB_KEYS.tasks, []);
    const target = list.find((t) => String(t.id) === String(id));
    if (!target) fail(404, "Tarefa não encontrada.");
    dbWrite(DB_KEYS.tasks, list.filter((t) => String(t.id) !== String(id)));
    try {
      const timers = dbRead(DB_KEYS.timers, null);
      if (timers && timers.accumulated) {
        delete timers.accumulated[String(id)];
        if (String(timers.activeTaskId) === String(id)) { timers.activeTaskId = null; timers.activeTitle = ""; timers.startedAtMs = 0; }
        dbWrite(DB_KEYS.timers, timers);
      }
    } catch { /* ignora */ }
    recalcGoalProgress(target.goal_id);
    addHistory("tarefa_excluida", `Você excluiu a tarefa '${target.title}'.`);
    return null;
  },

  // ---- Compromissos ----
  async listAppointments() {
    return dbRead(DB_KEYS.appts, []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.start_time).localeCompare(String(b.start_time)));
  },
  async createAppointment(p = {}) {
    const title = String(p.title || "").trim();
    if (!title) fail(422, "Informe o título do compromisso.");
    if (!p.date) fail(422, "Informe a data do compromisso.");
    const st = hms(p.start_time);
    const en = hms(p.end_time);
    if (!st || !en || toMin(st) >= toMin(en)) fail(400, "O horário final deve ser depois do horário inicial.");
    const conf = conflictsFor(p.date, hm(st), hm(en));
    if (conf.length) failConflict(conf);
    const list = dbRead(DB_KEYS.appts, []);
    const appt = {
      id: nextIdOf(list), title: title.slice(0, 200), description: p.description || "", date: p.date,
      start_time: st, end_time: en, category: p.category || "geral", category_id: p.category_id ?? null, status: p.status || "Agendada",
    };
    dbWrite(DB_KEYS.appts, [...list, appt]);
    addHistory("compromisso_criado", `Você criou o compromisso '${appt.title}'.`);
    return appt;
  },
  async updateAppointment(id, p = {}) {
    const list = dbRead(DB_KEYS.appts, []);
    const idx = list.findIndex((a) => String(a.id) === String(id));
    if (idx < 0) fail(404, "Compromisso não encontrado.");
    const data = { ...p };
    if ("start_time" in data) data.start_time = hms(data.start_time);
    if ("end_time" in data) data.end_time = hms(data.end_time);
    const next = { ...list[idx], ...data };
    if (toMin(next.start_time) >= toMin(next.end_time)) fail(400, "O horário final deve ser depois do horário inicial.");
    const conf = conflictsFor(next.date, hm(next.start_time), hm(next.end_time), { ignoreApptId: next.id });
    if (conf.length) failConflict(conf);
    list[idx] = next;
    dbWrite(DB_KEYS.appts, list);
    addHistory("compromisso_atualizado", `Você alterou o compromisso '${next.title}'.`);
    return next;
  },
  async deleteAppointment(id) {
    const list = dbRead(DB_KEYS.appts, []);
    const target = list.find((a) => String(a.id) === String(id));
    if (!target) fail(404, "Compromisso não encontrado.");
    dbWrite(DB_KEYS.appts, list.filter((a) => String(a.id) !== String(id)));
    addHistory("compromisso_excluido", `Você excluiu o compromisso '${target.title}'.`);
    return null;
  },

  // ---- Objetivos ----
  async listGoals() { return dbRead(DB_KEYS.goals, []); },
  async createGoal(p = {}) {
    const title = String(p.title || "").trim();
    if (!title) fail(422, "Informe o título do objetivo.");
    const list = dbRead(DB_KEYS.goals, []);
    const goal = {
      id: nextIdOf(list), title: title.slice(0, 200), description: p.description || "",
      start_date: p.start_date || null, deadline: p.deadline || null,
      progress: Math.min(100, Math.max(0, Number(p.progress) || 0)), status: p.status || "ativo",
    };
    dbWrite(DB_KEYS.goals, [goal, ...list]);
    addHistory("objetivo_criado", `Você criou o objetivo '${goal.title}'.`);
    return goal;
  },
  async updateGoal(id, p = {}) {
    const list = dbRead(DB_KEYS.goals, []);
    const idx = list.findIndex((g) => String(g.id) === String(id));
    if (idx < 0) fail(404, "Objetivo não encontrado.");
    const next = { ...list[idx], ...p };
    if ("progress" in p) next.progress = Math.min(100, Math.max(0, Number(p.progress) || 0));
    list[idx] = next;
    dbWrite(DB_KEYS.goals, list);
    addHistory("objetivo_atualizado", `Você alterou o objetivo '${next.title}'.`);
    return next;
  },
  async deleteGoal(id) {
    const list = dbRead(DB_KEYS.goals, []);
    const target = list.find((g) => String(g.id) === String(id));
    if (!target) fail(404, "Objetivo não encontrado.");
    dbWrite(DB_KEYS.goals, list.filter((g) => String(g.id) !== String(id)));
    dbWrite(DB_KEYS.tasks, dbRead(DB_KEYS.tasks, []).map((t) => (String(t.goal_id) === String(id) ? { ...t, goal_id: null } : t)));
    addHistory("objetivo_excluido", `Você excluiu o objetivo '${target.title}'.`);
    return null;
  },

  // ---- Assistente: análise de texto livre → sugestões para aprovar ----
  async analyze(text) {
    const clean = String(text || "").trim();
    if (!clean) fail(400, "Escreva algo para o assistente analisar.");
    const raw = localAnalyze(clean);
    if (!raw.length) return { analysis_id: null, provider: "local_js_demo", reasoning_summary: "", suggestions: [] };

    const goals = dbRead(DB_KEYS.goals, []);
    const suggs = dbRead(DB_KEYS.suggs, []);
    const validations = dbRead(DB_KEYS.validations, []);
    const analysisId = Date.now() % 1000000;
    const created = [];

    raw.forEach((item) => {
      let conflicts = [];
      let within = true;
      const dur = item.duration_minutes || 30;
      if (item.date && item.time) {
        const endHM = fromMin(toMin(item.time) + dur);
        conflicts = conflictsFor(item.date, item.time, endHM);
        within = withinAvailability(item.date, item.time, endHM);
      }
      item.conflicts = conflicts;
      item.within_availability = within;
      if (conflicts.length || !within) {
        const day = item.date || isoToday();
        item.suggested_free_slot = findNextFreeSlot(day, dur, day === isoToday() ? nowHM() : null);
      }

      const complex = LocalMindsideEngine.isTaskComplex(item.title, item.description, item.category);
      item.precisa_destrinchar = complex;
      const becomesTask = item.type === "tarefa" || !(item.date && item.time);
      if (becomesTask) {
        const gid = LocalMindsideEngine.matchGoalIdLocal(item.title, item.description);
        item.goal_id = gid;
        item.goal_title = gid ? (goals.find((g) => String(g.id) === String(gid))?.title || null) : null;
        item.subtasks = complex ? LocalMindsideEngine.computeDomainSteps(item.title, item.description, item.category) : [];
      } else {
        item.goal_id = null; item.goal_title = null; item.subtasks = [];
      }

      let content = item.title;
      if (item.date) content += ` — ${item.date}`;
      if (item.time) content += ` às ${item.time}`;
      const sid = nextIdOf(suggs);
      const sugg = {
        id: sid, analysis_id: analysisId, type: item.type, action_type: "Criar", content,
        structured_data: JSON.stringify(item), status: "pending", created_at: new Date().toISOString(), decided_at: null,
      };
      suggs.unshift(sugg);

      const hint = item.suggested_free_slot ? ` Horário livre sugerido: ${item.suggested_free_slot.date} às ${item.suggested_free_slot.time}.` : "";
      const message = conflicts.length
        ? `Conflito detectado com ${conflicts.length} atividade(s) na agenda.${hint}`
        : (!within ? `Horário fora da disponibilidade cadastrada.${hint}` : "Estrutura, campos obrigatórios e agenda verificados sem conflitos.");
      const validation = {
        id: nextIdOf(validations), suggestion_id: sid, is_valid: true, formato_valido: true, campos_validos: true,
        possui_conflito: conflicts.length > 0, dentro_disponibilidade: within, message, validated_at: new Date().toISOString(),
      };
      validations.push(validation);
      created.push({
        id: sid, analysis_id: analysisId, type: item.type, content, structured_data: item, status: "pending",
        validation: {
          id: validation.id, is_valid: true, formato_valido: true, campos_validos: true,
          possui_conflito: validation.possui_conflito, dentro_disponibilidade: within, message,
        },
      });
    });

    dbWrite(DB_KEYS.suggs, suggs);
    dbWrite(DB_KEYS.validations, validations);
    addHistory("analise_ia", `Você enviou um texto ao Assistente e recebeu ${created.length} sugestão(ões) para revisar.`);
    return {
      analysis_id: analysisId,
      provider: "local_js_demo",
      reasoning_summary: `Identifiquei ${created.length} item(ns) no seu texto. Revise cada um — nada é salvo sem a sua aprovação.`,
      suggestions: created,
    };
  },

  async listSuggestions() {
    return dbRead(DB_KEYS.suggs, []).slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id);
  },
  async editSuggestion(id, structured_data, note = "") {
    const suggs = dbRead(DB_KEYS.suggs, []);
    const idx = suggs.findIndex((s) => String(s.id) === String(id));
    if (idx < 0) fail(404, "Sugestão não encontrada.");
    const sugg = suggs[idx];
    if (!["pending", "edited"].includes(sugg.status)) fail(400, "Apenas sugestões pendentes podem ser editadas.");
    const data = { ...structured_data };
    if (!["tarefa", "compromisso"].includes(data.type)) fail(400, `Dados inválidos: Tipo '${data.type}' inválido.`);
    if (!data.title || typeof data.title !== "string") fail(400, "Dados inválidos: Título ausente ou inválido.");
    if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) fail(400, "Dados inválidos: Data em formato inválido (esperado AAAA-MM-DD).");
    if (data.time && !/^\d{2}:\d{2}/.test(data.time)) fail(400, "Dados inválidos: Horário em formato inválido (esperado HH:MM).");
    if (data.time) data.time = String(data.time).slice(0, 5);

    let conflicts = [];
    if (data.date && data.time) {
      conflicts = conflictsFor(data.date, data.time, fromMin(toMin(data.time) + (data.duration_minutes || 30)));
    }
    data.conflicts = conflicts;
    sugg.type = data.type;
    sugg.content = data.title + (data.date ? ` — ${data.date}` : "") + (data.time ? ` às ${data.time}` : "");
    sugg.structured_data = JSON.stringify(data);
    sugg.status = "edited";
    suggs[idx] = sugg;
    dbWrite(DB_KEYS.suggs, suggs);

    const decisions = dbRead(DB_KEYS.decisions, []);
    decisions.push({ id: nextIdOf(decisions), suggestion_id: sugg.id, decision_type: "Editar", note: (note || `Editada para '${data.title}'`).slice(0, 255), created_at: new Date().toISOString() });
    dbWrite(DB_KEYS.decisions, decisions);
    const validations = dbRead(DB_KEYS.validations, []);
    validations.push({ id: nextIdOf(validations), suggestion_id: sugg.id, is_valid: true, formato_valido: true, campos_validos: true, possui_conflito: conflicts.length > 0, dentro_disponibilidade: true, message: "Revalidação após edição do usuário.", validated_at: new Date().toISOString() });
    dbWrite(DB_KEYS.validations, validations);
    addHistory("sugestao_editada", "Você editou uma sugestão da IA.");
    return sugg;
  },
  async regenerateSuggestion(id) {
    const suggs = dbRead(DB_KEYS.suggs, []);
    const idx = suggs.findIndex((s) => String(s.id) === String(id));
    if (idx < 0) fail(404, "Sugestão não encontrada.");
    const sugg = suggs[idx];
    if (!["pending", "edited"].includes(sugg.status)) fail(400, "Esta sugestão já foi decidida.");
    const data = JSON.parse(sugg.structured_data);
    const dur = data.duration_minutes || 45;
    const baseDate = data.date || isoToday();
    const slot = findNextFreeSlot(baseDate, dur, data.time || null);
    data.date = slot.date;
    data.time = slot.time;
    data.conflicts = [];
    data.within_availability = true;
    delete data.suggested_free_slot;
    sugg.content = `${data.title} — ${data.date} às ${data.time}`;
    sugg.structured_data = JSON.stringify(data);
    sugg.status = "edited";
    suggs[idx] = sugg;
    dbWrite(DB_KEYS.suggs, suggs);

    const decisions = dbRead(DB_KEYS.decisions, []);
    decisions.push({ id: nextIdOf(decisions), suggestion_id: sugg.id, decision_type: "Nova_sugestao", note: `Novo encaixe sugerido: ${data.date} às ${data.time}`, created_at: new Date().toISOString() });
    dbWrite(DB_KEYS.decisions, decisions);
    const validations = dbRead(DB_KEYS.validations, []);
    validations.push({ id: nextIdOf(validations), suggestion_id: sugg.id, is_valid: true, formato_valido: true, campos_validos: true, possui_conflito: false, dentro_disponibilidade: true, message: `Novo horário livre verificado: ${data.date} às ${data.time}.`, validated_at: new Date().toISOString() });
    dbWrite(DB_KEYS.validations, validations);
    addHistory("sugestao_regenerada", `Você solicitou uma nova sugestão de horário para '${data.title}'.`);
    return sugg;
  },
  async approveSuggestion(id) {
    const suggs = dbRead(DB_KEYS.suggs, []);
    const idx = suggs.findIndex((s) => String(s.id) === String(id));
    if (idx < 0) fail(404, "Sugestão não encontrada.");
    const sugg = suggs[idx];
    if (!["pending", "edited"].includes(sugg.status)) fail(400, "Esta sugestão já foi decidida.");
    const data = JSON.parse(sugg.structured_data);

    if (data.type === "compromisso" && data.date && data.time) {
      const startHM = String(data.time).slice(0, 5);
      const endHM = fromMin(toMin(startHM) + (data.duration_minutes || 60));
      const conf = conflictsFor(data.date, startHM, endHM);
      if (conf.length) failConflict(conf, "Conflito de horário detectado. Edite a sugestão.");
      const appts = dbRead(DB_KEYS.appts, []);
      appts.push({
        id: nextIdOf(appts), title: data.title, description: data.description || "", date: data.date,
        start_time: hms(startHM), end_time: hms(endHM), category: data.category || "geral", category_id: null, status: "Agendada",
      });
      dbWrite(DB_KEYS.appts, appts);
    } else {
      if (data.date && data.time) {
        const conf = taskConflicts(data.date, String(data.time).slice(0, 5), data.duration_minutes || 30);
        if (conf.length) failConflict(conf, "Conflito de horário detectado. Edite a sugestão.");
      }
      const goals = dbRead(DB_KEYS.goals, []);
      const gid = (data.goal_id !== null && data.goal_id !== undefined && goals.some((g) => String(g.id) === String(data.goal_id))) ? data.goal_id : null;
      const complex = LocalMindsideEngine.isTaskComplex(data.title, data.description || "", data.category || "geral");
      const tasks = dbRead(DB_KEYS.tasks, []);
      const task = {
        id: nextIdOf(tasks), goal_id: gid, title: data.title, description: data.description || "",
        priority: data.priority || "media", category: data.category || "geral", category_id: null,
        deadline: data.date || null, duration: data.duration_minutes || 30, status: "pendente",
        scheduled_date: data.date || null, scheduled_time: data.time ? hms(String(data.time).slice(0, 5)) : null,
        subtasks: (complex && Array.isArray(data.subtasks)) ? data.subtasks : [], time_spent_seconds: 0,
        completed_at: null, created_at: new Date().toISOString(),
      };
      dbWrite(DB_KEYS.tasks, [task, ...tasks]);
      recalcGoalProgress(gid);
    }

    sugg.status = "approved";
    sugg.decided_at = new Date().toISOString();
    suggs[idx] = sugg;
    dbWrite(DB_KEYS.suggs, suggs);
    const decisions = dbRead(DB_KEYS.decisions, []);
    decisions.push({ id: nextIdOf(decisions), suggestion_id: sugg.id, decision_type: "Aprovar", note: `Aprovada e incorporada à rotina como ${data.type}.`, created_at: new Date().toISOString() });
    dbWrite(DB_KEYS.decisions, decisions);
    addHistory("sugestao_aprovada", `Você aprovou a sugestão '${data.title}'.`);
    return sugg;
  },
  async rejectSuggestion(id) {
    const suggs = dbRead(DB_KEYS.suggs, []);
    const idx = suggs.findIndex((s) => String(s.id) === String(id));
    if (idx < 0) fail(404, "Sugestão não encontrada.");
    const sugg = suggs[idx];
    if (!["pending", "edited"].includes(sugg.status)) fail(400, "Esta sugestão já foi decidida.");
    sugg.status = "rejected";
    sugg.decided_at = new Date().toISOString();
    suggs[idx] = sugg;
    dbWrite(DB_KEYS.suggs, suggs);
    const decisions = dbRead(DB_KEYS.decisions, []);
    decisions.push({ id: nextIdOf(decisions), suggestion_id: sugg.id, decision_type: "Rejeitar", note: "Rejeitada pelo usuário.", created_at: new Date().toISOString() });
    dbWrite(DB_KEYS.decisions, decisions);
    addHistory("sugestao_rejeitada", "Você rejeitou uma sugestão da IA.");
    return sugg;
  },
  async listSuggestionDecisions(id) { return dbRead(DB_KEYS.decisions, []).filter((d) => String(d.suggestion_id) === String(id)); },
  async listSuggestionValidations(id) { return dbRead(DB_KEYS.validations, []).filter((v) => String(v.suggestion_id) === String(id)); },

  // ---- Inteligência executiva (motor local) ----
  async brainDump(text) {
    const res = LocalMindsideEngine.brainDump(text);
    recalcAllGoals();
    addHistory("brain_dump_executado", `Brain Dump organizado: ${res.created_tasks.length} tarefa(s) criada(s).`);
    return res;
  },
  async breakdownTask(taskId) {
    const res = LocalMindsideEngine.breakdownTask(taskId);
    if (!res) fail(404, "Tarefa não encontrada.");
    if (!res.skipped_simple) addHistory("tarefa_destrinchada", `Você destrinchou a tarefa '${res.task.title}' em micro-passos.`);
    return res;
  },
  async getDailyBriefing() {
    const today = isoToday();
    const pending = dbRead(DB_KEYS.tasks, []).filter((t) => t.status !== "concluida");
    let res;
    if (!pending.length) {
      res = {
        recomendacao_principal: "Sua lista de pendências está livre! Use a Caixa de Entrada Inteligente para organizar seu dia.",
        tarefa_foco_titulo: null, tarefa_foco_id: null, motivo_estrategico: "Nenhuma pendência no painel.", alerta_sobrecarga: null,
      };
    } else {
      const rank = { urgente: 0, alta: 1, media: 2, baixa: 3 };
      const sorted = [...pending].sort((a, b) => {
        const overA = a.deadline && a.deadline < today ? 0 : 1;
        const overB = b.deadline && b.deadline < today ? 0 : 1;
        if (overA !== overB) return overA - overB;
        const pa = rank[a.priority] ?? 2;
        const pb = rank[b.priority] ?? 2;
        if (pa !== pb) return pa - pb;
        return String(a.deadline || "9999").localeCompare(String(b.deadline || "9999"));
      });
      const top = sorted[0];
      const overdue = pending.filter((t) => t.deadline && t.deadline < today).length;
      const todayAppts = dbRead(DB_KEYS.appts, []).filter((a) => a.date === today).length;
      const reasons = [];
      if (top.deadline && top.deadline < today) reasons.push("já passou do prazo");
      else if (top.deadline === today) reasons.push("vence hoje");
      if (["alta", "urgente"].includes(top.priority)) reasons.push("tem prioridade alta");
      res = {
        recomendacao_principal: `Comece agora por "${top.title}".${top.deadline ? ` Prazo: ${top.deadline.split("-").reverse().join("/")}.` : ""}${todayAppts ? ` Você tem ${todayAppts} compromisso(s) hoje — reserve tempo entre eles.` : ""}`,
        tarefa_foco_titulo: top.title, tarefa_foco_id: top.id,
        motivo_estrategico: reasons.length ? `Esta tarefa ${reasons.join(" e ")}.` : "Foco na tarefa de maior impacto.",
        alerta_sobrecarga: pending.length >= 7 ? `Você tem ${pending.length} tarefas pendentes${overdue ? ` (${overdue} atrasada(s))` : ""}. Considere adiar as de baixa prioridade.` : (overdue ? `${overdue} tarefa(s) atrasada(s) precisam de atenção.` : null),
      };
    }
    res = { ...res, pending_count: pending.length, generated_at: new Date().toTimeString().slice(0, 5), provider: "local_js_demo", fallback_used: true };
    this.cacheBriefing(res);
    return res;
  },
  async extractNotes(text) {
    const res = LocalMindsideEngine.extractNotes(text);
    recalcAllGoals();
    addHistory("acoes_extraidas_anotacao", `Ações extraídas de anotação: ${res.created_tasks.length} tarefa(s) criada(s).`);
    return res;
  },

  // ---- Planos de estudo ----
  async listStudyPlans() { return dbRead(DB_KEYS.plans, []); },
  async createStudyPlan(text) {
    const res = LocalMindsideEngine.createStudyPlan(text);
    addHistory("plano_estudo_criado", `Plano de estudos '${res.plan.title}' criado.`);
    return res;
  },
  async updateStudyPlan(planId, stages) {
    let updated = null;
    const next = dbRead(DB_KEYS.plans, []).map((p) => {
      if (String(p.id) === String(planId)) { updated = { ...p, stages }; return updated; }
      return p;
    });
    if (!updated) fail(404, "Plano de estudos não encontrado.");
    dbWrite(DB_KEYS.plans, next);
    return updated;
  },
  async convertStudyPlanToTasks(planId, stage_index = null) {
    const plans = dbRead(DB_KEYS.plans, []);
    const plan = plans.find((p) => String(p.id) === String(planId));
    if (!plan) fail(404, "Plano de estudos não encontrado.");
    const tasks = dbRead(DB_KEYS.tasks, []);
    let nid = nextIdOf(tasks);
    const created = [];
    plan.stages.forEach((st, idx) => {
      if (stage_index !== null && idx !== stage_index) return;
      if (st.task_id) return;
      const t = {
        id: nid++,
        title: `[${st.dia_ou_etapa}] ${st.topico_principal}`,
        description: `Como estudar: ${st.como_estudar || ""}`,
        priority: idx === 0 ? "alta" : "media", category: "estudo", category_id: null, goal_id: null,
        deadline: st.suggested_date || isoToday(), duration: st.tempo_estimado_min || 60, status: "pendente",
        scheduled_date: null, scheduled_time: null, time_spent_seconds: 0,
        subtasks: (st.subtopicos || []).map((s, j) => ({
          id: s.id || `sub_${Date.now()}_${j}`, title: s.title || String(s), duration_min: 20, done: Boolean(s.done),
        })),
        created_at: new Date().toISOString(),
      };
      st.task_id = t.id;
      created.push(t);
    });
    dbWrite(DB_KEYS.tasks, [...created, ...tasks]);
    dbWrite(DB_KEYS.plans, plans);
    if (created.length) addHistory("plano_estudo_convertido_tarefas", `Plano '${plan.title}' convertido em ${created.length} tarefa(s).`);
    return { plan, created_tasks: created };
  },
  async reorganizeStudyPlan(planId) {
    const plans = dbRead(DB_KEYS.plans, []);
    const plan = plans.find((p) => String(p.id) === String(planId));
    if (!plan) fail(404, "Plano de estudos não encontrado.");
    let offset = 0;
    const today = isoToday();
    plan.stages.forEach((st) => {
      const allDone = (st.subtopicos || []).length > 0 && st.subtopicos.every((s) => Boolean(s.done));
      if (allDone) return;
      st.suggested_date = isoAdd(today, offset);
      st.dia_ou_etapa = `Dia ${offset + 1} (reagendado)`;
      offset += 1;
    });
    dbWrite(DB_KEYS.plans, plans);
    addHistory("plano_estudo_reorganizado", `Plano '${plan.title}' reorganizado a partir de hoje.`);
    return { plan, rescheduled_stages: offset, updated_tasks: 0 };
  },
  async deleteStudyPlan(planId) {
    dbWrite(DB_KEYS.plans, dbRead(DB_KEYS.plans, []).filter((p) => String(p.id) !== String(planId)));
    return null;
  },

  // ---- Rotina fixa ----
  async getRoutine() { return this.getCachedRoutine(); },
  async saveRoutine(text) {
    const res = LocalMindsideEngine.parseRoutineText(text);
    addHistory("rotina_configurada", `Rotina fixa atualizada com ${res.blocks.length} bloco(s) de proteção.`);
    return res;
  },
  async deleteRoutineBlock(blockId) {
    const cur = this.getCachedRoutine();
    cur.blocks = (cur.blocks || []).filter((b) => String(b.id) !== String(blockId));
    cur.has_routine = Boolean((cur.routine_text || "").trim() || cur.blocks.length);
    this.cacheRoutine(cur);
    return null;
  },
  async breakdownGoal(goalId, payload = { auto_create: false }) {
    const res = LocalMindsideEngine.breakdownGoal(goalId, payload);
    recalcAllGoals();
    if (res.created_tasks.length) addHistory("tarefa_criada", `Objetivo '${res.goal?.title || ""}' dividido em ${res.created_tasks.length} tarefa(s).`);
    return res;
  },

  // ---- Demo & Histórico ----
  async seedDemo() {
    const res = buildDemoScenario();
    LS.setItem(DB_KEYS.seeded, "1");
    return res;
  },
  async resetDemo() {
    clearDemoData({ keepHistory: true });
    LS.setItem(DB_KEYS.seeded, "1");
    addHistory("dados_limpos", "Você limpou os dados da sessão atual.");
    return { status: "ok" };
  },
  async listHistory() {
    return dbRead(DB_KEYS.history, []).slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  },
};

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

function localTodayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

window.escapeHtml = escapeHtml;
window.localTodayIso = localTodayIso;
window.LocalMindsideEngine = LocalMindsideEngine;
window.Api = Api;

// Garante visitante + cenário de exemplo antes de qualquer página desenhar a tela.
try { Api._bootstrap(); } catch (e) { console.error("MindSide: falha ao iniciar a sessão local", e); }
