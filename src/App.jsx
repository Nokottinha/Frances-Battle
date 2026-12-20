import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy, Sparkles, CheckCircle2, XCircle, ArrowRight, RefreshCw, Lightbulb,
  Plus, X, Star, Volume2, VolumeX, Lock, Unlock, ArrowLeft, Save, BookOpen,
  Pencil, Trash2, Download, Clock, Filter, Flame, RotateCcw
} from 'lucide-react';
import DictionaryMode from './DictionaryMode';
import {
  RankingModal,
  DifficultiesModal,
  AdminDifficultiesSummary,
  saveToRanking
} from './CommunityModals';

// COLOQUE AQUI A URL DO SEU WORKER CLOUDFLARE
const API_URL = 'https://bataille-api.myqueiaswin.workers.dev';

const AVATARS = ['🦊', '🐱', '🐼', '🐸', '🐷', '🐙', '🦄', '🦖', '👻', '🤖', '👽', '🦉', '🦀', '🦁'];

const LEVELS = {
  facile: { label: 'Fácil', points: 10, multipleChoice: true },
  moyen: { label: 'Médio', points: 20, multipleChoice: false },
  difficile: { label: 'Difícil', points: 30, multipleChoice: false }
};

const CEFR_OPTIONS = ['Todos', 'A0', 'A1', 'A2', 'B1'];
const VERB_GROUPS = ['Todos', '1º grupo', '2º grupo', '3º grupo'];

const INITIAL_QUESTION_STATE = {
  level: 'facile',
  cefr: 'A1',
  verbGroup: '1º grupo',
  isPronominal: false,
  isMaisonEtre: false,
  isNegative: false,
  sentence: '',
  infinitive: '',
  correctAnswer: '',
  options: '',
  translation: '',
  tense: '',
  explanation: ''
};

const FALLBACK_BANK = [
  {
    level: 'facile',
    cefr: 'A0',
    verbGroup: '1º grupo',
    isPronominal: false,
    isMaisonEtre: false,
    isNegative: false,
    sentence: 'Je ___ une pomme.',
    infinitive: 'manger',
    correctAnswer: 'mange',
    options: ['mange', 'manges', 'mangeons', 'mangent'],
    translation: 'Eu como uma maçã.',
    tense: 'présent',
    explanation: 'Com "je", os verbos em -er recebem a terminação -e no presente.'
  }
];

const MAX_TEAMS = 10;
const MIN_TEAMS = 1;

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const pickRandomAvatar = (usedAvatars = []) => {
  const pool = AVATARS.filter((emoji) => !usedAvatars.includes(emoji));
  const source = pool.length > 0 ? pool : AVATARS;
  return source[Math.floor(Math.random() * source.length)];
};

const stripAccents = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const normalize = (s) => s.trim().toLowerCase().replace(/\s+/g, ' ').replace(/’/g, "'");

const checkAnswer = (given, correct) => {
  let g = normalize(given);
  const c = normalize(correct);

  const pronouns = ["j'", "je ", "tu ", "il ", "elle ", "on ", "nous ", "vous ", "ils ", "elles "];
  for (const p of pronouns) {
    if (g.startsWith(p) && !c.startsWith(p)) {
      g = g.slice(p.length).trim();
      break;
    }
  }

  if (g === c) return 'correct';
  if (stripAccents(g) === stripAccents(c)) return 'close';
  return 'incorrect';
};

const pdfSafeText = (str) =>
  String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

