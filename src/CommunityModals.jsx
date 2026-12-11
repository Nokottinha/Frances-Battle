import React, { useState, useEffect } from 'react';
import { Trophy, X, Flame, Plus, CheckCircle2, Send, BarChart3 } from 'lucide-react';

export const DEFAULT_DIFFICULTIES = [
  { topic: 'Conectores lógicos', votes: 4 },
  { topic: 'Artigos partitivos', votes: 1 },
  { topic: 'Advérbios', votes: 1 },
  { topic: 'Números', votes: 1 },
  { topic: 'Artigos definidos e indefinidos', votes: 1 },
  { topic: 'Adjetivos possessivos', votes: 1 },
  { topic: 'Feminino e masculino de substantivos e adjetivos', votes: 1 },
  { topic: 'Tout / tous / toute / toutes', votes: 1 },
  { topic: 'Diferença entre se souvenir e rappeler', votes: 1 }
];

const LS_RANKING_KEY = 'bataille_ranking_v1';
const LS_DIFFICULTIES_KEY = 'bataille_difficulties_v1';

// ==========================================
// FUNÇÕES DE API (com fallback localStorage)
// ==========================================

export async function fetchRanking(apiUrl) {
  try {
    const res = await fetch(`${apiUrl}/ranking`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return { data, source: 'cloud' };
    }
  } catch (e) {
    // Fallback abaixo
  }
  const local = JSON.parse(localStorage.getItem(LS_RANKING_KEY) || '[]');
  return { data: local, source: 'local' };
}

export async function saveToRanking(apiUrl, entries) {
  const payload = entries.map((e) => ({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: e.name,
    avatar: e.avatar || '🦊',
    score: Number(e.score) || 0,
    mode: e.mode || 'normal', // 'normal' | 'dictionary'
    rounds: e.rounds || 1,
    date: new Date().toISOString()
  }));

  try {
    const res = await fetch(`${apiUrl}/ranking`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) return { ok: true, source: 'cloud' };
  } catch (e) {
    // Fallback abaixo
  }

  const current = JSON.parse(localStorage.getItem(LS_RANKING_KEY) || '[]');
  const updated = [...current, ...payload]
    .sort((a, b) => b.score - a.score)
    .slice(0, 100);
  localStorage.setItem(LS_RANKING_KEY, JSON.stringify(updated));
  return { ok: true, source: 'local' };
}

export async function fetchDifficulties(apiUrl) {
  try {
    const res = await fetch(`${apiUrl}/difficulties`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) return { data, source: 'cloud' };
    }
  } catch (e) {
    // Fallback abaixo
  }
  const local = JSON.parse(localStorage.getItem(LS_DIFFICULTIES_KEY) || 'null');
  return { data: local || DEFAULT_DIFFICULTIES, source: 'local' };
}

export async function submitDifficultyVotes(apiUrl, topics, studentName = '', cefr = '') {
  const cleanTopics = topics.map((t) => t.trim()).filter(Boolean);
  if (cleanTopics.length === 0) return { ok: false };

  try {
    const res = await fetch(`${apiUrl}/difficulties`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topics: cleanTopics, studentName, cefr })
    });
    if (res.ok) {
      const updated = await res.json();
      return { ok: true, data: updated, source: 'cloud' };
    }
  } catch (e) {
    // Fallback abaixo
  }

  const current = JSON.parse(localStorage.getItem(LS_DIFFICULTIES_KEY) || 'null') || [...DEFAULT_DIFFICULTIES];
  const map = new Map(current.map((item) => [item.topic.toLowerCase(), { ...item }]));

  for (const topic of cleanTopics) {
    const key = topic.toLowerCase();
    if (map.has(key)) {
      map.get(key).votes += 1;
    } else {
      map.set(key, { topic, votes: 1 });
    }
  }

  const updated = Array.from(map.values()).sort((a, b) => b.votes - a.votes);
  localStorage.setItem(LS_DIFFICULTIES_KEY, JSON.stringify(updated));
  return { ok: true, data: updated, source: 'local' };
}

// ==========================================
// MODAL DE RANKING
// ==========================================

