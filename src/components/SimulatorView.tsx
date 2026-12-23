import React, { useEffect, useRef, useState } from 'react';
import { Check, ExternalLink, ImagePlus, Loader2, Play, Search, X, AlertCircle } from 'lucide-react';
import type { EvaluationReport, GroundedSource, PlayerPersona } from '../types';
import { Avatar } from './Avatar';
import { GENRE_RUBRICS, READING_HABIT_TEXT, SCENARIO_TEMPLATES, SPENDING_STYLE_TEXT } from '../data/defaultPersonas';

interface UploadedShot {
  id: string;
  name: string;
  mimeType: string;
  data: string; // base64 without prefix
  previewUrl: string;
}

interface LivePersonaFeed {
  personaId: string;
  name: string;
  archetype: string;
  avatarUrl: string;
  status: 'waiting' | 'running' | 'done';
  overallScore?: number;
  wouldContinuePlaying?: boolean;
  predictedRetention?: string;
  churnPointMinute?: number;
  firstImpression?: string;
  issueCount?: number;
}

interface SimulatorViewProps {
  personas: PlayerPersona[];
  initialTemplateIdx: number | null;
  onConsumeTemplate: () => void;
  onReportComplete: (reportPayload: Omit<EvaluationReport, 'id' | 'createdAt'>) => Promise<void>;
}

