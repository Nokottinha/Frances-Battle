import React, { useState, useEffect, useRef } from 'react';
import {
  Trophy, Sparkles, CheckCircle2, XCircle, ArrowRight, RefreshCw,
  Plus, X, Star, Volume2, VolumeX, ArrowLeft, BookOpen, Clock, Check, ArrowLeftRight
} from 'lucide-react';
import { saveToRanking } from './CommunityModals';

const AVATARS = ['🦊', '🐱', '🐼', '🐸', '🐷', '🐙', '🦄', '🦖', '👻', '🤖', '👽', '🦉', '🦀', '🦁'];
const MAX_TEAMS = 10;
const MIN_TEAMS = 1;
const POINTS_PER_HIT = 10;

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

function topScoreInGame(teams) {
  return teams.reduce((max, t) => Math.max(max, t.score), 0);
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
  const [phase, setPhase] = useState('setup'); // 'setup' | 'playing' | 'finished'

  const [teamInputs, setTeamInputs] = useState(
    initialTeamInputs && initialTeamInputs.length > 0
      ? initialTeamInputs
      : [{ name: 'Jogador 1', avatar: AVATARS[0] }]
  );
  const [openAvatarPicker, setOpenAvatarPicker] = useState(null);
  const [rounds, setRounds] = useState(5);
  const [timeLimit, setTimeLimit] = useState(0);
  const [direction, setDirection] = useState('fr-pt'); // 'fr-pt' | 'pt-fr'

  const [selectedCategories, setSelectedCategories] = useState(
    DICTIONARY_CATEGORIES.map((c) => c.id)
  );
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [setupError, setSetupError] = useState('');

  const filesCacheRef = useRef({});
  const poolRef = useRef([]);
  const usedKeysRef = useRef(new Set());

  const [teams, setTeams] = useState([]);
  const [turnsDone, setTurnsDone] = useState(0);
  const [question, setQuestion] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [rankingSaved, setRankingSaved] = useState(false);
  const [savingRanking, setSavingRanking] = useState(false);

  useEffect(() => {
    if (phase === 'playing' && !feedback && timeLimit > 0 && question) {
      const timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            playSound('wrong_answer.mp3');
            setFeedback({ result: 'timeout', chosenOption: null });
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [phase, feedback, question, timeLimit, playSound]);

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

  const loadSelectedDictionaries = async (categoryIds) => {
    const loadedItems = [];
    const failedFiles = [];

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
                return { fr, pt: ptList, categoryId: catId };
              })
              .filter((item) => item.fr && item.pt.length > 0);

            filesCacheRef.current[catId] = cleaned;
          } catch (err) {
            failedFiles.push(catMeta.file);
            return;
          }
        }

        loadedItems.push(...filesCacheRef.current[catId]);
      })
    );

    return { loadedItems, failedFiles };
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

    if (direction === 'pt-fr') {
      const promptPt = chosen.pt[Math.floor(Math.random() * chosen.pt.length)];
      const correctFr = chosen.fr;
      const forbiddenNorms = new Set([normalizeText(correctFr)]);
      const wrongOptions = [];
      let attempts = 0;

      while (wrongOptions.length < 3 && attempts < 200) {
        attempts++;
        const candidate = pool[Math.floor(Math.random() * pool.length)];
        const norm = normalizeText(candidate.fr);
        if (!forbiddenNorms.has(norm)) {
          forbiddenNorms.add(norm);
          wrongOptions.push(candidate.fr);
        }
      }

      return {
        promptWord: promptPt,
        correctAnswer: correctFr,
        extraAnswers: chosen.pt.length > 1 ? chosen.pt : [],
        categoryLabel: catMeta?.label || chosen.categoryId,
        categoryBadge: catMeta?.badge || 'bg-indigo-100 text-indigo-700',
        options: shuffle([correctFr, ...wrongOptions])
      };
    }

    // Padrão: Francês -> Português
    const correctPt = chosen.pt[Math.floor(Math.random() * chosen.pt.length)];
    const forbiddenNorms = new Set(chosen.pt.map(normalizeText));
    const wrongOptions = [];
    let attempts = 0;

    while (wrongOptions.length < 3 && attempts < 200) {
      attempts++;
      const candidate = pool[Math.floor(Math.random() * pool.length)];
      if (candidate.fr === chosen.fr) continue;

      const candidatePt = candidate.pt[Math.floor(Math.random() * candidate.pt.length)];
      const norm = normalizeText(candidatePt);

      if (!forbiddenNorms.has(norm)) {
        forbiddenNorms.add(norm);
        wrongOptions.push(candidatePt);
      }
    }

    return {
      promptWord: chosen.fr,
      correctAnswer: correctPt,
      extraAnswers: chosen.pt.length > 1 ? chosen.pt : [],
      categoryLabel: catMeta?.label || chosen.categoryId,
      categoryBadge: catMeta?.badge || 'bg-indigo-100 text-indigo-700',
      options: shuffle([correctPt, ...wrongOptions])
    };
  };

  const loadQuestion = () => {
    setFeedback(null);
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
      setSetupError('Selecione pelo menos uma categoria do dicionário.');
      return;
    }

    setSetupError('');
    setIsLoadingFiles(true);

    const { loadedItems, failedFiles } = await loadSelectedDictionaries(selectedCategories);
    setIsLoadingFiles(false);

    if (loadedItems.length < 4) {
      playSound('wrong_answer.mp3');
      setSetupError(
        failedFiles.length > 0
          ? `Não encontrei os arquivos em public/dictionary/: ${failedFiles.join(', ')}`
          : 'É preciso ter pelo menos 4 palavras válidas nos arquivos selecionados.'
      );
      return;
    }

    poolRef.current = loadedItems;
    usedKeysRef.current = new Set();

    setTeams(validTeams.map((t) => ({ name: t.name.trim(), avatar: t.avatar, score: 0 })));
    setTurnsDone(0);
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

    if (isCorrect) {
      playSound('right_answer.mp3');
      setTeams((prev) =>
        prev.map((t, idx) => (idx === turnIndex ? { ...t, score: t.score + POINTS_PER_HIT } : t))
      );
      setFeedback({ result: 'correct', chosenOption: option });
    } else {
      playSound('wrong_answer.mp3');
      setFeedback({ result: 'incorrect', chosenOption: option });
    }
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

  const totalTurns = rounds * teams.length;
  const turnIndex = teams.length ? turnsDone % teams.length : 0;
  const currentTeam = teams[turnIndex];
  const ranking = [...teams].sort((a, b) => b.score - a.score);
  const topScore = ranking[0]?.score ?? 0;
  const winners = ranking.filter((t) => t.score === topScore);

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

  // === SETUP DO MODO DICIONÁRIO ===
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
          className="glass-card p-8 md:p-10 rounded-[3rem] shadow-2xl max-w-lg w-full animate-bounce-in relative overflow-hidden my-14"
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
            Acerte a tradução das palavras em francês! 📖✨
          </p>

          <div className="space-y-5">
            {/* Jogadores */}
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
                      title="Escolher Avatar"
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

            {/* Direção */}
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

            {/* Categorias (checkboxes) */}
            <div className="bg-teal-50/80 p-4 rounded-3xl border-2 border-teal-200 shadow-sm">
              <div className="flex items-center justify-between mb-3 px-1">
                <p className="text-sm font-bold text-teal-800">
                  Categorias ({selectedCategories.length}/{DICTIONARY_CATEGORIES.length})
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

            {/* Rodadas */}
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

            {/* Contra o Relógio */}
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

  // === TELA FINAL ===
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

  // === TELA PLAYING ===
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
              <p className="font-bold text-xl text-gray-500">Sorteando palavra...</p>
            </div>
          ) : (
            <div className="animate-bounce-in mt-2">
              {teams.length > 1 && (
                <p className="text-center text-lg font-extrabold text-teal-700 mb-4 flex justify-center items-center gap-2">
                  <span className="text-2xl">{currentTeam?.avatar}</span> Palavra para {currentTeam?.name}
                </p>
              )}

              <div className="flex justify-center mb-4">
                <span className={`px-4 py-1.5 rounded-full font-bold text-sm ${question.categoryBadge}`}>
                  {question.categoryLabel}
                </span>
              </div>

              <div className="text-center mb-8">
                <p className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">
                  {direction === 'pt-fr' ? 'Como se diz em francês?' : 'O que significa em português?'}
                </p>
                <h2 className="text-4xl md:text-5xl font-extrabold text-gray-800 break-words">
                  {question.promptWord}
                </h2>
              </div>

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
                        Très bien! +{POINTS_PER_HIT} pontos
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

                  {question.extraAnswers.length > 1 && (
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