const buildNormalRoundPdfBlob = ({ entries, ranking, rounds, tenses }) => {
  const lines = [];
  const pushLine = (text, x, y, size = 10, bold = false) => {
    lines.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfSafeText(text)}) Tj ET`);
  };

  let y = 785;
  const nowStr = new Date().toLocaleString('pt-BR');
  const modeLabel = tenses.length > 0 ? `Normal (${tenses.join(', ')})` : 'Normal (Todas)';

  pushLine('BATAILLE DE VERBES - RESUMO DO ROUND', 40, y, 16, true);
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
  pushLine('QUESTOES JOGADAS NO ROUND', 40, y, 12, true);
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
    const statusLabel = item.result === 'correct' ? 'ACERTOU' : item.result === 'timeout' ? 'TEMPO' : 'ERROU';
    pushLine(`${i + 1}. ${item.player}`.slice(0, 20), 40, y, 8.5, true);
    pushLine(String(item.promptWord).slice(0, 28), 135, y, 8.5, false);
    pushLine(String(item.correctAnswer || '').slice(0, 24), 295, y, 8.5, false);
    pushLine(statusLabel, 445, y, 8.5, true);
    pushLine(item.cefr || '-', 520, y, 8.5, false);
    y -= 11;

    if (item.result !== 'correct') {
      const given = String(item.givenAnswer || '(sem resposta)').slice(0, 88);
      pushLine(`Resp. dada: ${given}`, 54, y, 8, false);
      y -= 10;
    }

    const ctx = Array.isArray(item.topics) && item.topics.length > 0 ? item.topics.join(', ') : 'sem contexto';
    pushLine(`Contexto: ${ctx}`.slice(0, 95), 54, y, 7.5, false);
    y -= 14;
  });

  const streamContent = lines.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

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
};


// ==========================================
// EFEITOS DAS CARTAS (GAMEFICAÇÃO)
// ==========================================
const CARD_EFFECTS = {
  base: [
    { id: 'b1', name: 'Sorte Menor', desc: '+10 pts', icon: '🪙', color: 'bg-blue-500', sound: 'base.mp3', exec: (pts) => ({ selfPts: pts + 10, msg: 'Ganhou 10 pontos extras!' }) },
    { id: 'b2', name: 'Bônus Leve', desc: '+50%', icon: '📈', color: 'bg-indigo-500', sound: 'base.mp3', exec: (pts) => ({ selfPts: Math.round(pts * 1.5), msg: 'Pontos da rodada aumentaram 50%!' }) },
    { id: 'b3', name: 'Balão', desc: '+15 pts', icon: '🎈', color: 'bg-sky-500', sound: 'base.mp3', exec: (pts) => ({ selfPts: pts + 15, msg: 'Ganhou 15 pontos extras!' }) }
  ],
  positive: [
    { id: 'p1', name: 'O Dobro!', desc: 'Pontos x2', icon: '🚀', color: 'bg-emerald-500', sound: 'positivo.mp3', exec: (pts) => ({ selfPts: pts * 2, msg: 'Que sorte! Seus pontos foram dobrados!' }) },
    { id: 'p2', name: 'O Triplo!', desc: 'Pontos x3', icon: '🔥', color: 'bg-orange-500', sound: 'positivo.mp3', exec: (pts) => ({ selfPts: pts * 3, msg: 'INCRÍVEL! Seus pontos foram triplicados!' }) },
    { id: 'p3', name: 'Tesouro', desc: '+40 pts', icon: '💎', color: 'bg-yellow-500', sound: 'positivo.mp3', exec: (pts) => ({ selfPts: pts + 40, msg: 'Você encontrou o tesouro de 40 pontos!' }) },
    { id: 'p4', name: 'Bênção Eterna', desc: '+20% fixo', icon: '✨', color: 'bg-cyan-500', sound: 'positivo.mp3', exec: (pts) => ({ selfPts: pts, selfBuff: 1.2, msg: 'Bênção Eterna! +20% em todos os seus próximos acertos.' }) }
  ],
  negative: [
    { id: 'n1', name: 'Ai...', desc: 'Ganha só metade', icon: '✂️', color: 'bg-red-500', sound: 'negativo.mp3', exec: (pts) => ({ selfPts: Math.round(pts * 0.5), msg: 'Corte: Ganhou apenas metade dos pontos da rodada...' }) },
    { id: 'n2', name: 'Azar', desc: '-10 pts', icon: '🌧️', color: 'bg-slate-600', sound: 'negativo.mp3', exec: (pts) => ({ selfPts: pts - 10, msg: 'Chuva de azar: Perdeu 10 pontos.' }) },
    { id: 'n3', name: 'Zicado', desc: '0 pts', icon: '💩', color: 'bg-amber-700', sound: 'negativo.mp3', exec: (pts) => ({ selfPts: 0, msg: 'Zicado! Você não ganhou NENHUM ponto nesta rodada.' }) },
    { id: 'n4', name: 'Maldição', desc: '-10% fixo', icon: '🧟', color: 'bg-rose-800', sound: 'negativo.mp3', exec: (pts) => ({ selfPts: pts, selfBuff: 0.9, msg: 'Amaldiçoado! -10% de pontos fixo nas próximas rodadas.' }) }
  ],
  chaos: [
    {
      id: 'c1', name: 'Vampiro', desc: 'Rouba pts', icon: '🦇', color: 'bg-purple-700', sound: 'caos.mp3',
      exec: (pts, teams) => {
        const hasRivais = teams.length > 1;
        return {
          selfPts: pts + (hasRivais ? (teams.length - 1) * 10 : 10),
          allOthersPts: -10,
          msg: hasRivais ? 'Vampirismo: Roubou 10 pontos de cada rival!' : 'Morcego solitário: Ganhou +10 pts extras.'
        };
      }
    },
    {
      id: 'c2', name: 'Meteoro', desc: 'Rival perde pts', icon: '☄️', color: 'bg-stone-700', sound: 'caos.mp3',
      exec: (pts) => ({ selfPts: pts, randomEnemyPts: -25, msg: 'Meteoro: Um desastre!' })
    },
    {
      id: 'c3', name: 'Comunismo', desc: 'Pts p/ Todos', icon: '🤝', color: 'bg-red-600', sound: 'caos.mp3',
      exec: (pts) => ({ selfPts: pts, setAllPts: pts, msg: 'Distribuição justa! Todos ganharam os mesmos pontos que você nesta rodada.' })
    },
    {
      id: 'c4', name: 'Revolução', desc: 'Troca c/ o Líder', icon: '🔄', color: 'bg-fuchsia-600', sound: 'caos.mp3',
      exec: (pts) => ({ selfPts: pts, swapLeader: true, msg: 'Revolução!' })
    },
    {
      id: 'c5', name: 'Roleta Russa', desc: '+100 ou Zera', icon: '🎲', color: 'bg-teal-600', sound: 'caos.mp3',
      exec: (pts) => {
        const isLucky = Math.random() > 0.5;
        return { selfPts: isLucky ? pts + 100 : 0, msg: isLucky ? 'TIROU A SORTE GRANDE! Ganhou +100 Pontos!' : 'A roleta falhou... Rodada totalmente zerada.' };
      }
    }
  ]
};

const globalStyles = `
  @keyframes bounce-in { 0% { transform: scale(0.8); opacity: 0; } 60% { transform: scale(1.05); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
  .animate-bounce-in { animation: bounce-in 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards; }
  @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  .animate-shake { animation: shake 0.3s ease-in-out; }
  .glass-card { background: rgba(255, 255, 255, 0.85); backdrop-filter: blur(12px); border: 2px solid rgba(255, 255, 255, 0.5); box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1); }
  .card-flip-hover:hover { transform: scale(1.05) translateY(-5px); box-shadow: 0 10px 25px rgba(0,0,0,0.2); }
`;

function topScoreInGame(teams) {
  return teams.reduce((max, t) => Math.max(max, t.score), 0);
}

const CreditsFooter = () => (
  <div className="mt-8 text-center text-sm font-medium text-gray-700/80 z-10 relative animate-bounce-in pb-4">
    <p>
      Desenvolvido por <span className="font-bold text-gray-900">Myqueias Costa</span>,{' '}
      apoiado por <span className="font-bold text-indigo-700">Gemini</span> & <span className="font-bold text-orange-700">Claude</span>.
      Modo dicionário enriquecido por <span className="font-bold text-indigo-700">kaikki.org</span>.
    </p>
    <p className="mt-1">
      Supervisão e aulas incríveis de francês:{' '}
      <a
        href="https://www.instagram.com/francescombiancacortez/"
        target="_blank"
        rel="noopener noreferrer"
        className="font-black text-pink-600 hover:text-pink-700 underline decoration-pink-300 transition-all hover:scale-105 inline-block"
        title="Quer aprender francês? Fale com a Bianca!"
      >
        Profª Bianca ✨
      </a>
    </p>
    <p className="mt-2 text-xs opacity-60 font-bold">
      Infraestrutura por Cloudflare Workers ⚡
    </p>
    <p className="mt-2 text-xs opacity-60 font-bold">
      Versão 1.4.0
    </p>
  </div>
);

export default function App() {
  const [phase, setPhase] = useState('setup');

  const [teamInputs, setTeamInputs] = useState(() => [
    { name: 'Jogador 1', avatar: pickRandomAvatar() }
  ]);
  const [openAvatarPicker, setOpenAvatarPicker] = useState(null);

  // Modais comunitários
  const [showRankingModal, setShowRankingModal] = useState(false);
  const [showDifficultiesModal, setShowDifficultiesModal] = useState(false);

  // Configurações & Novos Filtros
  const [rounds, setRounds] = useState(3);
  const [answerFormat, setAnswerFormat] = useState('multiple'); // 'multiple' (10 pts) | 'typing' (20 pts)
  const [selectedCefr, setSelectedCefr] = useState('Todos');
  const [selectedTenses, setSelectedTenses] = useState([]); // [] = misturar todas as categorias
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [selectedVerbGroup, setSelectedVerbGroup] = useState('Todos');
  const [onlyPronominal, setOnlyPronominal] = useState(false);
  const [onlyMaisonEtre, setOnlyMaisonEtre] = useState(false);
  const [onlyNegative, setOnlyNegative] = useState(false);
  const [timeLimit, setTimeLimit] = useState(0);

  const [setupError, setSetupError] = useState('');
  const [questionBank, setQuestionBank] = useState(FALLBACK_BANK);
  const [isLoadingDB, setIsLoadingDB] = useState(true);
  const [usedQuestions, setUsedQuestions] = useState([]);

  const [teams, setTeams] = useState([]);
  const [turnsDone, setTurnsDone] = useState(0);

  const [question, setQuestion] = useState(null);
  const [answer, setAnswer] = useState('');

  const [feedback, setFeedback] = useState(null);
  const [cardGameState, setCardGameState] = useState(null);
  const [generatedCards, setGeneratedCards] = useState([]);
  const [pickedCardIndex, setPickedCardIndex] = useState(null);
  const [cardMsg, setCardMsg] = useState('');

  const [timeLeft, setTimeLeft] = useState(0);
  const [hintShown, setHintShown] = useState(false);
  const [hintIndex, setHintIndex] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [currentCardAudio, setCurrentCardAudio] = useState(null);

  const [playedQuestions, setPlayedQuestions] = useState([]);
  const [rankingSaved, setRankingSaved] = useState(false);
  const [savingRanking, setSavingRanking] = useState(false);

  const [bgm] = useState(() => {
    const audio = new Audio('/sounds/background_sound.mp3');
    audio.loop = true; audio.volume = 0.15; return audio;
  });
  const [tipAudio] = useState(() => {
    const audio = new Audio('/sounds/tip.mp3');
    audio.loop = true; audio.volume = 0.3; return audio;
  });

  useEffect(() => {
    bgm.muted = isMuted;
    tipAudio.muted = isMuted;
  }, [isMuted, bgm, tipAudio]);

  const playSound = (fileName) => {
    if (isMuted) return;
    const audio = new Audio(`/sounds/${fileName}`);
    audio.volume = 0.6;
    audio.play().catch(() => {});
  };

  const fetchQuestions = async () => {
    setIsLoadingDB(true);
    try {
      const res = await fetch(API_URL);
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) setQuestionBank(data);
    } catch (e) { console.warn('Usando fallback.'); }
    setIsLoadingDB(false);
  };

  useEffect(() => { fetchQuestions(); }, []);

  const recordPlayedQuestion = (q, team, result, givenAnswer = '') => {
    if (!q) return;
    const topics = [
      q.tense,
      q.verbGroup,
      q.isPronominal && 'pronominal',
      q.isMaisonEtre && 'casinha etre',
      q.isNegative && 'negativa'
    ].filter(Boolean);

    setPlayedQuestions((prev) => [
      ...prev,
      {
        player: team?.name || 'Jogador',
        promptWord: q.sentence,
        givenAnswer: givenAnswer || '(sem resposta)',
        correctAnswer: q.correctAnswer,
        result,
        cefr: q.cefr || '-',
        topics,
      },
    ]);
  };

  // Temporizador
  useEffect(() => {
    if (phase === 'playing' && !feedback && timeLimit > 0 && question) {
      const timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleTimeOut();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [phase, feedback, question, timeLimit]);

  const handleTimeOut = () => {
    tipAudio.pause(); tipAudio.currentTime = 0;
    playSound('wrong_answer.mp3');
    recordPlayedQuestion(question, teams[turnIndex], 'timeout', '(tempo esgotado)');
    setFeedback({ result: 'timeout', baseEarned: 0, givenAnswer: '' });
  };

  // ADMIN STATE
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [adminPassInput, setAdminPassInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [newQ, setNewQ] = useState(INITIAL_QUESTION_STATE);
  const [editingIndex, setEditingIndex] = useState(null);

  const availableTenses = useMemo(
    () => [...new Set(questionBank.map((q) => q.tense).filter(Boolean))],
    [questionBank]
  );

  // Pool filtrado em tempo real
  const filteredPool = useMemo(() => {
    const hasSpecialFilter = onlyPronominal || onlyMaisonEtre || onlyNegative;

    return questionBank.filter((q) => {
      if (selectedCefr !== 'Todos' && q.cefr !== selectedCefr) return false;
      if (selectedTenses.length > 0 && !selectedTenses.includes(q.tense)) return false;
      if (selectedVerbGroup !== 'Todos' && q.verbGroup !== selectedVerbGroup) return false;

      if (hasSpecialFilter) {
        const matchesSpecial =
          (onlyPronominal && Boolean(q.isPronominal)) ||
          (onlyMaisonEtre && Boolean(q.isMaisonEtre)) ||
          (onlyNegative && Boolean(q.isNegative));
        if (!matchesSpecial) return false;
      }

      return true;
    });
  }, [
    questionBank,
    selectedCefr,
    selectedTenses,
    selectedVerbGroup,
    onlyPronominal,
    onlyMaisonEtre,
    onlyNegative
  ]);

  const hasActiveFilters =
    selectedCefr !== 'Todos' ||
    selectedTenses.length > 0 ||
    selectedVerbGroup !== 'Todos' ||
    onlyPronominal ||
    onlyMaisonEtre ||
    onlyNegative;

  const clearFilters = () => {
    setSelectedCefr('Todos');
    setSelectedTenses([]);
    setCategoryMenuOpen(false);
    setSelectedVerbGroup('Todos');
    setOnlyPronominal(false);
    setOnlyMaisonEtre(false);
    setOnlyNegative(false);
  };

  const toggleTense = (tense) => {
    setSelectedTenses((prev) =>
      prev.includes(tense) ? prev.filter((item) => item !== tense) : [...prev, tense]
    );
  };

  // LOGICA DE JOGO
  const updateTeamInput = (index, value) => setTeamInputs((prev) => prev.map((t, i) => (i === index ? { ...t, name: value } : t)));
  const updateTeamAvatar = (index, emoji) => { setTeamInputs((prev) => prev.map((t, i) => (i === index ? { ...t, avatar: emoji } : t))); setOpenAvatarPicker(null); };
  const addTeamInput = () => {
    if (teamInputs.length < MAX_TEAMS) {
      const usedAvatars = teamInputs.map((t) => t.avatar);
      setTeamInputs((prev) => [
        ...prev,
        { name: `Jogador ${prev.length + 1}`, avatar: pickRandomAvatar(usedAvatars) }
      ]);
    }
  };
  const removeTeamInput = (index) => { if (teamInputs.length > MIN_TEAMS) { setTeamInputs((prev) => prev.filter((_, i) => i !== index)); if (openAvatarPicker === index) setOpenAvatarPicker(null); } };

  const pickRandomQuestion = (currentUsed = usedQuestions) => {
    const pool = filteredPool.length > 0 ? filteredPool : FALLBACK_BANK;
    let available = pool.filter((q) => !currentUsed.includes(q.sentence));
    if (available.length === 0) available = pool;
    const chosen = available[Math.floor(Math.random() * available.length)];
    setUsedQuestions((prev) => [...prev, chosen.sentence]);
    const useMC = answerFormat === 'multiple' && Array.isArray(chosen.options) && chosen.options.length > 0;
    return { ...chosen, options: useMC ? shuffle([...chosen.options]) : [] };
  };

  const loadQuestion = (freshUsed) => {
    setFeedback(null);
    setCardGameState(null);
    setPickedCardIndex(null);
    setCardMsg('');
    setAnswer('');
    setHintShown(false);
    setHintIndex(null);
    setTimeLeft(timeLimit);
    setQuestion(pickRandomQuestion(freshUsed));
  };

  const startGame = () => {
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
    if (filteredPool.length === 0) {
      playSound('wrong_answer.mp3');
      setSetupError('Nenhuma questão encontrada com essa combinação de filtros.');
      return;
    }

    setSetupError('');
    setCategoryMenuOpen(false);
    setTeams(validTeams.map((t) => ({ name: t.name.trim(), avatar: t.avatar, score: 0, buff: 1.0 })));
    setTurnsDone(0);
    setUsedQuestions([]);
    setPlayedQuestions([]);
    setRankingSaved(false);
    setPhase('playing');
    setOpenAvatarPicker(null);
    loadQuestion([]);
    bgm.play().catch(() => {});
  };

  const resetGame = () => {
    bgm.pause(); bgm.currentTime = 0; tipAudio.pause(); tipAudio.currentTime = 0;
    setPhase('setup'); setTeams([]); setTurnsDone(0); setUsedQuestions([]);
    setPlayedQuestions([]);
    setQuestion(null); setFeedback(null); setAnswer(''); setRankingSaved(false);
  };

  // =======================================
  // LOGICA DO JOGO E DAS CARTAS
  // =======================================

  const generateCards = () => {
    const c1 = { ...CARD_EFFECTS.base[Math.floor(Math.random() * CARD_EFFECTS.base.length)], faceUp: true };
    const c2 = { ...CARD_EFFECTS.positive[Math.floor(Math.random() * CARD_EFFECTS.positive.length)], faceUp: false };
    const c3 = { ...CARD_EFFECTS.negative[Math.floor(Math.random() * CARD_EFFECTS.negative.length)], faceUp: false };
    const c4 = { ...CARD_EFFECTS.chaos[Math.floor(Math.random() * CARD_EFFECTS.chaos.length)], faceUp: false };

    setGeneratedCards(shuffle([c1, c2, c3, c4]));
    setCardGameState('picking');
  };

  const basePointsForCurrentFormat = () => (answerFormat === 'typing' ? 20 : 10);

  const submitAnswer = (given) => {
    if (!question || feedback) return;
    tipAudio.pause(); tipAudio.currentTime = 0;
    if (bgm.paused) bgm.play().catch(() => {});

    const result = checkAnswer(given, question.correctAnswer);
    let baseEarned = 0;

    if (result !== 'incorrect') {
      playSound('right_answer.mp3');
      baseEarned = basePointsForCurrentFormat();
      if (result === 'close') baseEarned = baseEarned / 2;
      if (hintShown) baseEarned = baseEarned / 2;
      baseEarned = Math.round(baseEarned);
    } else {
      playSound('wrong_answer.mp3');
    }

    recordPlayedQuestion(question, teams[turnIndex], result === 'incorrect' ? 'incorrect' : 'correct', given);
    setFeedback({ result, baseEarned, givenAnswer: given });

    if (baseEarned > 0) {
      generateCards();
    }
  };

  const contestAnswer = () => {
    if (!feedback) return;
    playSound('right_answer.mp3');
    const baseEarned = basePointsForCurrentFormat();
    setPlayedQuestions((prev) =>
      prev.length
        ? prev.map((item, i) => (i === prev.length - 1 ? { ...item, result: 'correct' } : item))
        : prev
    );
    setFeedback({ ...feedback, result: 'correct', baseEarned, contested: true });
    generateCards();
  };

  const handlePickCard = (cardIndex) => {
    const card = generatedCards[cardIndex];

    if (card.sound && !isMuted) {
      bgm.pause();
      const cardAudio = new Audio(`/sounds/${card.sound}`);
      cardAudio.volume = 0.7;
      cardAudio.onended = () => {
        if (!isMuted && phase === 'playing') bgm.play().catch(() => {});
        setCurrentCardAudio(null);
      };
      setCurrentCardAudio(cardAudio);
      cardAudio.play().catch(() => {});
    }

    setCardGameState('revealed');
    setPickedCardIndex(cardIndex);

    let newTeams = [...teams];
    let current = { ...newTeams[turnIndex] };

    let earnedThisTurn = Math.round(feedback.baseEarned * current.buff);
    let effect = card.exec(earnedThisTurn, newTeams);

    current.score = Math.max(0, current.score + effect.selfPts);
    if (effect.selfBuff) current.buff = current.buff * effect.selfBuff;
    newTeams[turnIndex] = current;

    let finalMsg = effect.msg;

    if (effect.allOthersPts) {
      newTeams = newTeams.map((t, i) => i !== turnIndex ? { ...t, score: Math.max(0, t.score + effect.allOthersPts) } : t);
    }
    if (effect.setAllPts !== undefined) {
      newTeams = newTeams.map((t, i) => i !== turnIndex ? { ...t, score: t.score + effect.setAllPts } : t);
    }
    if (effect.randomEnemyPts && newTeams.length > 1) {
      let enemies = newTeams.map((t, i) => i).filter((i) => i !== turnIndex);
      let target = enemies[Math.floor(Math.random() * enemies.length)];
      newTeams[target].score = Math.max(0, newTeams[target].score + effect.randomEnemyPts);
      finalMsg += ` Atingiu ${newTeams[target].name}!`;
    }
    if (effect.swapLeader && newTeams.length > 1) {
      let leaderIdx = 0;
      for (let i = 1; i < newTeams.length; i++) {
        if (newTeams[i].score > newTeams[leaderIdx].score) leaderIdx = i;
      }
      if (leaderIdx !== turnIndex) {
        let temp = newTeams[leaderIdx].score;
        newTeams[leaderIdx].score = newTeams[turnIndex].score;
        newTeams[turnIndex].score = temp;
        finalMsg += ` Você roubou o lugar de ${newTeams[leaderIdx].name}!`;
      } else {
        finalMsg += ` Mas você já está em primeiro lugar!`;
      }
    }

    setTeams(newTeams);
    setCardMsg(finalMsg);
  };

  const nextTurn = () => {
    if (currentCardAudio) {
      currentCardAudio.pause();
      currentCardAudio.currentTime = 0;
      setCurrentCardAudio(null);
    }

    const next = turnsDone + 1;
    setTurnsDone(next);
    if (next >= totalTurns) {
      bgm.pause();
      playSound('victory.mp3');
      setPhase('finished');
      setQuestion(null);
    } else {
      if (bgm.paused && !isMuted) bgm.play().catch(() => {});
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
      mode: 'normal',
      rounds
    }));
    await saveToRanking(API_URL, entries);
    setSavingRanking(false);
    setRankingSaved(true);
  };

  // ADMIN FUNCTIONS
  const handleAdminLogin = async (e) => {
    e.preventDefault(); setIsLoadingDB(true);
    try {
      const res = await fetch(API_URL, { method: 'POST', headers: { 'Authorization': `Bearer ${adminPassInput}` }, body: JSON.stringify(questionBank) });
      if (res.ok) { setIsAdminAuth(true); setSetupError(''); } else { setSetupError('Senha administrativa incorreta.'); }
    } catch (e) { setSetupError('Erro de conexão com o servidor.'); }
    setIsLoadingDB(false);
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault(); setIsSaving(true);
    let safeSentence = newQ.sentence.replace(/_{1,}/g, '___');
    if (!safeSentence.includes('___')) safeSentence += ' ___';
    const parsedOptions = Array.isArray(newQ.options)
      ? newQ.options
      : String(newQ.options || '').split(',').map((s) => s.trim()).filter(Boolean);

    const formattedQuestion = {
      ...newQ,
      sentence: safeSentence,
      correctAnswer: newQ.correctAnswer.trim(),
      options: parsedOptions
    };

    let updatedBank;
    if (editingIndex !== null) {
      updatedBank = [...questionBank];
      updatedBank[editingIndex] = formattedQuestion;
    } else {
      updatedBank = [...questionBank, formattedQuestion];
    }

    try {
      const res = await fetch(API_URL, { method: 'POST', headers: { 'Authorization': `Bearer ${adminPassInput}` }, body: JSON.stringify(updatedBank) });
      if (res.ok) {
        setQuestionBank(updatedBank);
        setNewQ(INITIAL_QUESTION_STATE);
        if (editingIndex !== null) { alert('Questão atualizada!'); setEditingIndex(null); }
        else { alert('Nova questão adicionada!'); }
      } else { alert('Erro ao salvar.'); }
    } catch (err) { alert('Erro de conexão.'); }
    setIsSaving(false);
  };

  const editQuestion = (index) => {
    const q = questionBank[index];
    setNewQ({
      ...INITIAL_QUESTION_STATE,
      ...q,
      options: Array.isArray(q.options) ? q.options.join(', ') : (q.options || '')
    });
    setEditingIndex(index);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteQuestion = async (index) => {
    if (!window.confirm('Certeza?')) return;
    setIsSaving(true);
    const updatedBank = questionBank.filter((_, i) => i !== index);
    try {
      const res = await fetch(API_URL, { method: 'POST', headers: { 'Authorization': `Bearer ${adminPassInput}` }, body: JSON.stringify(updatedBank) });
      if (res.ok) {
        setQuestionBank(updatedBank);
        if (editingIndex === index) { setEditingIndex(null); setNewQ(INITIAL_QUESTION_STATE); }
      } else { alert('Erro.'); }
    } catch (e) { alert('Erro de conexão.'); }
    setIsSaving(false);
  };

  const exportBackup = () => {
    const dataStr = JSON.stringify(questionBank, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const totalTurns = rounds * teams.length;
  const turnIndex = teams.length ? turnsDone % teams.length : 0;
  const currentTeam = teams[turnIndex];
  const ranking = [...teams].sort((a, b) => b.score - a.score);
  const topScore = ranking[0]?.score ?? 0;
  const winners = ranking.filter((t) => t.score === topScore);

  const handleDownloadNormalPdf = () => {
    const blob = buildNormalRoundPdfBlob({
      entries: playedQuestions,
      ranking,
      rounds,
      tenses: selectedTenses,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `bataille-round-${stamp}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const GlobalControls = () => (
    <div className="fixed top-4 right-4 flex gap-3 z-50">
      {phase === 'setup' && (
        <button onClick={() => setPhase('admin')} className="p-3 bg-white/80 backdrop-blur-sm rounded-full shadow-lg border border-gray-200 hover:bg-white transition" title="Área do Moderador">
          <Lock className="w-5 h-5 text-indigo-600" />
        </button>
      )}

      {phase === 'playing' && (
        <button
          onClick={() => {
            if (window.confirm('Tem certeza que deseja sair desta partida? Todo o progresso atual será perdido.')) {
              resetGame();
            }
          }}
          className="p-3 bg-white/80 backdrop-blur-sm rounded-full shadow-lg border border-red-200 hover:bg-red-50 transition"
          title="Sair da Partida"
        >
          <X className="w-5 h-5 text-red-600" />
        </button>
      )}

      <button onClick={() => setIsMuted(!isMuted)} className="p-3 bg-white/80 backdrop-blur-sm rounded-full shadow-lg border border-gray-200 hover:bg-white transition">
        {isMuted ? <VolumeX className="w-5 h-5 text-red-500" /> : <Volume2 className="w-5 h-5 text-indigo-600" />}
      </button>
    </div>
  );

  // === TELA DO MODERADOR ===
  if (phase === 'admin') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 font-sans p-4 relative">
        <GlobalControls />
        <style dangerouslySetInnerHTML={{ __html: globalStyles }} />

        <button onClick={() => setPhase('setup')} className="absolute top-4 left-4 p-3 bg-white rounded-full shadow-md flex items-center gap-2 text-gray-600 hover:text-indigo-600 font-bold transition">
          <ArrowLeft className="w-5 h-5" /> Voltar ao jogo
        </button>

        <div className="glass-card bg-white p-8 md:p-10 rounded-[2rem] shadow-xl max-w-3xl w-full my-12">
          {!isAdminAuth ? (
            <form onSubmit={handleAdminLogin} className="flex flex-col items-center max-w-md mx-auto py-10">
              <div className="bg-indigo-100 p-6 rounded-full mb-6">
                <Unlock className="w-12 h-12 text-indigo-600" />
              </div>
              <h2 className="text-3xl font-extrabold text-gray-800 mb-2">Painel da Professora</h2>
              <p className="text-gray-500 mb-8 text-center">Autentique-se para gerenciar o banco de questões da turma.</p>

              <input
                type="password"
                value={adminPassInput}
                onChange={(e) => setAdminPassInput(e.target.value)}
                placeholder="Insira a chave administrativa"
                className="px-6 py-4 rounded-2xl border-2 border-gray-200 focus:border-indigo-500 outline-none text-lg w-full mb-4 text-center font-bold"
              />
              {setupError && <p className="text-red-500 font-bold mb-4 animate-shake">{setupError}</p>}

              <button disabled={isLoadingDB} type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl shadow-md text-lg transition disabled:opacity-50">
                {isLoadingDB ? 'Validando...' : 'Acessar Painel'}
              </button>
            </form>
          ) : (
            <div className="animate-bounce-in">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 pb-4 border-b border-gray-100 gap-4">
                <div className="flex items-center gap-3">
                  <BookOpen className="w-8 h-8 text-indigo-600" />
                  <h2 className="text-2xl font-extrabold text-gray-800">
                    {editingIndex !== null ? 'Editar Questão' : 'Nova Questão'}
                  </h2>
                </div>
                <div className="flex gap-3">
                  <button onClick={exportBackup} type="button" className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-4 py-1.5 rounded-full text-sm font-bold shadow-sm flex items-center gap-2 transition">
                    <Download className="w-4 h-4" /> Backup (JSON)
                  </button>
                  <span className="bg-indigo-50 border border-indigo-100 text-indigo-700 px-4 py-1.5 rounded-full text-sm font-bold shadow-sm">
                    {questionBank.length} cadastradas
                  </span>
                </div>
              </div>

              <AdminDifficultiesSummary apiUrl={API_URL} />

              <form onSubmit={handleSaveQuestion} className="space-y-6">
                <div className="bg-gray-50 p-6 rounded-2xl border border-gray-200">
                  <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">Estrutura Principal</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="col-span-1 md:col-span-2">
                      <label className="text-sm font-bold text-gray-700 mb-1 block">Frase em francês (Use ___ para a lacuna)</label>
                      <input required type="text" value={newQ.sentence} onChange={(e) => setNewQ({ ...newQ, sentence: e.target.value })} className="w-full p-3 border-2 border-gray-200 rounded-xl focus:border-indigo-500 outline-none text-gray-800" placeholder="Ex: Je ___ une pomme." />
                    </div>

                    <div>
                      <label className="text-sm font-bold text-gray-700 mb-1 block">Verbo (Infinitivo)</label>
                      <input type="text" value={newQ.infinitive} onChange={(e) => setNewQ({ ...newQ, infinitive: e.target.value })} className="w-full p-3 border-2 border-gray-200 rounded-xl focus:border-indigo-500 outline-none text-gray-800" placeholder="Ex: manger" />
                    </div>

                    <div>
                      <label className="text-sm font-bold text-gray-700 mb-1 block">Resposta Correta</label>
                      <input required type="text" value={newQ.correctAnswer} onChange={(e) => setNewQ({ ...newQ, correctAnswer: e.target.value })} className="w-full p-3 border-2 border-gray-200 rounded-xl focus:border-indigo-500 outline-none text-gray-800 font-bold text-indigo-700" placeholder="Ex: mange" />
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 p-6 rounded-2xl border border-gray-200">
                  <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">Classificação e Filtros</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="text-sm font-bold text-gray-700 mb-1 block">Nível CEFR</label>
                      <select value={newQ.cefr || 'A1'} onChange={(e) => setNewQ({ ...newQ, cefr: e.target.value })} className="w-full p-3 border-2 border-gray-200 rounded-xl focus:border-indigo-500 outline-none bg-white text-gray-800 font-medium">
                        <option value="A0">A0</option>
                        <option value="A1">A1</option>
                        <option value="A2">A2</option>
                        <option value="B1">B1</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-sm font-bold text-gray-700 mb-1 block">Grupo Verbal</label>
                      <select value={newQ.verbGroup || '1º grupo'} onChange={(e) => setNewQ({ ...newQ, verbGroup: e.target.value })} className="w-full p-3 border-2 border-gray-200 rounded-xl focus:border-indigo-500 outline-none bg-white text-gray-800 font-medium">
                        <option value="1º grupo">1º grupo (-ER)</option>
                        <option value="2º grupo">2º grupo (-IR)</option>
                        <option value="3º grupo">3º grupo / Irreg.</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-sm font-bold text-gray-700 mb-1 block">Categoria</label>
                      <input required type="text" value={newQ.tense} onChange={(e) => setNewQ({ ...newQ, tense: e.target.value })} className="w-full p-3 border-2 border-gray-200 rounded-xl focus:border-indigo-500 outline-none text-gray-800" placeholder="Ex: présent" />
                    </div>

                    <div className="col-span-1 md:col-span-3 flex flex-wrap gap-4 pt-1">
                      <label className="inline-flex items-center gap-2 text-sm font-bold text-gray-700 cursor-pointer">
                        <input type="checkbox" checked={Boolean(newQ.isPronominal)} onChange={(e) => setNewQ({ ...newQ, isPronominal: e.target.checked })} className="w-4 h-4 accent-indigo-600" />
                        Pronominal
                      </label>
                      <label className="inline-flex items-center gap-2 text-sm font-bold text-gray-700 cursor-pointer">
                        <input type="checkbox" checked={Boolean(newQ.isMaisonEtre)} onChange={(e) => setNewQ({ ...newQ, isMaisonEtre: e.target.checked })} className="w-4 h-4 accent-indigo-600" />
                        Casinha (Être)
                      </label>
                      <label className="inline-flex items-center gap-2 text-sm font-bold text-gray-700 cursor-pointer">
                        <input type="checkbox" checked={Boolean(newQ.isNegative)} onChange={(e) => setNewQ({ ...newQ, isNegative: e.target.checked })} className="w-4 h-4 accent-indigo-600" />
                        Negativa
                      </label>
                    </div>

                    <div className="col-span-1 md:col-span-3">
                      <label className="text-sm font-bold text-gray-700 mb-1 block">Opções para Múltipla Escolha (4 opções separadas por vírgula)</label>
                      <input type="text" value={newQ.options} onChange={(e) => setNewQ({ ...newQ, options: e.target.value })} className="w-full p-3 border-2 border-gray-200 rounded-xl focus:border-indigo-500 outline-none text-gray-800" placeholder="Ex: mange, manges, mangeons, mangent" />
                    </div>

                    <div className="col-span-1 md:col-span-3">
                      <label className="text-sm font-bold text-gray-700 mb-1 block">Tradução da frase completa para Português</label>
                      <input required type="text" value={newQ.translation} onChange={(e) => setNewQ({ ...newQ, translation: e.target.value })} className="w-full p-3 border-2 border-gray-200 rounded-xl focus:border-indigo-500 outline-none text-gray-800" placeholder="Ex: Eu como uma maçã." />
                    </div>

                    <div className="col-span-1 md:col-span-3">
                      <label className="text-sm font-bold text-gray-700 mb-1 block">Explicação Gramatical</label>
                      <textarea required rows="2" value={newQ.explanation} onChange={(e) => setNewQ({ ...newQ, explanation: e.target.value })} className="w-full p-3 border-2 border-gray-200 rounded-xl focus:border-indigo-500 outline-none text-gray-800 resize-none" placeholder="Por que essa conjugação está correta?" />
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex justify-end gap-4">
                  {editingIndex !== null && (
                    <button
                      type="button"
                      onClick={() => { setEditingIndex(null); setNewQ(INITIAL_QUESTION_STATE); }}
                      className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-4 px-8 rounded-2xl transition"
                    >
                      Cancelar
                    </button>
                  )}
                  <button disabled={isSaving} type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 px-10 rounded-2xl shadow-lg transition flex items-center gap-3 disabled:opacity-50">
                    {isSaving ? 'Salvando na Cloudflare...' : <><Save className="w-5 h-5" /> {editingIndex !== null ? 'Atualizar Questão' : 'Salvar Questão e Publicar'}</>}
                  </button>
                </div>
              </form>

              <div className="mt-12 pt-8 border-t border-gray-200">
                <h3 className="text-xl font-extrabold text-gray-800 mb-4 flex items-center gap-2">
                  <BookOpen className="w-6 h-6 text-indigo-600" /> Banco de Questões Atual
                </h3>

                <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
                  {questionBank.length === 0 ? (
                    <p className="text-center text-gray-500 py-4 italic">Nenhuma questão cadastrada ainda.</p>
                  ) : (
                    questionBank.map((q, idx) => (
                      <div key={q.id || idx} className={`bg-white p-5 rounded-2xl border-2 shadow-sm flex flex-col gap-2 transition-all ${editingIndex === idx ? 'border-indigo-400 bg-indigo-50' : 'border-gray-200'}`}>
                        <div className="flex justify-between items-start gap-4">
                          <p className="font-bold text-gray-800 text-lg flex-1">
                            {q.sentence.split(/_{1,}/).map((part, i, arr) => (
                              <React.Fragment key={i}>
                                {part}
                                {i < arr.length - 1 && <span className="text-indigo-600 underline decoration-indigo-300 px-1">{q.correctAnswer}</span>}
                              </React.Fragment>
                            ))}
                          </p>
                          <div className="flex items-center gap-2">
                            {q.cefr && (
                              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700">
                                {q.cefr}
                              </span>
                            )}
                            <button type="button" onClick={() => editQuestion(idx)} className="p-2 text-indigo-600 bg-indigo-100 hover:bg-indigo-200 rounded-lg transition" title="Editar">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button type="button" onClick={() => deleteQuestion(idx)} disabled={isSaving} className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition disabled:opacity-50" title="Excluir">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <p className="text-sm text-gray-500 italic">"{q.translation}"</p>
                        <div className="flex flex-wrap gap-3 mt-1 text-xs font-semibold text-gray-400">
                          {q.infinitive && <span>Verbo: {q.infinitive}</span>}
                          <span>Categoria: {q.tense}</span>
                          {q.verbGroup && <span>• {q.verbGroup}</span>}
                          {q.isPronominal && <span className="text-purple-500">• Pronominal</span>}
                          {q.isMaisonEtre && <span className="text-teal-600">• Casinha</span>}
                          {q.isNegative && <span className="text-rose-500">• Negativa</span>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // === MODO DICIONÁRIO ===
  if (phase === 'dictionary') {
    return (
      <DictionaryMode
        onBack={() => setPhase('setup')}
        initialTeamInputs={teamInputs}
        isMuted={isMuted}
        setIsMuted={setIsMuted}
        playSound={playSound}
        bgm={bgm}
        apiUrl={API_URL}
      />
    );
  }

  // === TELA SETUP ===
  if (phase === 'setup') {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-indigo-300 via-purple-300 to-pink-300 font-sans p-4"
        onClick={() => {
          setOpenAvatarPicker(null);
          setCategoryMenuOpen(false);
        }}
      >
        <GlobalControls />
        <style dangerouslySetInnerHTML={{ __html: globalStyles }} />

        {showRankingModal && <RankingModal apiUrl={API_URL} onClose={() => setShowRankingModal(false)} />}
        {showDifficultiesModal && <DifficultiesModal apiUrl={API_URL} onClose={() => setShowDifficultiesModal(false)} />}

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
                <button onClick={() => setOpenAvatarPicker(null)} className="text-gray-400 hover:text-red-500 bg-gray-100 rounded-full p-1 transition">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex flex-wrap justify-center gap-4">
                {AVATARS.map((emoji) => (
                  <button
                    key={emoji} type="button" onClick={() => updateTeamAvatar(openAvatarPicker, emoji)}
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
          className="glass-card p-7 md:p-10 rounded-[3rem] shadow-2xl max-w-lg w-full animate-bounce-in relative overflow-hidden my-8"
          onClick={(e) => {
            e.stopPropagation();
            setCategoryMenuOpen(false);
          }}
        >
          <div className="absolute top-0 left-0 w-full h-4 bg-gradient-to-r from-pink-400 to-yellow-400" />
          <h1 className="text-4xl md:text-5xl font-extrabold text-center text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-500 mb-1">
            Bataille de Verbes
          </h1>
          <p className="text-center text-gray-600 font-medium mb-5">
            {isLoadingDB ? 'Sincronizando questões do servidor...' : 'Aprenda francês brincando! 🥐✨'}
          </p>

          <div className="grid grid-cols-2 gap-3 mb-6">
            <button
              type="button"
              onClick={() => setShowRankingModal(true)}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-yellow-100 hover:bg-yellow-200 text-yellow-800 border-2 border-yellow-300 font-extrabold text-sm shadow-sm transition hover:scale-[1.02]"
            >
              <Trophy className="w-4 h-4 text-yellow-600" /> Ranking
            </button>
            <button
              type="button"
              onClick={() => setShowDifficultiesModal(true)}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-pink-100 hover:bg-pink-200 text-pink-800 border-2 border-pink-300 font-extrabold text-sm shadow-sm transition hover:scale-[1.02]"
            >
              <Flame className="w-4 h-4 text-pink-600" /> Dificuldades
            </button>
          </div>

          <div className="space-y-5">
            <div className="bg-yellow-50/80 p-4 rounded-3xl border-2 border-yellow-200 shadow-sm">
              <p className="text-sm font-bold text-yellow-700 mb-3 ml-2">Jogadores ({teamInputs.length}/{MAX_TEAMS})</p>
              <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
                {teamInputs.map((team, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <button
                      type="button" onClick={() => setOpenAvatarPicker(i)}
                      className="w-12 h-12 flex-shrink-0 flex items-center justify-center text-2xl bg-white border-2 border-yellow-200 rounded-2xl hover:bg-yellow-100 hover:scale-105 transition shadow-sm"
                      title="Escolher Avatar"
                    >
                      {team.avatar}
                    </button>
                    <input
                      type="text" value={team.name} onChange={(e) => updateTeamInput(i, e.target.value)}
                      placeholder={`Jogador ${i + 1}`} maxLength={20}
                      className="flex-1 px-4 py-3 rounded-2xl border-2 border-yellow-200 focus:border-yellow-400 outline-none font-bold text-yellow-800 placeholder-yellow-300 bg-white"
                    />
                    {teamInputs.length > MIN_TEAMS && (
                      <button type="button" onClick={() => removeTeamInput(i)} className="p-2 rounded-full bg-white text-red-400 hover:text-red-600 shadow-sm transition">
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {teamInputs.length < MAX_TEAMS && (
                <button type="button" onClick={addTeamInput} className="mt-3 inline-flex items-center justify-center w-full gap-2 text-sm font-bold text-yellow-700 bg-white hover:bg-yellow-100 rounded-2xl py-2.5 shadow-sm transition">
                  <Plus className="w-4 h-4" /> Adicionar jogador
                </button>
              )}
            </div>

            <div className="bg-blue-50/80 p-4 rounded-3xl border-2 border-blue-200 shadow-sm space-y-4">
              <div>
                <p className="text-sm font-bold text-blue-700 mb-2 ml-2">
                  Rodadas: <span className="bg-blue-600 text-white px-2 py-0.5 rounded-full">{rounds}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 5, 8, 10].map((n) => (
                    <button key={n} type="button" onClick={() => setRounds(n)} className={`px-4 py-2 rounded-2xl font-bold text-sm transition ${rounds === n ? 'bg-blue-500 text-white shadow-md scale-105' : 'bg-white text-blue-600 hover:bg-blue-100 shadow-sm'}`}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-bold text-blue-700 mb-2 ml-2">Formato da Resposta</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAnswerFormat('multiple')}
                    className={`py-2.5 px-3 rounded-2xl font-bold text-sm transition ${answerFormat === 'multiple' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-blue-700 hover:bg-blue-100 shadow-sm'}`}
                  >
                    Múltipla Escolha (10 pts)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnswerFormat('typing')}
                    className={`py-2.5 px-3 rounded-2xl font-bold text-sm transition ${answerFormat === 'typing' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-blue-700 hover:bg-blue-100 shadow-sm'}`}
                  >
                    Digitar (20 pts)
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-green-50/80 p-4 rounded-3xl border-2 border-green-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between px-1">
                <p className="text-sm font-bold text-green-800 flex items-center gap-1.5">
                  <Filter className="w-4 h-4" /> Filtros das Questões
                </p>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-extrabold px-2.5 py-1 rounded-full ${filteredPool.length > 0 ? 'bg-green-600 text-white' : 'bg-red-500 text-white'}`}>
                    {filteredPool.length} {filteredPool.length === 1 ? 'questão' : 'questões'}
                  </span>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="text-xs font-bold text-green-700 hover:text-green-900 bg-white px-2 py-1 rounded-full border border-green-200 flex items-center gap-1"
                      title="Limpar filtros"
                    >
                      <RotateCcw className="w-3 h-3" /> Limpar
                    </button>
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-green-700 mb-1.5 ml-1">Nível do Aluno</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {CEFR_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSelectedCefr(c)}
                      className={`py-2 rounded-xl font-bold text-xs transition ${
                        selectedCefr === c
                          ? 'bg-green-600 text-white shadow-sm scale-105'
                          : 'bg-white text-green-700 hover:bg-green-100'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between mb-1.5 ml-1">
                  <p className="text-xs font-bold text-green-700">Categoria</p>
                  {selectedTenses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedTenses([])}
                      className="text-[11px] font-bold text-pink-600 hover:underline cursor-pointer"
                    >
                      Limpar ({selectedTenses.length})
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setCategoryMenuOpen((prev) => !prev)}
                  className="w-full p-2.5 rounded-2xl border-2 border-green-200 bg-white text-green-800 font-bold text-sm focus:border-green-400 outline-none cursor-pointer flex items-center justify-between text-left"
                >
                  <span className="truncate">
                    {selectedTenses.length === 0
                      ? 'Misturar todas as categorias'
                      : selectedTenses.length === 1
                      ? selectedTenses[0]
                      : `${selectedTenses.length} categorias selecionadas`}
                  </span>
                  <span className="text-xs ml-2 text-green-600">
                    {categoryMenuOpen ? '▲' : '▼'}
                  </span>
                </button>

                {categoryMenuOpen && (
                  <div className="mt-1.5 max-h-56 overflow-y-auto rounded-2xl border-2 border-green-200 bg-white p-1.5 shadow-lg space-y-0.5 z-20 relative">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTenses([]);
                        setCategoryMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                        selectedTenses.length === 0
                          ? 'bg-pink-500 text-white'
                          : 'text-green-800 hover:bg-green-50'
                      }`}
                    >
                      {selectedTenses.length === 0 ? '✓ ' : ''}Misturar todas as categorias
                    </button>

                    {availableTenses.map((t) => {
                      const ativa = selectedTenses.includes(t);
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleTense(t)}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                            ativa
                              ? 'bg-pink-500 text-white'
                              : 'text-green-800 hover:bg-green-50'
                          }`}
                        >
                          <span className="truncate">{t}</span>
                          <span className="text-xs ml-2">{ativa ? '✓' : ''}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedTenses.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {selectedTenses.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-green-100 text-green-800 font-bold text-xs"
                      >
                        {t}
                        <button
                          type="button"
                          onClick={() => toggleTense(t)}
                          className="text-green-700 hover:text-pink-600 font-extrabold cursor-pointer"
                          aria-label={`Remover ${t}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-bold text-green-700 mb-1.5 ml-1">Grupo de Verbos</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {VERB_GROUPS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSelectedVerbGroup(g)}
                      className={`py-2 px-1 rounded-xl font-bold text-xs transition ${
                        selectedVerbGroup === g
                          ? 'bg-green-600 text-white shadow-sm'
                          : 'bg-white text-green-700 hover:bg-green-100'
                      }`}
                    >
                      {g === 'Todos' ? 'Todos' : g.replace(' grupo', '')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-green-700 mb-1.5 ml-1">Filtros Especiais</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setOnlyPronominal((v) => !v)}
                    className={`px-3 py-1.5 rounded-full font-bold text-xs border-2 transition ${
                      onlyPronominal
                        ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                        : 'bg-white text-gray-600 border-green-200 hover:border-purple-300'
                    }`}
                  >
                    {onlyPronominal ? '✓ ' : ''}Pronominais
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlyMaisonEtre((v) => !v)}
                    className={`px-3 py-1.5 rounded-full font-bold text-xs border-2 transition ${
                      onlyMaisonEtre
                        ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                        : 'bg-white text-gray-600 border-green-200 hover:border-teal-300'
                    }`}
                  >
                    {onlyMaisonEtre ? '✓ ' : ''}Casinha (Être)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlyNegative((v) => !v)}
                    className={`px-3 py-1.5 rounded-full font-bold text-xs border-2 transition ${
                      onlyNegative
                        ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                        : 'bg-white text-gray-600 border-green-200 hover:border-rose-300'
                    }`}
                  >
                    {onlyNegative ? '✓ ' : ''}Negativas
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-orange-50/80 p-4 rounded-3xl border-2 border-orange-200 shadow-sm">
              <p className="text-sm font-bold text-orange-700 mb-3 ml-2 flex items-center gap-2"><Clock className="w-4 h-4" /> Contra o Relógio</p>
              <div className="grid grid-cols-4 gap-2">
                {[{ val: 0, label: 'Livre' }, { val: 15, label: '15s' }, { val: 20, label: '20s' }, { val: 30, label: '30s' }].map((opt) => (
                  <button key={opt.val} type="button" onClick={() => setTimeLimit(opt.val)} className={`px-2 py-2.5 rounded-2xl font-bold text-sm transition flex flex-col items-center ${timeLimit === opt.val ? 'bg-orange-500 text-white shadow-md scale-105' : 'bg-white text-orange-600 hover:bg-orange-100 shadow-sm'}`}>
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {setupError && <p className="text-red-600 font-bold text-sm text-center animate-shake">{setupError}</p>}

            <button
              disabled={isLoadingDB || filteredPool.length === 0}
              onClick={startGame}
              className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-400 hover:to-purple-400 text-white font-bold py-4 rounded-3xl shadow-lg transform transition hover:scale-105 active:scale-95 flex items-center justify-center gap-2 text-xl disabled:opacity-50"
            >
              Começar a partida <Sparkles className="w-6 h-6" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPhase('dictionary')}
            className="mt-3 w-full bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-white font-bold py-3.5 rounded-3xl shadow-md transform transition hover:scale-105 active:scale-95 flex items-center justify-center gap-2 text-lg"
          >
            <BookOpen className="w-5 h-5" /> Modo Dicionário
          </button>

          <CreditsFooter />
        </div>
      </div>
    );
  }

  // === TELA FINAL ===
  if (phase === 'finished') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-yellow-100 via-pink-100 to-purple-200 font-sans p-4 relative">
        <GlobalControls />
        <style dangerouslySetInnerHTML={{ __html: globalStyles }} />
        <div className="glass-card p-8 md:p-10 rounded-[3rem] shadow-2xl max-w-md w-full text-center animate-bounce-in">
          <div className="relative inline-block mb-4">
            <Trophy className="w-24 h-24 text-yellow-500" />
            <div className="absolute -bottom-2 -right-2 text-5xl drop-shadow-md">
              {winners.length === 1 ? winners[0].avatar : '👑'}
            </div>
          </div>

          <h2 className="text-3xl font-extrabold text-purple-800 mb-1">
            {teams.length === 1 ? 'Fim de Jogo!' : (winners.length > 1 ? 'Empate!' : `Vitória: ${winners[0].name}!`)}
          </h2>
          <p className="text-gray-600 mb-6">
            {teams.length === 1
              ? `Você fez ${topScore} pontos em ${rounds} rodada(s)!`
              : (winners.length > 1
                ? `${winners.map((w) => w.name).join(' e ')} empataram com ${topScore} pts.`
                : `Com ${topScore} pontos em ${rounds} rodada(s).`)}
          </p>
          <div className="space-y-3 mb-6">
            {ranking.map((team) => (
              <div key={team.name} className={`flex items-center justify-between p-4 rounded-2xl border-2 ${team.score === topScore ? 'bg-yellow-50 border-yellow-300' : 'bg-white/80 border-transparent'}`}>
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
              onClick={handleDownloadNormalPdf}
              disabled={playedQuestions.length === 0}
              className="w-full font-bold py-3.5 rounded-3xl shadow-md transition flex items-center justify-center gap-2 text-base bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
            >
              <Download className="w-5 h-5" />
              Baixar PDF do Round ({playedQuestions.length})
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
            <button onClick={resetGame} className="w-full bg-gray-800 hover:bg-gray-900 text-white font-bold py-4 rounded-3xl shadow-lg transform transition hover:scale-105 text-lg">
              Nova partida
            </button>
          </div>
        </div>
      </div>
    );
  }

  // === TELA PLAYING ===
  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-100 via-blue-100 to-purple-100 font-sans flex flex-col md:flex-row relative">
      <GlobalControls />
      <style dangerouslySetInnerHTML={{ __html: globalStyles }} />
      <div className="w-full md:w-72 bg-white/60 backdrop-blur-md border-r border-white/40 p-6 flex flex-col shadow-xl z-10">
        <div className="bg-gradient-to-r from-purple-500 to-indigo-500 p-4 rounded-3xl shadow-md text-white mb-6">
          <p className="text-sm font-semibold opacity-80 uppercase tracking-wider">Rodada</p>
          <p className="text-3xl font-extrabold">{Math.min(Math.floor(turnsDone / teams.length) + 1, rounds)} <span className="text-lg opacity-80">de {rounds}</span></p>
          {teams.length > 1 && (
            <p className="mt-2 text-sm opacity-90 flex items-center gap-1">
              Vez de: <span className="font-bold text-lg">{currentTeam?.avatar} {currentTeam?.name}</span>
            </p>
          )}
        </div>
        <div className="space-y-3 flex-1 overflow-y-auto max-h-[50vh] pr-1">
          {teams.map((team, i) => (
            <div key={team.name} className={`flex items-center justify-between p-3 rounded-2xl border-2 transition-all ${i === turnIndex ? 'bg-indigo-50 border-indigo-300 shadow-sm scale-[1.02]' : 'bg-white/80 border-transparent'}`}>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-xl drop-shadow-sm">{team.avatar}</span>
                  <span className="font-bold text-gray-700 truncate max-w-[110px]">{team.name}</span>
                  {team.score === topScoreInGame(teams) && team.score > 0 && <Star className="w-4 h-4 text-yellow-500 fill-current ml-1" />}
                </div>
                {team.buff !== 1.0 && (
                  <span className={`text-[10px] font-bold mt-1 inline-block px-2 py-0.5 rounded-full w-max ${team.buff > 1 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    Modificador: {(team.buff * 100).toFixed(0)}%
                  </span>
                )}
              </div>
              <span className="font-extrabold text-indigo-600 text-lg">{team.score}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-500 mt-4 text-center">Progresso: {turnsDone}/{totalTurns} perguntas</p>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="glass-card w-full max-w-2xl rounded-[3rem] p-8 md:p-12 shadow-2xl relative overflow-hidden">
          {!feedback && timeLimit > 0 && question && (
            <div className="absolute top-0 left-0 w-full h-3 bg-gray-100 rounded-t-[3rem] overflow-hidden">
              <div className={`h-full transition-all duration-1000 ease-linear ${timeLeft <= 5 ? 'bg-red-500' : 'bg-orange-400'}`} style={{ width: `${(timeLeft / timeLimit) * 100}%` }} />
            </div>
          )}

          {!question ? (
            <div className="flex flex-col items-center justify-center py-16 space-y-4">
              <RefreshCw className="w-12 h-12 text-pink-400 animate-spin" />
              <p className="font-bold text-xl text-gray-500">Preparando o desafio...</p>
            </div>
          ) : (
            <div className="animate-bounce-in mt-4">
              {teams.length > 1 && (
                <p className="text-center text-lg font-extrabold text-indigo-700 mb-4 flex justify-center items-center gap-2">
                  <span className="text-2xl">{currentTeam?.avatar}</span> Pergunta para {currentTeam?.name}
                </p>
              )}

              <div className="flex flex-wrap justify-center gap-2 mb-6">
                {question.infinitive && (
                  <span className="inline-flex items-center gap-2 bg-pink-100 text-pink-600 px-4 py-2 rounded-full font-bold text-sm">
                    Verbo: <span className="uppercase">{question.infinitive}</span>
                  </span>
                )}
                {question.tense && (
                  <span className="inline-flex items-center gap-2 bg-indigo-100 text-indigo-600 px-4 py-2 rounded-full font-bold text-sm">
                    {question.tense}
                  </span>
                )}
                {question.cefr && (
                  <span className="inline-flex items-center bg-emerald-100 text-emerald-700 px-3 py-2 rounded-full font-bold text-sm">
                    {question.cefr}
                  </span>
                )}
              </div>

              <div className="text-center mb-6">
                <h2 className="text-3xl md:text-4xl font-extrabold text-gray-800 leading-tight">
                  {question.sentence.split(/_{1,}/).map((part, idx, arr) => (
                    <React.Fragment key={idx}>
                      {part}
                      {idx < arr.length - 1 && (
                        <span className={`inline-block mx-2 px-3 py-0.5 rounded-lg border-b-4 border-dashed ${feedback?.result === 'correct' ? 'text-green-600 border-green-400 bg-green-50' : feedback?.result === 'close' ? 'text-yellow-600 border-yellow-400 bg-yellow-50' : feedback ? 'text-red-600 border-red-400 bg-red-50 font-bold' : 'text-indigo-600 border-indigo-300'}`}>
                          {feedback ? (feedback.result === 'correct' ? question.correctAnswer : (feedback.givenAnswer || answer || '(nada)')) : hintShown && hintIndex !== null ? question.correctAnswer.split('').map((char, charIdx) => charIdx === hintIndex ? char : '·').join('') : '\u00A0'}
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </h2>
                <p className="text-gray-500 font-medium mt-4 italic text-lg">"{question.translation}"</p>
              </div>

              {!feedback && !hintShown && (
                <div className="flex justify-center mb-4">
                  <button onClick={() => { bgm.pause(); tipAudio.currentTime = 0; tipAudio.play().catch(() => {}); setHintIndex(Math.floor(Math.random() * question.correctAnswer.length)); setHintShown(true); }} className="inline-flex items-center gap-2 text-sm font-bold text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 px-4 py-2 rounded-full transition">
                    <Lightbulb className="w-4 h-4" /> Dica de letra (pontos ÷ 2)
                  </button>
                </div>
              )}

              {!feedback ? (
                answerFormat === 'multiple' && question.options && question.options.length > 0 ? (
                  <div className="grid grid-cols-2 gap-4 mt-6">
                    {question.options.map((opt, i) => (
                      <button key={`${opt}-${i}`} onClick={() => submitAnswer(opt)} className="bg-white border-2 border-indigo-100 hover:border-indigo-400 hover:bg-indigo-50 text-indigo-800 font-bold text-xl py-4 rounded-2xl shadow-sm transform transition hover:-translate-y-1 active:scale-95">
                        {opt}
                      </button>
                    ))}
                  </div>
                ) : (
                  <form onSubmit={(e) => { e.preventDefault(); submitAnswer(answer); }} className="flex flex-col md:flex-row gap-4 justify-center mt-6">
                    <input type="text" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Digite a forma conjugada..." className="flex-1 px-6 py-4 rounded-2xl border-2 border-indigo-200 focus:border-indigo-500 outline-none text-xl font-bold text-center md:text-left text-indigo-900" autoFocus />
                    <button type="submit" disabled={!answer.trim()} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 px-8 rounded-2xl shadow-lg transform transition hover:scale-105 disabled:opacity-50 flex items-center justify-center gap-2">Enviar <ArrowRight className="w-5 h-5" /></button>
                  </form>
                )
              ) : (
                <div className={`mt-6 p-6 rounded-3xl flex flex-col items-center justify-center border-2 ${(feedback.result === 'correct' || feedback.result === 'close') ? 'bg-slate-50 border-slate-200 animate-bounce-in' : 'bg-red-50 border-red-200 animate-shake'}`}>
                  {(feedback.result === 'correct' || feedback.result === 'close') ? (
                    <>
                      <CheckCircle2 className={`w-14 h-14 mb-2 ${feedback.result === 'correct' ? 'text-green-500' : 'text-yellow-500'}`} />
                      <h3 className={`text-2xl font-extrabold ${feedback.result === 'correct' ? 'text-green-700' : 'text-yellow-700'}`}>
                        {feedback.result === 'correct' ? 'Magnifique!' : 'Quase! Faltou o acento (-50%).'}
                      </h3>

                      <p className="font-bold text-gray-500 mt-1 mb-4">
                        Você garantiu <span className="bg-gray-200 text-gray-800 px-2 py-1 rounded">+{feedback.baseEarned} pontos base</span>
                      </p>

                      <div className="w-full bg-white rounded-3xl shadow-sm border border-gray-100 p-6 flex flex-col items-center transition-all">
                        {cardGameState === 'picking' && (
                          <>
                            <p className="text-lg font-extrabold text-indigo-700 mb-2">🃏 Momento de Sorte!</p>
                            <p className="text-sm font-medium text-gray-500 mb-6 text-center">Fique com a carta revelada ou arrisque virar uma das cartas escondidas!</p>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full px-2">
                              {generatedCards.map((card, i) => (
                                <button
                                  key={i}
                                  onClick={() => handlePickCard(i)}
                                  className={`relative w-full aspect-[3/4] rounded-2xl shadow-md transition-all overflow-hidden flex items-center justify-center card-flip-hover ${card.faceUp ? card.color : 'bg-gradient-to-br from-indigo-500 to-purple-600 border-2 border-indigo-300'}`}
                                >
                                  {card.faceUp ? (
                                    <div className="flex flex-col items-center text-white p-2">
                                      <span className="text-4xl drop-shadow-md mb-2">{card.icon}</span>
                                      <span className="text-[11px] font-extrabold text-center uppercase tracking-wider leading-tight">{card.name}</span>
                                      <span className="text-[10px] text-white/80 text-center mt-1 leading-tight hidden md:block">{card.desc}</span>
                                    </div>
                                  ) : (
                                    <span className="text-5xl font-black text-white/40 drop-shadow-sm">?</span>
                                  )}
                                </button>
                              ))}
                            </div>
                          </>
                        )}

                        {cardGameState === 'revealed' && (
                          <div className="animate-bounce-in flex flex-col items-center w-full">
                            <p className="text-2xl font-black text-center text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-purple-600 mb-6">
                              {cardMsg}
                            </p>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full px-2 mb-6">
                              {generatedCards.map((card, i) => (
                                <div
                                  key={i}
                                  className={`relative w-full aspect-[3/4] rounded-2xl shadow-sm overflow-hidden flex items-center justify-center transition-all ${card.color} ${i === pickedCardIndex ? 'ring-4 ring-yellow-400 scale-105 z-10' : 'opacity-40 grayscale-[30%]'}`}
                                >
                                  <div className="flex flex-col items-center text-white p-2">
                                    <span className="text-4xl drop-shadow-md mb-2">{card.icon}</span>
                                    <span className="text-[11px] font-extrabold text-center uppercase tracking-wider leading-tight">{card.name}</span>
                                    <span className="text-[10px] text-white/80 text-center mt-1 leading-tight">{card.desc}</span>
                                  </div>
                                </div>
                              ))}
                            </div>

                            <button onClick={nextTurn} className="w-full md:w-auto font-bold py-4 px-10 rounded-2xl shadow-lg transform transition hover:scale-105 flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-900 text-white text-lg">
                              {turnsDone + 1 >= totalTurns ? 'Ver resultado final' : 'Próxima rodada'} <ArrowRight className="w-5 h-5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-14 h-14 text-red-500 mb-2" />
                      <h3 className="text-2xl font-extrabold text-red-700">
                        {feedback.result === 'timeout' ? 'Tempo esgotado!' : 'Dommage...'}
                      </h3>
                      <p className="text-red-600 mb-1">A resposta correta era: <span className="font-black bg-red-200 px-2 py-1 rounded">{question.correctAnswer}</span></p>
                      <div className="my-2 bg-white border border-red-200 rounded-2xl p-3 text-gray-800 text-center shadow-sm w-full max-w-md">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Frase correta completa:</p>
                        <p className="font-extrabold text-lg text-indigo-900">{question.sentence.replace(/_{1,}/, question.correctAnswer)}</p>
                      </div>
                      <button onClick={contestAnswer} className="mt-2 mb-2 bg-amber-400 hover:bg-amber-500 text-amber-950 font-bold py-2 px-5 rounded-xl shadow-sm transition flex items-center gap-2 text-sm">
                        🛡️ Contestar resposta (Aceitar e ir para o sorteio das cartas)
                      </button>

                      {question.explanation && (
                        <div className="mt-3 bg-white/70 border border-white rounded-2xl p-4 text-gray-700 text-sm max-w-md w-full">
                          <p className="font-bold text-indigo-700 mb-1">💡 Por que é esta forma?</p>
                          <p>{question.explanation}</p>
                        </div>
                      )}
                      <button onClick={nextTurn} className="mt-5 font-bold py-4 px-10 w-full md:w-auto rounded-2xl shadow-md transform transition hover:scale-105 flex justify-center items-center gap-2 bg-gray-800 hover:bg-gray-900 text-white">
                        {turnsDone + 1 >= totalTurns ? 'Ver resultado' : 'Próxima rodada'} <ArrowRight className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