export function SimulatorView({
  personas,
  initialTemplateIdx,
  onConsumeTemplate,
  onReportComplete,
}: SimulatorViewProps) {
  const [gameTitle, setGameTitle] = useState('');
  const [genre, setGenre] = useState('暗黑奇幻 ARPG');
  const [platform, setPlatform] = useState('移动端 / iOS & Android');
  const [monetization, setMonetization] = useState('免费游玩 + 角色抽卡与战令');
  const [stage, setStage] = useState('核心首测（CB1）');
  const [scenarioDescription, setScenarioDescription] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    personas.slice(0, 3).map((p) => p.id)
  );
  const [screenshots, setScreenshots] = useState<UploadedShot[]>([]);
  const [running, setRunning] = useState(false);
  const [synthesizing, setSynthesizing] = useState(false);
  const [error, setError] = useState('');
  const [feed, setFeed] = useState<LivePersonaFeed[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchNote, setSearchNote] = useState('');
  const [sources, setSources] = useState<GroundedSource[]>([]);
  const [rubricId, setRubricId] = useState<string>('general');
  const [weights, setWeights] = useState<Record<string, number>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeRubric = GENRE_RUBRICS.find((r) => r.id === rubricId) || GENRE_RUBRICS[0];

  const getNormalizedWeight = (id: string): number => {
    if (!selectedIds.includes(id) || selectedIds.length === 0) return 0;
    const rawTotal = selectedIds.reduce((sum, pid) => sum + (weights[pid] ?? 50), 0) || 1;
    return Math.round(((weights[id] ?? 50) / rawTotal) * 100);
  };

  useEffect(() => {
    if (initialTemplateIdx !== null && SCENARIO_TEMPLATES[initialTemplateIdx]) {
      const tpl = SCENARIO_TEMPLATES[initialTemplateIdx];
      setGameTitle(tpl.gameTitle);
      setGenre(tpl.genre);
      setPlatform(tpl.platform);
      setMonetization(tpl.monetization);
      setStage(tpl.stage);
      setScenarioDescription(tpl.scenarioDescription);
      setSelectedIds(personas.slice(0, Math.min(3, personas.length)).map((p) => p.id));
      setSources([]);
      setSearchNote('已载入虚构示例模板，您也可在上方输入任意真实游戏名联网检索。');
      onConsumeTemplate();
    }
  }, [initialTemplateIdx, onConsumeTemplate, personas]);

  const applyTemplate = (idx: number) => {
    const tpl = SCENARIO_TEMPLATES[idx];
    setGameTitle(tpl.gameTitle);
    setGenre(tpl.genre);
    setPlatform(tpl.platform);
    setMonetization(tpl.monetization);
    setStage(tpl.stage);
    setScenarioDescription(tpl.scenarioDescription);
    setSources([]);
    setSearchNote('已载入虚构示例模板，仅供体验评测流程参考。');
    setError('');
  };

  const handleLookupGame = async () => {
    const q = searchQuery.trim();
    if (!q) {
      setError('请先输入一款真实游戏名称，例如：黑神话：悟空、原神、王者荣耀、Balatro。');
      return;
    }
    setSearching(true);
    setError('');
    setSearchNote('');
    try {
      const res = await fetch('/api/lookup-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `检索失败（${res.status}）`);
      }
      setGameTitle(data.gameTitle || q);
      if (data.genre) setGenre(data.genre);
      if (data.platform) setPlatform(data.platform);
      if (data.monetization) setMonetization(data.monetization);
      if (data.stage) setStage(data.stage);
      if (data.scenarioDescription) setScenarioDescription(data.scenarioDescription);
      setSources(Array.isArray(data.sources) ? data.sources : []);
      setSearchNote(
        data.found
          ? data.note || `已检索并预填《${data.gameTitle}》的公开信息，您可继续补充内部细节或上传实机截图。`
          : data.note || '未检索到足够可靠的公开信息，请手动补充测试场景描述。'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '联网检索游戏信息失败，请稍后重试。');
    } finally {
      setSearching(false);
    }
  };

  const togglePersona = (id: string) => {
    setError('');
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 5) {
        setError('单次评测最多选择 5 名 AI 玩家分身并行推演。');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const remaining = 3 - screenshots.length;
    if (remaining <= 0) {
      setError('最多可上传 3 张游戏截图或 UI 界面图。');
      return;
    }
    const picked = files.slice(0, remaining);
    picked.forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      if (file.size > 4 * 1024 * 1024) {
        setError('单张截图大小请控制在 4MB 以内。');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const base64 = result.split(',')[1] || '';
        if (!base64) return;
        setScreenshots((prev) => [
          ...prev,
          {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            mimeType: file.type,
            data: base64,
            previewUrl: result,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRunSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gameTitle.trim()) {
      setError('请输入待测游戏名称。');
      return;
    }
    if (scenarioDescription.trim().length < 20) {
      setError('请至少填写 20 字左右的测试场景、玩法流程或关卡细节，以保证评测可信度。');
      return;
    }
    const selectedPersonas = personas.filter((p) => selectedIds.includes(p.id));
    if (selectedPersonas.length === 0) {
      setError('请至少选择 1 名 AI 玩家分身参与评测。');
      return;
    }

    setError('');
    setRunning(true);
    setSynthesizing(false);
    setFeed(
      selectedPersonas.map((p) => ({
        personaId: p.id,
        name: p.name,
        archetype: p.archetype,
        avatarUrl: p.avatarUrl,
        status: 'waiting',
      }))
    );

    try {
      const response = await fetch('/api/evaluate-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameTitle: gameTitle.trim(),
          genre: genre.trim(),
          platform: platform.trim(),
          monetization: monetization.trim(),
          stage: stage.trim(),
          scenarioDescription: scenarioDescription.trim(),
          personas: selectedPersonas.map((p) => ({
            id: p.id,
            name: p.name,
            archetype: p.archetype,
            summary: p.summary,
            ageGroup: p.ageGroup,
            playFrequency: p.playFrequency,
            skillLevel: p.skillLevel,
            patienceMinutes: p.patienceMinutes,
            frustrationSensitivity: p.frustrationSensitivity,
            readingHabit: p.readingHabit,
            spendingStyle: p.spendingStyle,
            explorationDrive: p.explorationDrive,
            socialReliance: p.socialReliance,
            coreHabits: p.coreHabits,
            painTriggers: p.painTriggers,
          })),
          screenshots: screenshots.map((s) => ({
            mimeType: s.mimeType,
            data: s.data,
            name: s.name,
          })),
          sources,
          rubric: {
            id: activeRubric.id,
            label: activeRubric.label,
            dimensionLabels: activeRubric.dimensionLabels,
            evidencePromptHint: activeRubric.evidencePromptHint,
          },
          personaWeights: Object.fromEntries(
            selectedPersonas.map((p) => [p.id, weights[p.id] ?? 50])
          ),
        }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({ error: '评测请求失败' }));
        throw new Error(errJson.error || `请求失败（${response.status}）`);
      }

      if (!response.body) {
        throw new Error('服务端未返回流式响应，请重试。');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          const lines = chunk.split('\n');
          let eventName = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLine += line.slice(5).trim();
            }
          }
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine);

          if (eventName === 'persona_start') {
            setFeed((prev) =>
              prev.map((item) =>
                item.personaId === payload.personaId ? { ...item, status: 'running' } : item
              )
            );
          } else if (eventName === 'persona_done') {
            setFeed((prev) =>
              prev.map((item) =>
                item.personaId === payload.personaId
                  ? {
                      ...item,
                      status: 'done',
                      overallScore: payload.overallScore,
                      wouldContinuePlaying: payload.wouldContinuePlaying,
                      predictedRetention: payload.predictedRetention,
                      churnPointMinute: payload.churnPointMinute,
                      firstImpression: payload.firstImpression,
                      issueCount: payload.issueCount,
                    }
                  : item
              )
            );
          } else if (eventName === 'synthesizing') {
            setSynthesizing(true);
          } else if (eventName === 'error') {
            throw new Error(payload.message || 'AI 推演过程中断。');
          } else if (eventName === 'complete') {
            await onReportComplete(payload);
            return;
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '仿真评测失败，请检查网络或稍后重试。');
    } finally {
      setRunning(false);
      setSynthesizing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left column: Real game search + Config form */}
      <form onSubmit={handleRunSimulation} className="xl:col-span-7 space-y-6">
        {/* Real game Google Search lookup bar */}
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-[#111827]">检索任意真实游戏</h3>
            <p className="text-xs text-[#667085] mt-0.5">
              自动直连 Steam、App Store 与维基百科等公开渠道提取真实游戏资料并预填，不再依赖易限流的内置搜索配额
            </p>
          </div>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={100}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleLookupGame();
                  }
                }}
                placeholder="例如：原神、黑神话：悟空、绝区零、Balatro..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>
            <button
              type="button"
              onClick={handleLookupGame}
              disabled={searching || running}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#111827] hover:bg-[#1F2937] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {searching ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>检索中...</span>
                </>
              ) : (
                <span>检索并预填</span>
              )}
            </button>
          </div>

          {searchNote && (
            <p className="text-xs text-[#15803D]">{searchNote}</p>
          )}

          {sources.length > 0 && (
            <div className="pt-2 border-t border-[#EEF2F6] space-y-1.5">
              <p className="text-[11px] font-medium text-[#667085]">联网引用来源</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {sources.map((src) => {
                  let label = src.title || src.url;
                  if (!src.title) {
                    try {
                      label = new URL(src.url).hostname;
                    } catch {
                      label = src.url;
                    }
                  }
                  return (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[#1D4ED8] hover:underline max-w-[240px] truncate"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span className="truncate">{label}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#111827]">待测游戏与场景配置</h3>
              <p className="text-xs text-[#667085] mt-0.5">
                内部未上线新游也可直接手动填写，并上传实机截图进行评估
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {SCENARIO_TEMPLATES.map((tpl, i) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => applyTemplate(i)}
                  className="px-2.5 py-1 text-[11px] font-medium text-[#475467] hover:text-[#1D4ED8] bg-[#F2F4F7] hover:bg-[#EFF6FF] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {i === 0 ? 'ARPG 示例' : i === 1 ? '肉鸽示例' : '派对示例'}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-[#344054]">游戏名称 *</span>
              <input
                type="text"
                maxLength={100}
                value={gameTitle}
                onChange={(e) => setGameTitle(e.target.value)}
                placeholder="例如：代号：灰烬裂隙"
                className="w-full px-3.5 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#344054]">核心品类</span>
              <input
                type="text"
                maxLength={60}
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#344054]">目标平台</span>
              <input
                type="text"
                maxLength={60}
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#344054]">商业化模式</span>
              <input
                type="text"
                maxLength={60}
                value={monetization}
                onChange={(e) => setMonetization(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#344054]">当前开发阶段</span>
              <input
                type="text"
                maxLength={60}
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </label>
          </div>

          {/* Genre-specific Rubric selector */}
          <div className="space-y-2 pt-2 border-t border-[#EEF2F6]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#344054]">品类专属评估标准（Rubric）</span>
              <span className="text-[11px] text-[#667085]">{activeRubric.description}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {GENRE_RUBRICS.map((rub) => (
                <button
                  key={rub.id}
                  type="button"
                  onClick={() => setRubricId(rub.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    rubricId === rub.id
                      ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                      : 'bg-white border-[#E4E7EC] text-[#475467] hover:border-[#D0D5DD] hover:text-[#111827]'
                  }`}
                >
                  {rub.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#344054]">测试场景 / 流程 / 痛点剧本 *</span>
              <span className="text-[11px] font-mono tabular-nums text-[#667085]">
                {scenarioDescription.length}/2000
              </span>
            </div>
            <textarea
              rows={6}
              maxLength={2000}
              value={scenarioDescription}
              onChange={(e) => setScenarioDescription(e.target.value)}
              placeholder="请按时间顺序描述玩家进入游戏后的实际体验：开场动画时长、新手引导步骤、主界面入口数量、核心战斗/关卡机制、卡关节点以及付费弹窗出现时机等..."
              className="w-full px-3.5 py-2.5 text-sm leading-relaxed border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </label>

          {/* Optional screenshots for multimodal analysis */}
          <div className="space-y-2.5 pt-2 border-t border-[#EEF2F6]">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#344054]">附带实机 / UI 截图（可选，最多 3 张）</p>
                <p className="text-[11px] text-[#667085] mt-0.5">
                  上传主界面、新手引导或弹窗截图可显著提高 UI 可读性与评测报告置信度
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={screenshots.length >= 3 || running}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#344054] bg-white hover:bg-[#F2F4F7] border border-[#D0D5DD] rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>上传截图</span>
              </button>
            </div>

            {screenshots.length > 0 && (
              <div className="grid grid-cols-3 gap-3">
                {screenshots.map((shot) => (
                  <div key={shot.id} className="relative group rounded-lg overflow-hidden border border-[#E4E7EC] bg-[#F2F4F7] aspect-video">
                    <img
                      src={shot.previewUrl}
                      alt={shot.name}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setScreenshots((prev) => prev.filter((item) => item.id !== shot.id))}
                      aria-label="移除截图"
                      className="absolute top-1.5 right-1.5 p-1 bg-[#111827]/75 text-white rounded-md opacity-90 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={running}
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-70 rounded-xl transition-colors cursor-pointer"
        >
          {running ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{synthesizing ? '正在交叉验证并合成最终报告...' : 'AI 玩家分身正在依次试玩推演...'}</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              <span>启动多视角仿真评测（已选 {selectedIds.length} 位分身）</span>
            </>
          )}
        </button>
      </form>

      {/* Right column: Persona selection OR Live playtest stream */}
      <div className="xl:col-span-5 space-y-6">
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#111827]">组建测试玩家小组</h3>
              <p className="text-xs text-[#667085] mt-0.5">
                建议选择 3 名及以上不同偏好的分身交叉验证（最多 5 人）
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#1D4ED8] font-medium">
              {selectedIds.length}/5
            </span>
          </div>

          <div className="divide-y divide-[#EEF2F6]">
            {personas.map((p) => {
              const selected = selectedIds.includes(p.id);
              const pct = getNormalizedWeight(p.id);
              return (
                <div
                  key={p.id}
                  className={`py-3 px-2 -mx-2 rounded-lg transition-colors space-y-2.5 ${
                    selected ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F9FAFB]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => togglePersona(p.id)}
                    className="w-full flex items-center justify-between gap-3 text-left cursor-pointer disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={p.avatarUrl} name={p.name} size="md" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#111827] truncate">
                          {p.name} <span className="text-xs font-normal text-[#667085]">· {p.archetype}</span>
                        </div>
                        <div className="text-[11px] text-[#667085] truncate mt-0.5">
                          {SPENDING_STYLE_TEXT[p.spendingStyle]} · {READING_HABIT_TEXT[p.readingHabit]} · 耐心 {p.patienceMinutes}m
                        </div>
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        selected
                          ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                          : 'border-[#D0D5DD] bg-white'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </button>

                  {selected && (
                    <div className="flex items-center gap-3 pl-[52px] pr-1">
                      <span className="text-[11px] text-[#667085] whitespace-nowrap shrink-0">受众权重</span>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        step={5}
                        disabled={running}
                        value={weights[p.id] ?? 50}
                        onChange={(e) =>
                          setWeights((prev) => ({ ...prev, [p.id]: Number(e.target.value) }))
                        }
                        className="flex-1 h-1 accent-[#1D4ED8]"
                      />
                      <span className="text-[11px] font-mono tabular-nums font-medium text-[#1D4ED8] w-9 text-right shrink-0">
                        {pct}%
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {selectedIds.length > 1 && (
            <p className="text-[11px] text-[#667085] pt-1 border-t border-[#EEF2F6]">
              最终综合分与六维均分将按上方归一化受众权重（合计 100%）进行精确加权计算，并自动披露分身极差。
            </p>
          )}
        </div>

        {/* Live streaming playtest feed */}
        {feed.length > 0 && (
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#111827]">实时推演反馈</h3>
              <span className="text-xs text-[#667085] tabular-nums">
                {feed.filter((f) => f.status === 'done').length}/{feed.length} 位已完成
              </span>
            </div>

            <div className="space-y-3">
              {feed.map((item) => (
                <div
                  key={item.personaId}
                  className="border border-[#E4E7EC] rounded-lg p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={item.avatarUrl} name={item.name} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111827] truncate">{item.name}</div>
                        <div className="text-[11px] text-[#667085] truncate">{item.archetype}</div>
                      </div>
                    </div>
                    <div className="text-xs shrink-0 font-mono tabular-nums">
                      {item.status === 'waiting' && <span className="text-[#667085]">排队中</span>}
                      {item.status === 'running' && (
                        <span className="inline-flex items-center gap-1.5 text-[#1D4ED8]">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          体验推演中
                        </span>
                      )}
                      {item.status === 'done' && (
                        <span className="font-semibold text-[#111827]">{item.overallScore} / 100</span>
                      )}
                    </div>
                  </div>
                  {item.status === 'done' && item.firstImpression && (
                    <div className="space-y-1.5 pt-1 border-t border-[#EEF2F6]">
                      <p className="text-xs text-[#475467] leading-relaxed">
                        「{item.firstImpression}」
                      </p>
                      <div className="text-[11px] text-[#667085] flex flex-wrap items-center gap-x-2">
                        <span>{item.wouldContinuePlaying ? '愿意继续游玩' : '倾向结束试玩'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.predictedRetention}</span>
                        {item.churnPointMinute && item.churnPointMinute > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#B91C1C]">第 {item.churnPointMinute} 分钟流失预警</span>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {synthesizing && (
              <div className="flex items-center gap-2 text-xs text-[#1D4ED8] bg-[#EFF6FF] rounded-lg px-3.5 py-2.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>正在汇总共性问题、计算置信度并披露 AI 盲区...</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
