import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Trophy, Sparkles, CheckCircle2, XCircle, ArrowRight, RefreshCw,
  Plus, X, Star, Volume2, VolumeX, ArrowLeft, BookOpen, Clock, Check, ArrowLeftRight,
  Layers, Filter, HelpCircle, Download, ShieldCheck
} from 'lucide-react';
import { saveToRanking } from './CommunityModals';

const AVATARS = ['🦊', '🐱', '🐼', '🐸', '🐷', '🐙', '🦄', '🦖', '👻', '🤖', '👽', '🦉', '🦀', '🦁'];
const MAX_TEAMS = 10;
const MIN_TEAMS = 1;
const POINTS_PER_HIT = 10;

const CEFR_LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const BLOCKED_TOPICS = new Set(['adulto', 'ofensivo']);

const DICTIONARY_CATEGORIES = [
  { id: 'noun', label: 'Substantivos', file: 'noun.json', badge: 'bg-pink-100 text-pink-700' },
  { id: 'verb', label: 'Verbos', file: 'verb.json', badge: 'bg-indigo-100 text-indigo-700' },
  { id: 'adj', label: 'Adjetivos', file: 'adj.json', badge: 'bg-emerald-100 text-emerald-700' },
  { id: 'adv', label: 'Advérbios', file: 'adv.json', badge: 'bg-amber-100 text-amber-700' },
  { id: 'prep', label: 'Preposições', file: 'prep.json', badge: 'bg-cyan-100 text-cyan-700' },
  { id: 'pron', label: 'Pronomes', file: 'pron.json', badge: 'bg-purple-100 text-purple-700' },
  { id: 'conj', label: 'Conjunções', file: 'conj.json', badge: 'bg-orange-100 text-orange-700' },
  { id: 'det', label: 'Determinantes', file: 'det.json', badge: 'bg-teal-100 text-teal-700' },
];

const TOPIC_LABELS = {
  dia_a_dia: 'Dia a dia',
  ciencia: 'Ciência',
  literario: 'Literário',
  formal: 'Formal',
  natureza: 'Natureza',
  academico: 'Acadêmico',
  corporativo: 'Corporativo',
  saude: 'Saúde',
  historia: 'História',
  animais: 'Animais',
  emocoes: 'Emoções',
  negocios: 'Negócios',
  arte_cultura: 'Arte e cultura',
  personalidade: 'Personalidade',
  tecnologia: 'Tecnologia',
  comida: 'Comida',
  politica: 'Política',
  gramatica_base: 'Gramática base',
  casa: 'Casa',
  religioso: 'Religioso',
  profissoes: 'Profissões',
  direito: 'Direito',
  corpo_humano: 'Corpo humano',
  lazer: 'Lazer',
  transporte: 'Transporte',
  informal: 'Informal',
  espaco_lugar: 'Espaço e lugar',
  viagem: 'Viagem',
  financas: 'Finanças',
  quantidade: 'Quantidade',
  musica_cinema: 'Música e cinema',
  esporte: 'Esporte',
  compras: 'Compras',
  conectores: 'Conectores',
  cidade: 'Cidade',
  aparencia: 'Aparência',
  giria: 'Gíria',
  internet: 'Internet',
  escola: 'Escola',
  adulto: 'Adulto',
  familia: 'Família',
  roupas: 'Roupas',
  horas_datas: 'Horas e datas',
  mercado: 'Mercado',
  bebida: 'Bebida',
  tempo_clima: 'Tempo e clima',
  rotina: 'Rotina',
  frequencia: 'Frequência',
  ofensivo: 'Ofensivo',
  restaurante: 'Restaurante',
  jogos: 'Jogos',
  direcoes: 'Direções',
};

const globalStyles = `
  @keyframes bounce-in { 0% { transform: scale(0.8); opacity: 0; } 60% { transform: scale(1.05); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
  .animate-bounce-in { animation: bounce-in 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards; }
  @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  .animate-shake { animation: shake 0.3s ease-in-out; }
  .glass-card { background: rgba(255, 255, 255, 0.85); backdrop-filter: blur(12px); border: 2px solid rgba(255, 255, 255, 0.5); box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1); }
`;

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const normalizeText = (s) => (s || '').trim().toLowerCase();
const formatTopic = (tag) => TOPIC_LABELS[tag] || tag.replace(/_/g, ' ');

function topScoreInGame(teams) {
  return teams.reduce((max, t) => Math.max(max, t.score), 0);
}