export function RankingModal({ apiUrl, onClose }) {
  const [tab, setTab] = useState('all'); // 'all' | 'normal' | 'dictionary'
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState('cloud');

  useEffect(() => {
    let active = true;
    fetchRanking(apiUrl).then(({ data, source: src }) => {
      if (!active) return;
      setEntries(data);
      setSource(src);
      setLoading(false);
    });
    return () => { active = false; };
  }, [apiUrl]);

  const filtered = entries
    .filter((e) => (tab === 'all' ? true : e.mode === tab))
    .sort((a, b) => b.score - a.score)
    .slice(0, 30);

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-bounce-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[2.5rem] p-6 md:p-8 max-w-lg w-full shadow-2xl border-4 border-yellow-300 max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-7 h-7 text-yellow-500" />
            <h2 className="text-2xl font-extrabold text-gray-800">Ranking da Turma</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-full bg-gray-100 hover:bg-red-100 text-gray-500 hover:text-red-600 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Abas */}
        <div className="grid grid-cols-3 gap-2 mb-4 bg-gray-100 p-1.5 rounded-2xl">
          {[
            { id: 'all', label: 'Geral' },
            { id: 'normal', label: 'Verbos' },
            { id: 'dictionary', label: 'Dicionário' }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`py-2 rounded-xl font-bold text-sm transition ${
                tab === t.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Lista */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {loading ? (
            <p className="text-center text-gray-400 py-10 font-bold">Carregando ranking...</p>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <p className="font-bold text-base">Nenhuma pontuação registrada ainda.</p>
              <p className="text-sm mt-1">Termine uma partida e salve seu resultado!</p>
            </div>
          ) : (
            filtered.map((item, idx) => (
              <div
                key={item.id || `${item.name}-${idx}`}
                className={`flex items-center justify-between p-3.5 rounded-2xl border-2 ${
                  idx === 0
                    ? 'bg-yellow-50 border-yellow-300'
                    : idx === 1
                      ? 'bg-slate-50 border-slate-200'
                      : idx === 2
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-white border-gray-100'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 text-center font-black text-gray-500">
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}º`}
                  </span>
                  <span className="text-2xl">{item.avatar || '🦊'}</span>
                  <div className="min-w-0">
                    <p className="font-bold text-gray-800 truncate">{item.name}</p>
                    <p className="text-xs text-gray-400 font-semibold">
                      {item.mode === 'dictionary' ? '📖 Dicionário' : '🥐 Verbos'}
                      {item.date ? ` • ${new Date(item.date).toLocaleDateString('pt-BR')}` : ''}
                    </p>
                  </div>
                </div>
                <span className="font-black text-indigo-600 text-lg whitespace-nowrap ml-2">
                  {item.score} pts
                </span>
              </div>
            ))
          )}
        </div>

        {source === 'local' && (
          <p className="text-[11px] text-amber-600 text-center mt-3 font-semibold">
            Modo local ativo (salvo neste navegador). Atualize o Worker para sincronizar online.
          </p>
        )}
      </div>
    </div>
  );
}

// ==========================================
// MODAL DE DIFICULDADES DA TURMA
// ==========================================

export function DifficultiesModal({ apiUrl, onClose }) {
  const [list, setList] = useState([]);
  const [selected, setSelected] = useState([]);
  const [customTopic, setCustomTopic] = useState('');
  const [studentName, setStudentName] = useState('');
  const [cefr, setCefr] = useState('A1');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  useEffect(() => {
    let active = true;
    fetchDifficulties(apiUrl).then(({ data }) => {
      if (!active) return;
      setList([...data].sort((a, b) => b.votes - a.votes));
      setLoading(false);
    });
    return () => { active = false; };
  }, [apiUrl]);

  const toggleTopic = (topic) => {
    setSelected((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const toSend = [...selected];
    if (customTopic.trim()) toSend.push(customTopic.trim());
    if (toSend.length === 0) return;

    setSaving(true);
    const res = await submitDifficultyVotes(apiUrl, toSend, studentName, cefr);
    setSaving(false);

    if (res.ok) {
      if (Array.isArray(res.data)) {
        setList([...res.data].sort((a, b) => b.votes - a.votes));
      }
      setSelected([]);
      setCustomTopic('');
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 3000);
    }
  };

  const maxVotes = Math.max(1, ...list.map((d) => d.votes || 1));

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-bounce-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[2.5rem] p-6 md:p-8 max-w-lg w-full shadow-2xl border-4 border-pink-300 max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-2">
          <div className="flex items-center gap-2">
            <Flame className="w-7 h-7 text-pink-500" />
            <h2 className="text-2xl font-extrabold text-gray-800">Maiores Dificuldades</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-full bg-gray-100 hover:bg-red-100 text-gray-500 hover:text-red-600 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-gray-500 mb-4">
          Marque os assuntos em que você mais trava. Isso ajuda a Profª Bianca a priorizar novas questões e aulas!
        </p>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto pr-1 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Seu nome (opcional)"
              maxLength={25}
              className="col-span-2 px-3.5 py-2.5 rounded-xl border-2 border-gray-200 focus:border-pink-400 outline-none text-sm font-bold text-gray-700"
            />
            <select
              value={cefr}
              onChange={(e) => setCefr(e.target.value)}
              className="px-3 py-2.5 rounded-xl border-2 border-gray-200 focus:border-pink-400 outline-none text-sm font-bold text-gray-700 bg-white"
            >
              <option value="A0">Nível A0</option>
              <option value="A1">Nível A1</option>
              <option value="A2">Nível A2</option>
              <option value="B1">Nível B1</option>
            </select>
          </div>

          {loading ? (
            <p className="text-center text-gray-400 py-6 font-bold">Carregando temas...</p>
          ) : (
            <div className="space-y-2">
              {list.map((item) => {
                const isSelected = selected.includes(item.topic);
                const pct = Math.round(((item.votes || 0) / maxVotes) * 100);
                return (
                  <button
                    key={item.topic}
                    type="button"
                    onClick={() => toggleTopic(item.topic)}
                    className={`w-full text-left p-3 rounded-2xl border-2 transition relative overflow-hidden ${
                      isSelected
                        ? 'border-pink-500 bg-pink-50'
                        : 'border-gray-100 bg-gray-50 hover:border-pink-200'
                    }`}
                  >
                    <div
                      className="absolute inset-y-0 left-0 bg-pink-200/35 pointer-events-none transition-all"
                      style={{ width: `${pct}%` }}
                    />
                    <div className="relative flex items-center justify-between gap-2">
                      <span className={`font-bold text-sm ${isSelected ? 'text-pink-700' : 'text-gray-700'}`}>
                        {isSelected ? '✓ ' : ''}{item.topic}
                      </span>
                      <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-white text-pink-600 shadow-sm whitespace-nowrap">
                        {item.votes} {item.votes === 1 ? 'voto' : 'votos'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Sugerir novo tema */}
          <div className="flex items-center gap-2 pt-1">
            <Plus className="w-5 h-5 text-pink-500 flex-shrink-0" />
            <input
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="Outro assunto que você tem dúvida..."
              maxLength={60}
              className="flex-1 px-3.5 py-2.5 rounded-xl border-2 border-gray-200 focus:border-pink-400 outline-none text-sm font-medium text-gray-700"
            />
          </div>

          {savedOk && (
            <div className="flex items-center justify-center gap-2 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl py-2.5 px-4 text-sm font-bold">
              <CheckCircle2 className="w-4 h-4" /> Registrado! Obrigado por compartilhar.
            </div>
          )}

          <button
            type="submit"
            disabled={saving || (selected.length === 0 && !customTopic.trim())}
            className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-400 hover:to-purple-400 text-white font-bold py-3.5 rounded-2xl shadow-md transition flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <Send className="w-4 h-4" /> {saving ? 'Enviando...' : 'Enviar minhas dificuldades'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// RESUMO PARA O PAINEL DA PROFESSORA
// ==========================================

export function AdminDifficultiesSummary({ apiUrl }) {
  const [list, setList] = useState([]);

  useEffect(() => {
    fetchDifficulties(apiUrl).then(({ data }) => {
      setList([...data].sort((a, b) => b.votes - a.votes));
    });
  }, [apiUrl]);

  if (list.length === 0) return null;

  return (
    <div className="mb-8 bg-pink-50/70 p-5 rounded-2xl border border-pink-200">
      <h3 className="text-sm font-extrabold text-pink-700 uppercase tracking-wider mb-3 flex items-center gap-2">
        <BarChart3 className="w-4 h-4" /> Termômetro de Dificuldades da Turma
      </h3>
      <div className="flex flex-wrap gap-2">
        {list.slice(0, 8).map((item) => (
          <span
            key={item.topic}
            className="inline-flex items-center gap-1.5 bg-white border border-pink-200 text-gray-700 px-3 py-1.5 rounded-full text-xs font-bold shadow-sm"
          >
            {item.topic}
            <span className="bg-pink-500 text-white px-2 py-0.5 rounded-full text-[11px]">
              {item.votes}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