function pdfSafeText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildRoundPdfBlob({ entries, ranking, rounds, subMode, direction }) {
  const lines = [];
  const pushLine = (text, x, y, size = 10, bold = false) => {
    lines.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfSafeText(text)}) Tj ET`);
  };

  let y = 785;
  const nowStr = new Date().toLocaleString('pt-BR');
  const modeLabel =
    subMode === 'intruder'
      ? 'Intruso'
      : `Classico (${direction === 'pt-fr' ? 'PT -> FR' : 'FR -> PT'})`;

  pushLine('MODO DICIONARIO - RESUMO DO ROUND', 40, y, 16, true);
  y -= 18;
  pushLine(`Data: ${nowStr} | Modo: ${modeLabel} | Rodadas: ${rounds}`, 40, y, 9, false);
  y -= 24;

  pushLine('RANKING', 40, y, 12, true);
  y -= 14;
  ranking.forEach((t, idx) => {
    pushLine(`${idx + 1}. ${t.name} - ${t.score} pts`, 48, y, 10, false);
    y -= 14;
  });

  y -= 10;
  pushLine('PALAVRAS JOGADAS NO ROUND', 40, y, 12, true);
  y -= 16;
  pushLine('Jogador', 40, y, 9, true);
  pushLine('Pergunta', 135, y, 9, true);
  pushLine('Correta', 295, y, 9, true);
  pushLine('Status', 445, y, 9, true);
  pushLine('CEFR', 520, y, 9, true);
  y -= 10;
  lines.push(`40 ${y} m 560 ${y} l S`);
  y -= 14;

  entries.forEach((item, i) => {
    if (y < 76) return;
    const statusLabel =
      item.result === 'correct' ? 'ACERTOU' : item.result === 'timeout' ? 'TEMPO' : 'ERROU';
    pushLine(`${i + 1}. ${item.player}`.slice(0, 20), 40, y, 8.5, true);
    pushLine(String(item.promptWord).slice(0, 28), 135, y, 8.5, false);
    pushLine(String(item.correctAnswer || '').slice(0, 24), 295, y, 8.5, false);
    pushLine(statusLabel, 445, y, 8.5, true);
    pushLine(item.cefr || '-', 520, y, 8.5, false);
    y -= 11;

    if (item.result !== 'correct') {
      const given =
        item.result === 'timeout'
          ? '(tempo esgotado)'
          : String(item.chosenOption || '(sem resposta)').slice(0, 88);
      pushLine(`Resp. dada: ${given}`, 54, y, 8, false);
      y -= 10;
    }

    const topicsText =
      Array.isArray(item.topics) && item.topics.length > 0
        ? item.topics.filter((t) => !BLOCKED_TOPICS.has(t)).slice(0, 4).map(formatTopic).join(', ') || 'sem contexto'
        : 'sem contexto';
    pushLine(`Contexto: ${topicsText}`.slice(0, 95), 54, y, 7.5, false);
    y -= 14;
  });

  const streamContent = lines.join('\n');
  const objects = [];

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  objects.push(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n'
  );
  objects.push(
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`
  );
  objects.push('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
  objects.push('6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export default function DictionaryMode({
  onBack,
  initialTeamInputs,
  isMuted,
  setIsMuted,
  playSound,
  bgm,
  apiUrl
}) {
  const [phase, setPhase] = useState('setup');

  const [teamInputs, setTeamInputs] = useState(
    initialTeamInputs && initialTeamInputs.length > 0
      ? initialTeamInputs
      : [{ name: 'Jogador 1', avatar: AVATARS[0] }]
  );
  const [openAvatarPicker, setOpenAvatarPicker] = useState(null);
  const [rounds, setRounds] = useState(5);
  const [timeLimit, setTimeLimit] = useState(0);
  const [direction, setDirection] = useState('fr-pt');
  const [subMode, setSubMode] = useState('translation');
  const [blockAdultContent, setBlockAdultContent] = useState(true);

  const [selectedCategories, setSelectedCategories] = useState(
    DICTIONARY_CATEGORIES.map((c) => c.id)
  );
  const [selectedCefr, setSelectedCefr] = useState([]);
  const [loadedByCategory, setLoadedByCategory] = useState({});
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [topicSearch, setTopicSearch] = useState('');

  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [showHint, setShowHint] = useState(false);

  const filesCacheRef = useRef({});
  const poolRef = useRef([]);
  const usedKeysRef = useRef(new Set());

  const [teams, setTeams] = useState([]);
  const [turnsDone, setTurnsDone] = useState(0);
  const [question, setQuestion] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [playedWords, setPlayedWords] = useState([]);
  const [rankingSaved, setRankingSaved] = useState(false);
  const [savingRanking, setSavingRanking] = useState(false);

  const totalTurns = rounds * teams.length;
  const turnIndex = teams.length ? turnsDone % teams.length : 0;
  const currentTeam = teams[turnIndex];

  useEffect(() => {
    if (phase === 'playing' && !feedback && timeLimit > 0 && question) {
      const timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            playSound('wrong_answer.mp3');
            setFeedback({ result: 'timeout', chosenOption: null, earned: 0 });
            setPlayedWords((prevList) => [
              ...prevList,
              {
                player: currentTeam?.name || 'Jogador',
                promptWord: question.promptWord,
                correctAnswer: question.correctAnswer,
                chosenOption: null,
                result: 'timeout',
                cefr: question.cefr || '-',
                topics: question.topics || [],
                categoryLabel: question.categoryLabel,
              },
            ]);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [phase, feedback, question, timeLimit, playSound, currentTeam]);

  const updateTeamInput = (index, value) =>
    setTeamInputs((prev) => prev.map((t, i) => (i === index ? { ...t, name: value } : t)));
  const updateTeamAvatar = (index, emoji) => {
    setTeamInputs((prev) => prev.map((t, i) => (i === index ? { ...t, avatar: emoji } : t)));
    setOpenAvatarPicker(null);
  };
  const addTeamInput = () => {
    if (teamInputs.length < MAX_TEAMS) {
      setTeamInputs((prev) => [
        ...prev,
        { name: `Jogador ${prev.length + 1}`, avatar: AVATARS[prev.length % AVATARS.length] }
      ]);
    }
  };
  const removeTeamInput = (index) => {
    if (teamInputs.length > MIN_TEAMS) {
      setTeamInputs((prev) => prev.filter((_, i) => i !== index));
      if (openAvatarPicker === index) setOpenAvatarPicker(null);
    }
  };

  const toggleCategory = (id) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };
  const selectAllCategories = () => setSelectedCategories(DICTIONARY_CATEGORIES.map((c) => c.id));
  const clearCategories = () => setSelectedCategories([]);

  const toggleCefr = (level) => {
    setSelectedCefr((prev) =>
      prev.includes(level) ? prev.filter((l) => l !== level) : [...prev, level]
    );
  };

  const toggleTopic = (tag) => {
    if (blockAdultContent && BLOCKED_TOPICS.has(tag)) return;
    setSelectedTopics((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const loadSelectedDictionaries = async (categoryIds) => {
    const loadedItems = [];
    const failedFiles = [];
    const nextMap = { ...filesCacheRef.current };

    await Promise.all(
      categoryIds.map(async (catId) => {
        const catMeta = DICTIONARY_CATEGORIES.find((c) => c.id === catId);
        if (!catMeta) return;

        if (!filesCacheRef.current[catId]) {
          try {
            const res = await fetch(`/dictionary/${catMeta.file}`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const raw = await res.json();

            const cleaned = (Array.isArray(raw) ? raw : [])
              .map((entry) => {
                const fr = (entry.fr || '').trim();
                const ptList = Array.isArray(entry.pt)
                  ? entry.pt.map((p) => String(p).trim()).filter(Boolean)
                  : entry.pt
                    ? [String(entry.pt).trim()]
                    : [];
                const cefr = typeof entry.cefr === 'string' ? entry.cefr.trim().toUpperCase() : '';
                const topics = Array.isArray(entry.categorias)
                  ? entry.categorias.map((c) => String(c).trim().toLowerCase()).filter(Boolean)
                  : [];
                return { fr, pt: ptList, cefr, topics, categoryId: catId };
              })
              .filter((item) => item.fr && item.pt.length > 0);

            filesCacheRef.current[catId] = cleaned;
            nextMap[catId] = cleaned;
          } catch (err) {
            failedFiles.push(catMeta.file);
            return;
          }
        }

        loadedItems.push(...filesCacheRef.current[catId]);
      })
    );

    setLoadedByCategory(nextMap);
    return { loadedItems, failedFiles };
  };

  useEffect(() => {
    loadSelectedDictionaries(selectedCategories);
  }, [selectedCategories]);

  const availableTopics = useMemo(() => {
    const topicCounts = new Map();

    for (const catId of selectedCategories) {
      const items = loadedByCategory[catId] || [];
      for (const item of items) {
        if (blockAdultContent && item.topics.some((t) => BLOCKED_TOPICS.has(t))) {
          continue;
        }
        if (selectedCefr.length > 0 && !selectedCefr.includes(item.cefr)) {
          continue;
        }
        for (const t of item.topics) {
          if (blockAdultContent && BLOCKED_TOPICS.has(t)) continue;
          topicCounts.set(t, (topicCounts.get(t) || 0) + 1);
        }
      }
    }

    return [...topicCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([tag, count]) => ({ tag, count }));
  }, [selectedCategories, loadedByCategory, selectedCefr, blockAdultContent]);

  useEffect(() => {
    const validTags = new Set(availableTopics.map((t) => t.tag));
    setSelectedTopics((prev) => prev.filter((t) => validTags.has(t)));
  }, [availableTopics]);

  const filteredTopics = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    if (!q) return availableTopics;
    return availableTopics.filter(
      (t) => t.tag.includes(q) || formatTopic(t.tag).toLowerCase().includes(q)
    );
  }, [availableTopics, topicSearch]);

  const filterPool = (items) => {
    return items.filter((item) => {
      if (blockAdultContent && item.topics.some((t) => BLOCKED_TOPICS.has(t))) {
        return false;
      }
      if (selectedCefr.length > 0 && !selectedCefr.includes(item.cefr)) {
        return false;
      }
      if (selectedTopics.length > 0) {
        const hasTopic = item.topics.some((t) => selectedTopics.includes(t));
        if (!hasTopic) return false;
      }
      return true;
    });
  };

  const buildNextQuestion = () => {
    const pool = poolRef.current;
    if (pool.length < 4) return null;

    let available = pool.filter((item) => !usedKeysRef.current.has(`${item.categoryId}:${item.fr}`));
    if (available.length === 0) {
      usedKeysRef.current.clear();
      available = pool;
    }

    const chosen = available[Math.floor(Math.random() * available.length)];
    usedKeysRef.current.add(`${chosen.categoryId}:${chosen.fr}`);

    const catMeta = DICTIONARY_CATEGORIES.find((c) => c.id === chosen.categoryId);

    if (subMode === 'intruder' && chosen.topics.length > 0) {
      const safeTopics = chosen.topics.filter((t) => !blockAdultContent || !BLOCKED_TOPICS.has(t));
      if (safeTopics.length > 0) {
        const targetTopic = safeTopics[Math.floor(Math.random() * safeTopics.length)];
        const sameTopic = pool.filter(
          (p) => p.fr !== chosen.fr && p.topics.includes(targetTopic)
        );
        const outsiders = pool.filter((p) => !p.topics.includes(targetTopic));

        if (sameTopic.length >= 3 && outsiders.length >= 1) {
          const pickedSame = shuffle(sameTopic).slice(0, 3);
          const intruder = outsiders[Math.floor(Math.random() * outsiders.length)];
          return {
            mode: 'intruder',
            promptLabel: `Qual palavra NÃO pertence a "${formatTopic(targetTopic)}"?`,
            promptWord: formatTopic(targetTopic),
            correctAnswer: intruder.fr,
            extraAnswers: intruder.pt,
            cefr: intruder.cefr,
            topics: intruder.topics,
            categoryLabel: 'Intruso',
            categoryBadge: 'bg-rose-100 text-rose-700',
            options: shuffle([...pickedSame.map((x) => x.fr), intruder.fr])
          };
        }
      }
    }

    const samePosPool = pool.filter((p) => p.categoryId === chosen.categoryId);
    const sourceForDistractors = samePosPool.length >= 6 ? samePosPool : pool;

    if (direction === 'pt-fr') {
      const promptPt = chosen.pt[Math.floor(Math.random() * chosen.pt.length)];
      const correctFr = chosen.fr;
      const forbiddenNorms = new Set([normalizeText(correctFr)]);
      const wrongOptions = [];
      let attempts = 0;

      while (wrongOptions.length < 3 && attempts < 250) {
        attempts++;
        const candidate = sourceForDistractors[Math.floor(Math.random() * sourceForDistractors.length)];
        const norm = normalizeText(candidate.fr);
        if (!forbiddenNorms.has(norm)) {
          forbiddenNorms.add(norm);
          wrongOptions.push(candidate.fr);
        }
      }

      return {
        mode: 'translation',
        promptLabel: 'Como se diz em francês?',
        promptWord: promptPt,
        correctAnswer: correctFr,
        extraAnswers: chosen.pt.length > 1 ? chosen.pt : [],
        cefr: chosen.cefr,
        topics: chosen.topics,
        categoryLabel: catMeta?.label || chosen.categoryId,
        categoryBadge: catMeta?.badge || 'bg-indigo-100 text-indigo-700',
        options: shuffle([correctFr, ...wrongOptions])
      };
    }

    const correctPt = chosen.pt[Math.floor(Math.random() * chosen.pt.length)];
    const forbiddenNorms = new Set(chosen.pt.map(normalizeText));
    const wrongOptions = [];
    let attempts = 0;

    while (wrongOptions.length < 3 && attempts < 250) {
      attempts++;
      const candidate = sourceForDistractors[Math.floor(Math.random() * sourceForDistractors.length)];
      if (candidate.fr === chosen.fr) continue;
      const candidatePt = candidate.pt[Math.floor(Math.random() * candidate.pt.length)];
      const norm = normalizeText(candidatePt);
      if (!forbiddenNorms.has(norm)) {
        forbiddenNorms.add(norm);
        wrongOptions.push(candidatePt);
      }
    }

    return {
      mode: 'translation',
      promptLabel: 'O que significa em português?',
      promptWord: chosen.fr,
      correctAnswer: correctPt,
      extraAnswers: chosen.pt.length > 1 ? chosen.pt : [],
      cefr: chosen.cefr,
      topics: chosen.topics,
      categoryLabel: catMeta?.label || chosen.categoryId,
      categoryBadge: catMeta?.badge || 'bg-indigo-100 text-indigo-700',
      options: shuffle([correctPt, ...wrongOptions])
    };
  };

  const loadQuestion = () => {
    setFeedback(null);
    setShowHint(false);
    setTimeLeft(timeLimit);
    setQuestion(buildNextQuestion());
  };

  const startGame = async () => {
    const validTeams = teamInputs.filter((t) => t.name.trim() !== '');
    if (validTeams.length < MIN_TEAMS) {
      playSound('wrong_answer.mp3');
      setSetupError(`Informe pelo menos ${MIN_TEAMS} jogador.`);
      return;
    }

    const lowerNames = validTeams.map((t) => t.name.toLowerCase().trim());
    if (new Set(lowerNames).size !== lowerNames.length) {
      playSound('wrong_answer.mp3');
      setSetupError('Nomes não podem ser iguais.');
      return;
    }

    if (selectedCategories.length === 0) {
      playSound('wrong_answer.mp3');
      setSetupError('Selecione pelo menos uma classe gramatical.');
      return;
    }

    setSetupError('');
    setIsLoadingFiles(true);

    const { loadedItems, failedFiles } = await loadSelectedDictionaries(selectedCategories);
    const filtered = filterPool(loadedItems);
    setIsLoadingFiles(false);

    if (filtered.length < 4) {
      playSound('wrong_answer.mp3');
      setSetupError(
        failedFiles.length > 0
          ? `Não encontrei os arquivos em public/dictionary/: ${failedFiles.join(', ')}`
          : `Apenas ${filtered.length} palavras batem com os filtros CEFR/categoria. Ajuste os filtros (mínimo 4).`
      );
      return;
    }

    poolRef.current = filtered;
    usedKeysRef.current = new Set();

    setTeams(validTeams.map((t) => ({ name: t.name.trim(), avatar: t.avatar, score: 0 })));
    setTurnsDone(0);
    setPlayedWords([]);
    setRankingSaved(false);
    setOpenAvatarPicker(null);
    setPhase('playing');
    loadQuestion();
    bgm.play().catch(() => {});
  };

  const resetToSetup = () => {
    bgm.pause();
    bgm.currentTime = 0;
    setPhase('setup');
    setTeams([]);
    setTurnsDone(0);
    setQuestion(null);
    setFeedback(null);
    setShowHint(false);
    setPlayedWords([]);
    setRankingSaved(false);
    usedKeysRef.current = new Set();
  };

  const handleExitToMainMenu = () => {
    bgm.pause();
    bgm.currentTime = 0;
    onBack();
  };

  const submitOption = (option) => {
    if (!question || feedback) return;

    const isCorrect = normalizeText(option) === normalizeText(question.correctAnswer);
    const earned = isCorrect ? (showHint ? Math.floor(POINTS_PER_HIT / 2) : POINTS_PER_HIT) : 0;

    if (isCorrect) {
      playSound('right_answer.mp3');
      setTeams((prev) =>
        prev.map((t, idx) => (idx === turnIndex ? { ...t, score: t.score + earned } : t))
      );
      setFeedback({ result: 'correct', chosenOption: option, earned });
    } else {
      playSound('wrong_answer.mp3');
      setFeedback({ result: 'incorrect', chosenOption: option, earned: 0 });
    }

    setPlayedWords((prev) => [
      ...prev,
      {
        player: currentTeam?.name || 'Jogador',
        promptWord: question.promptWord,
        correctAnswer: question.correctAnswer,
        chosenOption: option,
        result: isCorrect ? 'correct' : 'incorrect',
        cefr: question.cefr || '-',
        topics: question.topics || [],
        categoryLabel: question.categoryLabel,
      },
    ]);
  };

  const nextTurn = () => {
    const next = turnsDone + 1;
    setTurnsDone(next);
    if (next >= totalTurns) {
      bgm.pause();
      playSound('victory.mp3');
      setPhase('finished');
      setQuestion(null);
    } else {
      loadQuestion();
    }
  };

  const handleSaveRanking = async () => {
    if (rankingSaved || savingRanking) return;
    setSavingRanking(true);
    const entries = teams.map((t) => ({
      name: t.name,
      avatar: t.avatar,
      score: t.score,
      mode: 'dictionary',
      rounds
    }));
    await saveToRanking(apiUrl, entries);
    setSavingRanking(false);
    setRankingSaved(true);
  };

  const ranking = [...teams].sort((a, b) => b.score - a.score);
  const topScore = ranking[0]?.score ?? 0;
  const winners = ranking.filter((t) => t.score === topScore);

  const handleDownloadPdf = () => {
    const blob = buildRoundPdfBlob({
      entries: playedWords,
      ranking,
      rounds,
      subMode,
      direction,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `dicionario-round-${stamp}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const TopControls = () => (
    <div className="fixed top-4 right-4 flex gap-3 z-50">
      {phase === 'playing' && (
        <button
          onClick={() => {
            if (window.confirm('Deseja sair desta partida do Dicionário?')) {
              resetToSetup();
            }
          }}
          className="p-3 bg-white/80 backdrop-blur-sm rounded-full shadow-lg border border-red-200 hover:bg-red-50 transition"
          title="Sair da Partida"
        >
          <X className="w-5 h-5 text-red-600" />
        </button>
      )}
      <button
        onClick={() => setIsMuted(!isMuted)}
        className="p-3 bg-white/80 backdrop-blur-sm rounded-full shadow-lg border border-gray-200 hover:bg-white transition"
        title={isMuted ? 'Ativar som' : 'Silenciar'}
      >
        {isMuted ? <VolumeX className="w-5 h-5 text-red-500" /> : <Volume2 className="w-5 h-5 text-indigo-600" />}
      </button>
    </div>
  );

  if (phase === 'setup') {
    const allSelected = selectedCategories.length === DICTIONARY_CATEGORIES.length;

    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-emerald-200 via-teal-200 to-indigo-300 font-sans p-4 relative"
        onClick={() => setOpenAvatarPicker(null)}
      >
        <TopControls />
        <style dangerouslySetInnerHTML={{ __html: globalStyles }} />

        <button
          onClick={handleExitToMainMenu}
          className="fixed top-4 left-4 p-3 bg-white/80 backdrop-blur-sm rounded-full shadow-lg border border-gray-200 flex items-center gap-2 text-gray-700 hover:text-indigo-600 font-bold transition z-50"
        >
          <ArrowLeft className="w-5 h-5" /> Voltar
        </button>

        {openAvatarPicker !== null && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-bounce-in"
            onClick={() => setOpenAvatarPicker(null)}
          >
            <div
              className="bg-white border-4 border-yellow-300 rounded-3xl p-6 max-w-sm w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-extrabold text-gray-800">Escolha um Avatar</h3>
                <button
                  onClick={() => setOpenAvatarPicker(null)}
                  className="text-gray-400 hover:text-red-500 bg-gray-100 rounded-full p-1 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex flex-wrap justify-center gap-4">
                {AVATARS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => updateTeamAvatar(openAvatarPicker, emoji)}
                    className="text-4xl p-3 bg-gray-50 hover:bg-yellow-100 rounded-2xl transition hover:scale-110 shadow-sm border border-gray-100 hover:border-yellow-300"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div
          className="glass-card p-8 md:p-10 rounded-[3rem] shadow-2xl max-w-xl w-full animate-bounce-in relative overflow-hidden my-14"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="absolute top-0 left-0 w-full h-4 bg-gradient-to-r from-emerald-400 to-indigo-500" />
          <div className="flex items-center justify-center gap-2 mb-1">
            <BookOpen className="w-8 h-8 text-teal-600" />
            <h1 className="text-3xl md:text-4xl font-extrabold text-center text-transparent bg-clip-text bg-gradient-to-r from-teal-600 to-indigo-600">
              Modo Dicionário
            </h1>
          </div>
          <p className="text-center text-gray-600 font-medium mb-6">
            Filtre por CEFR, categoria temática e modo de jogo! 📖✨
          </p>

          <div className="space-y-5">
            <div className="bg-yellow-50/80 p-4 rounded-3xl border-2 border-yellow-200 shadow-sm">
              <p className="text-sm font-bold text-yellow-700 mb-3 ml-2">
                Jogadores ({teamInputs.length}/{MAX_TEAMS})
              </p>
              <div className="space-y-3 max-h-44 overflow-y-auto pr-2">
                {teamInputs.map((team, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenAvatarPicker(i)}
                      className="w-12 h-12 flex-shrink-0 flex items-center justify-center text-2xl bg-white border-2 border-yellow-200 rounded-2xl hover:bg-yellow-100 hover:scale-105 transition shadow-sm"
                    >
                      {team.avatar}
                    </button>
                    <input
                      type="text"
                      value={team.name}
                      onChange={(e) => updateTeamInput(i, e.target.value)}
                      placeholder={`Jogador ${i + 1}`}
                      maxLength={20}
                      className="flex-1 px-4 py-3 rounded-2xl border-2 border-yellow-200 focus:border-yellow-400 outline-none font-bold text-yellow-800 placeholder-yellow-300 bg-white"
                    />
                    {teamInputs.length > MIN_TEAMS && (
                      <button
                        type="button"
                        onClick={() => removeTeamInput(i)}
                        className="p-2 rounded-full bg-white text-red-400 hover:text-red-600 shadow-sm transition"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {teamInputs.length < MAX_TEAMS && (
                <button
                  type="button"
                  onClick={addTeamInput}
                  className="mt-3 inline-flex items-center justify-center w-full gap-2 text-sm font-bold text-yellow-700 bg-white hover:bg-yellow-100 rounded-2xl py-2.5 shadow-sm transition"
                >
                  <Plus className="w-4 h-4" /> Adicionar jogador
                </button>
              )}
            </div>

            <div className="bg-rose-50/90 p-4 rounded-3xl border-2 border-rose-200 shadow-sm flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-rose-600 flex-shrink-0" />
                <div>
                  <p className="text-sm font-bold text-rose-900">Bloquear conteúdo adulto</p>
                  <p className="text-xs text-rose-700">Remove palavras com tags adulto e ofensivo</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBlockAdultContent((prev) => !prev)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition ${
                  blockAdultContent
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-white text-rose-700 border border-rose-300'
                }`}
              >
                {blockAdultContent ? 'Ativo' : 'Desligado'}
              </button>
            </div>

            <div className="bg-indigo-50/80 p-4 rounded-3xl border-2 border-indigo-200 shadow-sm">
              <p className="text-sm font-bold text-indigo-800 mb-3 ml-2 flex items-center gap-2">
                <Layers className="w-4 h-4" /> Tipo de Desafio
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'translation', label: 'Quiz Clássico' },
                  { id: 'intruder', label: 'Intruso' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSubMode(m.id)}
                    className={`py-2.5 px-3 rounded-2xl font-bold text-sm transition ${
                      subMode === m.id
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'bg-white text-indigo-700 hover:bg-indigo-100'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {subMode === 'translation' && (
              <div className="bg-purple-50/80 p-4 rounded-3xl border-2 border-purple-200 shadow-sm">
                <p className="text-sm font-bold text-purple-700 mb-3 ml-2 flex items-center gap-2">
                  <ArrowLeftRight className="w-4 h-4" /> Direção da Tradução
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'fr-pt', label: '🇫🇷 Francês → 🇧🇷 PT' },
                    { id: 'pt-fr', label: '🇧🇷 PT → 🇫🇷 Francês' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDirection(opt.id)}
                      className={`py-2.5 px-3 rounded-2xl font-bold text-sm transition ${
                        direction === opt.id
                          ? 'bg-purple-600 text-white shadow-md scale-[1.02]'
                          : 'bg-white text-purple-700 hover:bg-purple-100 shadow-sm'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-sky-50/80 p-4 rounded-3xl border-2 border-sky-200 shadow-sm">
              <div className="flex items-center justify-between mb-3 px-1">
                <p className="text-sm font-bold text-sky-900">
                  Nível CEFR {selectedCefr.length === 0 ? '(Todos)' : `(${selectedCefr.join(', ')})`}
                </p>
                {selectedCefr.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCefr([])}
                    className="text-xs font-bold text-sky-700 bg-white px-2.5 py-1 rounded-full border border-sky-200"
                  >
                    Limpar
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {CEFR_LEVELS.map((level) => {
                  const active = selectedCefr.includes(level);
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => toggleCefr(level)}
                      className={`px-3.5 py-1.5 rounded-xl font-bold text-sm transition ${
                        active
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'bg-white text-sky-800 border border-sky-200 hover:bg-sky-100'
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-teal-50/80 p-4 rounded-3xl border-2 border-teal-200 shadow-sm">
              <div className="flex items-center justify-between mb-3 px-1">
                <p className="text-sm font-bold text-teal-800">
                  Classes gramaticais ({selectedCategories.length}/{DICTIONARY_CATEGORIES.length})
                </p>
                <button
                  type="button"
                  onClick={allSelected ? clearCategories : selectAllCategories}
                  className="text-xs font-bold text-teal-700 bg-white hover:bg-teal-100 px-3 py-1 rounded-full border border-teal-200 transition"
                >
                  {allSelected ? 'Desmarcar todos' : 'Selecionar todos'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {DICTIONARY_CATEGORIES.map((cat) => {
                  const checked = selectedCategories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border-2 text-left font-bold text-sm transition ${
                        checked
                          ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                          : 'bg-white text-gray-700 border-teal-100 hover:border-teal-300'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 border ${
                          checked ? 'bg-white text-teal-600 border-white' : 'border-gray-300 bg-gray-50'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-emerald-50/80 p-4 rounded-3xl border-2 border-emerald-200 shadow-sm">
              <div className="flex items-center justify-between mb-2 px-1">
                <p className="text-sm font-bold text-emerald-900 flex items-center gap-1.5">
                  <Filter className="w-4 h-4" /> Categorias temáticas{' '}
                  {selectedTopics.length === 0 ? '(Todas)' : `(${selectedTopics.length})`}
                </p>
                {selectedTopics.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTopics([])}
                    className="text-xs font-bold text-emerald-700 bg-white px-2.5 py-1 rounded-full border border-emerald-200"
                  >
                    Limpar
                  </button>
                )}
              </div>
              <input
                type="text"
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
                placeholder="Buscar tema (ex: comida, formal, viagem)..."
                className="w-full mb-2.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-white text-sm font-medium text-gray-700 outline-none focus:border-emerald-400"
              />
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                {filteredTopics.map(({ tag, count }) => {
                  const active = selectedTopics.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTopic(tag)}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold transition ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {formatTopic(tag)} <span className="opacity-70">({count})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-blue-50/80 p-4 rounded-3xl border-2 border-blue-200 shadow-sm">
              <p className="text-sm font-bold text-blue-700 mb-3 ml-2">
                Palavras por jogador:{' '}
                <span className="bg-blue-600 text-white px-2 py-1 rounded-full">{rounds}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {[3, 5, 10, 15, 20, 30].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRounds(n)}
                    className={`px-4 py-2 rounded-2xl font-bold text-sm transition ${
                      rounds === n
                        ? 'bg-blue-500 text-white shadow-md scale-105'
                        : 'bg-white text-blue-600 hover:bg-blue-100 shadow-sm'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-orange-50/80 p-4 rounded-3xl border-2 border-orange-200 shadow-sm">
              <p className="text-sm font-bold text-orange-700 mb-3 ml-2 flex items-center gap-2">
                <Clock className="w-4 h-4" /> Contra o Relógio
              </p>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { val: 0, label: 'Livre' },
                  { val: 10, label: '10s' },
                  { val: 15, label: '15s' },
                  { val: 20, label: '20s' }
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setTimeLimit(opt.val)}
                    className={`px-2 py-2.5 rounded-2xl font-bold text-sm transition ${
                      timeLimit === opt.val
                        ? 'bg-orange-500 text-white shadow-md scale-105'
                        : 'bg-white text-orange-600 hover:bg-orange-100 shadow-sm'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {setupError && (
              <p className="text-red-600 font-bold text-sm text-center animate-shake">{setupError}</p>
            )}

            <button
              disabled={isLoadingFiles}
              onClick={startGame}
              className="w-full bg-gradient-to-r from-teal-500 to-indigo-500 hover:from-teal-400 hover:to-indigo-400 text-white font-bold py-4 rounded-3xl shadow-lg transform transition hover:scale-105 active:scale-95 flex items-center justify-center gap-2 text-xl disabled:opacity-50"
            >
              {isLoadingFiles ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" /> Carregando dicionário...
                </>
              ) : (
                <>
                  Começar Dicionário <Sparkles className="w-6 h-6" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'finished') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-emerald-100 via-teal-100 to-indigo-200 font-sans p-4 relative">
        <TopControls />
        <style dangerouslySetInnerHTML={{ __html: globalStyles }} />

        <div className="glass-card p-8 md:p-10 rounded-[3rem] shadow-2xl max-w-md w-full text-center animate-bounce-in">
          <div className="relative inline-block mb-4">
            <Trophy className="w-24 h-24 text-yellow-500" />
            <div className="absolute -bottom-2 -right-2 text-5xl drop-shadow-md">
              {winners.length === 1 ? winners[0].avatar : '👑'}
            </div>
          </div>

          <h2 className="text-3xl font-extrabold text-teal-800 mb-1">
            {teams.length === 1
              ? 'Fim de Jogo!'
              : winners.length > 1
                ? 'Empate!'
                : `Vitória: ${winners[0].name}!`}
          </h2>
          <p className="text-gray-600 mb-6">
            {teams.length === 1
              ? `Você fez ${topScore} pontos em ${rounds} palavra(s)!`
              : winners.length > 1
                ? `${winners.map((w) => w.name).join(' e ')} empataram com ${topScore} pts.`
                : `Com ${topScore} pontos em ${rounds} palavra(s).`}
          </p>

          <div className="space-y-3 mb-6">
            {ranking.map((team) => (
              <div
                key={team.name}
                className={`flex items-center justify-between p-4 rounded-2xl border-2 ${
                  team.score === topScore ? 'bg-yellow-50 border-yellow-300' : 'bg-white/80 border-transparent'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full flex items-center justify-center text-xl bg-indigo-50 shadow-sm border border-indigo-100">
                    {team.avatar}
                  </span>
                  <span className="font-bold text-gray-700 truncate max-w-[150px]">{team.name}</span>
                </div>
                <span className="font-extrabold text-indigo-600 text-xl">{team.score}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-3">
            <button
              onClick={handleDownloadPdf}
              disabled={playedWords.length === 0}
              className="w-full font-bold py-3.5 rounded-3xl shadow-md transition flex items-center justify-center gap-2 text-base bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
            >
              <Download className="w-5 h-5" />
              Baixar PDF do Round ({playedWords.length})
            </button>
            <button
              onClick={handleSaveRanking}
              disabled={rankingSaved || savingRanking}
              className={`w-full font-bold py-3.5 rounded-3xl shadow-md transition flex items-center justify-center gap-2 text-base ${
                rankingSaved
                  ? 'bg-emerald-100 text-emerald-700 border-2 border-emerald-300'
                  : 'bg-yellow-400 hover:bg-yellow-500 text-yellow-950'
              }`}
            >
              <Trophy className="w-5 h-5" />
              {rankingSaved ? 'Salvo no Ranking!' : savingRanking ? 'Salvando...' : 'Salvar no Ranking da Turma'}
            </button>
            <button
              onClick={resetToSetup}
              className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold py-4 rounded-3xl shadow-lg transform transition hover:scale-105 text-lg"
            >
              Jogar novamente
            </button>
            <button
              onClick={handleExitToMainMenu}
              className="w-full bg-gray-800 hover:bg-gray-900 text-white font-bold py-3.5 rounded-3xl shadow-md transition text-base"
            >
              Voltar ao menu principal
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hintTopics = question
    ? (question.topics || []).filter(
        (t) => !selectedTopics.includes(t) && (!blockAdultContent || !BLOCKED_TOPICS.has(t))
      )
    : [];
  const hasHint = question && question.mode !== 'intruder' && (hintTopics.length > 0 || question.cefr);

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-100 via-teal-100 to-indigo-100 font-sans flex flex-col md:flex-row relative">
      <TopControls />
      <style dangerouslySetInnerHTML={{ __html: globalStyles }} />

      <div className="w-full md:w-72 bg-white/60 backdrop-blur-md border-r border-white/40 p-6 flex flex-col shadow-xl z-10">
        <div className="bg-gradient-to-r from-teal-500 to-indigo-500 p-4 rounded-3xl shadow-md text-white mb-6">
          <p className="text-sm font-semibold opacity-80 uppercase tracking-wider">Dicionário • Rodada</p>
          <p className="text-3xl font-extrabold">
            {Math.min(Math.floor(turnsDone / teams.length) + 1, rounds)}{' '}
            <span className="text-lg opacity-80">de {rounds}</span>
          </p>
          {teams.length > 1 && (
            <p className="mt-2 text-sm opacity-90 flex items-center gap-1">
              Vez de:{' '}
              <span className="font-bold text-lg">
                {currentTeam?.avatar} {currentTeam?.name}
              </span>
            </p>
          )}
        </div>

        <div className="space-y-3 flex-1 overflow-y-auto max-h-[50vh] pr-1">
          {teams.map((team, i) => (
            <div
              key={team.name}
              className={`flex items-center justify-between p-3 rounded-2xl border-2 transition-all ${
                i === turnIndex
                  ? 'bg-teal-50 border-teal-300 shadow-sm scale-[1.02]'
                  : 'bg-white/80 border-transparent'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-xl drop-shadow-sm">{team.avatar}</span>
                <span className="font-bold text-gray-700 truncate max-w-[110px]">{team.name}</span>
                {team.score === topScoreInGame(teams) && team.score > 0 && (
                  <Star className="w-4 h-4 text-yellow-500 fill-current ml-1" />
                )}
              </div>
              <span className="font-extrabold text-teal-600 text-lg">{team.score}</span>
            </div>
          ))}
        </div>

        <p className="text-xs text-gray-500 mt-4 text-center">
          Progresso: {turnsDone}/{totalTurns} palavras
        </p>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="glass-card w-full max-w-2xl rounded-[3rem] p-8 md:p-12 shadow-2xl relative overflow-hidden">
          {!feedback && timeLimit > 0 && question && (
            <div className="absolute top-0 left-0 w-full h-3 bg-gray-100 rounded-t-[3rem] overflow-hidden">
              <div
                className={`h-full transition-all duration-1000 ease-linear ${
                  timeLeft <= 5 ? 'bg-red-500' : 'bg-orange-400'
                }`}
                style={{ width: `${(timeLeft / timeLimit) * 100}%` }}
              />
            </div>
          )}

          {!question ? (
            <div className="flex flex-col items-center justify-center py-16 space-y-4">
              <RefreshCw className="w-12 h-12 text-teal-500 animate-spin" />
              <p className="font-bold text-xl text-gray-500">Sem palavras suficientes para esse filtro.</p>
              <button
                onClick={resetToSetup}
                className="px-6 py-2.5 rounded-2xl bg-teal-600 text-white font-bold"
              >
                Voltar aos filtros
              </button>
            </div>
          ) : (
            <div className="animate-bounce-in mt-2">
              {teams.length > 1 && (
                <p className="text-center text-lg font-extrabold text-teal-700 mb-4 flex justify-center items-center gap-2">
                  <span className="text-2xl">{currentTeam?.avatar}</span> Palavra para {currentTeam?.name}
                </p>
              )}

              <div className="flex flex-wrap justify-center gap-2 mb-4">
                <span className={`px-4 py-1.5 rounded-full font-bold text-sm ${question.categoryBadge}`}>
                  {question.categoryLabel}
                </span>
                {question.cefr && (
                  <span className="px-3 py-1.5 rounded-full font-bold text-sm bg-sky-100 text-sky-800">
                    {question.cefr}
                  </span>
                )}
              </div>

              <div className="text-center mb-6">
                <p className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">
                  {question.promptLabel}
                </p>
                <h2 className="text-4xl md:text-5xl font-extrabold text-gray-800 break-words">
                  {question.promptWord}
                </h2>
              </div>

              {!feedback && hasHint && (
                <div className="flex justify-center mb-5">
                  {!showHint ? (
                    <button
                      type="button"
                      onClick={() => setShowHint(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 px-3.5 py-1.5 rounded-full transition"
                    >
                      <HelpCircle className="w-3.5 h-3.5" /> Ver dica (vale {Math.floor(POINTS_PER_HIT / 2)} pts)
                    </button>
                  ) : (
                    <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-4 py-1.5 rounded-full">
                      {hintTopics.length > 0
                        ? `Contexto: ${hintTopics.slice(0, 3).map(formatTopic).join(' • ')}`
                        : `Nível CEFR: ${question.cefr}`}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {question.options.map((opt, idx) => {
                  const isCorrectOpt = normalizeText(opt) === normalizeText(question.correctAnswer);
                  const isChosenOpt = feedback && feedback.chosenOption === opt;

                  let btnStyle =
                    'bg-white border-2 border-indigo-100 hover:border-teal-400 hover:bg-teal-50 text-gray-800 hover:-translate-y-1 active:scale-95';

                  if (feedback) {
                    if (isCorrectOpt) {
                      btnStyle = 'bg-green-100 border-2 border-green-500 text-green-800 scale-[1.02]';
                    } else if (isChosenOpt) {
                      btnStyle = 'bg-red-100 border-2 border-red-400 text-red-700';
                    } else {
                      btnStyle = 'bg-white/60 border-2 border-gray-100 text-gray-400 opacity-60';
                    }
                  }

                  return (
                    <button
                      key={`${opt}-${idx}`}
                      disabled={Boolean(feedback)}
                      onClick={() => submitOption(opt)}
                      className={`font-bold text-lg md:text-xl py-4 px-5 rounded-2xl shadow-sm transform transition ${btnStyle}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {feedback && (
                <div
                  className={`mt-6 p-6 rounded-3xl flex flex-col items-center justify-center border-2 ${
                    feedback.result === 'correct'
                      ? 'bg-green-50 border-green-200 animate-bounce-in'
                      : 'bg-red-50 border-red-200 animate-shake'
                  }`}
                >
                  {feedback.result === 'correct' ? (
                    <>
                      <CheckCircle2 className="w-12 h-12 text-green-500 mb-2" />
                      <h3 className="text-2xl font-extrabold text-green-700">
                        Très bien! +{feedback.earned} pontos
                      </h3>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-12 h-12 text-red-500 mb-2" />
                      <h3 className="text-2xl font-extrabold text-red-700">
                        {feedback.result === 'timeout' ? 'Tempo esgotado!' : 'Quase lá...'}
                      </h3>
                      <p className="text-red-600 mt-1">
                        Resposta correta:{' '}
                        <span className="font-black bg-red-200 px-2 py-0.5 rounded">
                          {question.correctAnswer}
                        </span>
                      </p>
                    </>
                  )}

                  {question.extraAnswers?.length > 0 && question.mode !== 'translation' && (
                    <p className="text-sm text-gray-600 mt-3 text-center">
                      <span className="font-bold">Significado em PT:</span> {question.extraAnswers.join(', ')}
                    </p>
                  )}

                  {question.mode === 'translation' && question.extraAnswers.length > 1 && (
                    <p className="text-sm text-gray-600 mt-3 text-center">
                      <span className="font-bold">Outras traduções em PT:</span>{' '}
                      {question.extraAnswers.join(', ')}
                    </p>
                  )}

                  <button
                    onClick={nextTurn}
                    className="mt-5 font-bold py-4 px-10 w-full md:w-auto rounded-2xl shadow-lg transform transition hover:scale-105 flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-900 text-white text-lg"
                  >
                    {turnsDone + 1 >= totalTurns ? 'Ver resultado final' : 'Próxima palavra'}{' '}
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
