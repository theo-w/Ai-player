import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  MessageSquare,
  Send,
  SlidersHorizontal,
  Trash2,
  Loader2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import type {
  CalibrationRecord,
  DebriefMessage,
  DimensionScores,
  EvaluationReport,
  PlayerPersona,
  VerificationStatus,
} from '../types';
import {
  CONFIDENCE_LABELS,
  DIMENSION_LABELS,
  EMOTION_LABELS,
  EVIDENCE_TYPE_META,
  READING_HABIT_TEXT,
  SEVERITY_META,
  SPENDING_STYLE_TEXT,
  VERIFY_CATEGORY_META,
} from '../data/defaultPersonas';
import { EmotionCurveChart } from './EmotionCurveChart';
import { Avatar } from './Avatar';

interface ReportDetailViewProps {
  report: EvaluationReport;
  personas: PlayerPersona[];
  onBack: () => void;
  onDelete: (id: string) => Promise<void>;
  onAddCalibration: (record: Omit<CalibrationRecord, 'id' | 'createdAt'>) => Promise<void>;
  onUpdateChecklist?: (reportId: string, itemId: string, status: VerificationStatus) => Promise<void>;
}

function buildMarkdownReport(report: EvaluationReport): string {
  const { reportData } = report;
  const conf = CONFIDENCE_LABELS[report.confidenceLevel] || CONFIDENCE_LABELS.medium;
  const dimLabels = reportData.rubricMeta?.dimensionLabels || DIMENSION_LABELS;
  const lines: string[] = [
    `# 《${report.gameTitle}》AI 玩家分身评测报告`,
    ``,
    `- 评估标准：${reportData.rubricMeta?.label || '通用首测标准'}`,
    `- 品类：${report.genre} ｜ 平台：${report.platform} ｜ 阶段：${report.stage}`,
    `- 商业化模式：${report.monetization}`,
    `- 受众加权综合分：**${report.overallScore}/100** ｜ 置信度：**${conf.label}（${report.confidenceScore}%）**`,
    `- 样本分身：${report.personaCount} 位 ｜ 实机截图：${reportData.hasScreenshots ? `${reportData.screenshotCount} 张` : '未提供'}`,
    ...(reportData.auditMetrics
      ? [`- 证据锚定覆盖率：**${reportData.auditMetrics.evidenceCoveragePct}%**（${reportData.auditMetrics.groundedIssueCount} 条原文/画面证据 vs ${reportData.auditMetrics.inferredIssueCount} 条推演假设）｜ 分身极差：${reportData.auditMetrics.overallSpread} 分`]
      : []),
    ``,
    `## 一、核心结论摘要`,
    reportData.executiveSummary,
    ``,
    `## 二、可信度与 AI 推演盲区披露`,
    ...reportData.confidenceNotes.map((n) => `- 依据：${n}`),
    ...reportData.blindSpots.map((b) => `- 盲区（建议真人复核）：${b}`),
    ``,
    `## 三、六维量化均分（${reportData.rubricMeta?.label || '通用标准'}）`,
    ...(Object.keys(dimLabels) as Array<keyof DimensionScores>).map((k) => {
      const spread = reportData.auditMetrics?.dimensionSpreads?.[k];
      return `- ${dimLabels[k]}：${reportData.dimensionScores[k]}/100${typeof spread === 'number' ? `（分身极差 ${spread}）` : ''}`;
    }),
    ``,
    `## 四、跨分身共性问题清单（含证据锚点）`,
    ...reportData.consensusIssues.map((issue, i) => {
      const evLabel = issue.evidenceType ? EVIDENCE_TYPE_META[issue.evidenceType]?.label : '未标明类型';
      return `${i + 1}. **[${SEVERITY_META[issue.severity]?.label || issue.severity}] ${issue.title}**（影响：${issue.affectedPersonas.join('、')} · 负责：${issue.ownerRole}）\n   - 证据类型：${evLabel}${issue.evidenceQuote ? `｜锚点：「${issue.evidenceQuote}」` : ''}\n   - 根因：${issue.rootCause}\n   - 建议：${issue.actionItem}`;
    }),
    ``,
    `## 五、分阶段整改路线图`,
    ...reportData.recommendedActions.map(
      (act) => `- **${act.priority}** ${act.action}\n  - 预期收益：${act.expectedImpact}\n  - 真人验证指标：${act.verifyWithHumans}`
    ),
    ``,
    `## 六、分身独立评价摘要`,
    ...reportData.personaEvaluations.map(
      (pe) =>
        `### ${pe.personaName}（${pe.archetype}${pe.weightPercent ? ` · 权重 ${pe.weightPercent}%` : ''}）— ${pe.overallScore}/100\n- 留存判断：${pe.predictedRetention}${pe.churnPointMinute > 0 ? `（第 ${pe.churnPointMinute} 分钟流失风险）` : ''}\n- 初体验：「${pe.firstImpression}」\n- 付费心理：${pe.monetizationReaction}\n- UI 视觉观察：${pe.uiVisualObservation}\n`
    ),
  ];
  return lines.join('\n');
}

function buildChecklistMarkdown(report: EvaluationReport): string {
  const items = report.reportData.verificationChecklist || [];
  const statusText = (s: VerificationStatus) =>
    s === 'confirmed' ? '[x] 已证实存在' : s === 'refuted' ? '[-] 与实测不符' : '[ ] 待复核';
  const lines = [
    `# 《${report.gameTitle}》精简真人复核执行清单`,
    ``,
    `> 说明：本清单仅覆盖 AI 高分歧项、高危阻断、缺乏直接证据的假设及感官/真实付费盲区，无需测试玩家撰写长篇问卷。`,
    ``,
    ...items.map((item, idx) => {
      const cat = VERIFY_CATEGORY_META[item.category]?.label || item.category;
      return [
        `### ${idx + 1}. ${statusText(item.status)} · ${cat}`,
        `- 建议样本：${item.targetSegment}`,
        `- 定向任务：${item.taskPrompt}`,
        `- 通过标准：${item.passCriteria}`,
        `- 为何需真人验证：${item.whyHumanNeeded}`,
        ``,
      ].join('\n');
    }),
  ];
  return lines.join('\n');
}

export function ReportDetailView({
  report,
  personas,
  onBack,
  onDelete,
  onAddCalibration,
  onUpdateChecklist,
}: ReportDetailViewProps) {
  const [activeTab, setActiveTab] = useState<string>('summary');
  const [chatPersonaId, setChatPersonaId] = useState<string>(
    report.reportData.personaEvaluations[0]?.personaId || ''
  );
  const [chatMap, setChatMap] = useState<Record<string, DebriefMessage[]>>({});
  const [question, setQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');

  const [calOpen, setCalOpen] = useState(false);
  const [calDimension, setCalDimension] = useState<keyof DimensionScores>('onboarding');
  const [calHumanScore, setCalHumanScore] = useState(65);
  const [calNotes, setCalNotes] = useState('');
  const [calSaved, setCalSaved] = useState(false);

  const { reportData } = report;
  const conf = CONFIDENCE_LABELS[report.confidenceLevel] || CONFIDENCE_LABELS.medium;
  const dimLabels = reportData.rubricMeta?.dimensionLabels || DIMENSION_LABELS;
  const audit = reportData.auditMetrics;
  const checklist = reportData.verificationChecklist || [];
  const confirmedCount = checklist.filter((i) => i.status === 'confirmed').length;
  const refutedCount = checklist.filter((i) => i.status === 'refuted').length;
  const reviewedCount = confirmedCount + refutedCount;

  const activePersonaEval =
    activeTab === 'summary'
      ? null
      : reportData.personaEvaluations.find((p) => p.personaId === activeTab) || null;

  const findAvatar = (id: string, name: string) =>
    personas.find((p) => p.id === id || p.name === name)?.avatarUrl || '';

  const exportFile = (format: 'md' | 'json' | 'checklist') => {
    const content =
      format === 'md'
        ? buildMarkdownReport(report)
        : format === 'checklist'
          ? buildChecklistMarkdown(report)
          : JSON.stringify(report, null, 2);
    const ext = format === 'json' ? 'json' : 'md';
    const suffix = format === 'checklist' ? '_真人复核执行清单' : '_AI玩家评测报告';
    const mime = format === 'json' ? 'application/json;charset=utf-8' : 'text/markdown;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.gameTitle}${suffix}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAskDebrief = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEval = reportData.personaEvaluations.find((p) => p.personaId === chatPersonaId);
    if (!targetEval || !question.trim()) return;

    const currentHistory = chatMap[chatPersonaId] || [];
    const userMsg: DebriefMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: question.trim(),
    };
    setChatMap((prev) => ({ ...prev, [chatPersonaId]: [...currentHistory, userMsg] }));
    setQuestion('');
    setChatLoading(true);
    setChatError('');

    const matchedPersona = personas.find((p) => p.id === chatPersonaId || p.name === targetEval.personaName);

    try {
      const res = await fetch('/api/debrief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameTitle: report.gameTitle,
          scenarioDescription: report.scenarioDescription,
          persona: {
            name: targetEval.personaName,
            archetype: targetEval.archetype,
            summary: matchedPersona?.summary,
            coreHabits: matchedPersona?.coreHabits,
            painTriggers: matchedPersona?.painTriggers,
            spendingStyle: targetEval.spendingStyle,
            readingHabit: targetEval.readingHabit,
          },
          personaEvaluation: targetEval,
          history: currentHistory.map((m) => ({ role: m.role, text: m.text })),
          question: userMsg.text,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '追问失败');
      const replyMsg: DebriefMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: data.reply,
      };
      setChatMap((prev) => ({
        ...prev,
        [chatPersonaId]: [...(prev[chatPersonaId] || []), replyMsg],
      }));
    } catch (err) {
      setChatError(err instanceof Error ? err.message : '追问对话失败，请稍后重试。');
    } finally {
      setChatLoading(false);
    }
  };

  const handleSaveCalibration = async (e: React.FormEvent) => {
    e.preventDefault();
    const aiScore = reportData.dimensionScores[calDimension];
    const diff = aiScore - calHumanScore;
    const verdict =
      Math.abs(diff) <= 8 ? 'aligned' : diff > 8 ? 'overestimated' : 'underestimated';
    await onAddCalibration({
      reportId: report.id,
      gameTitle: report.gameTitle,
      dimension: dimLabels[calDimension],
      aiScore,
      humanScore: calHumanScore,
      verdict,
      notes: calNotes.trim().slice(0, 600),
    });
    setCalSaved(true);
    setCalNotes('');
    setTimeout(() => {
      setCalSaved(false);
      setCalOpen(false);
    }, 1000);
  };

  const activeChatHistory = chatMap[chatPersonaId] || [];

  return (
    <div className="space-y-6">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475467] hover:text-[#111827] cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回报告库</span>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCalOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111827] bg-white hover:bg-[#F2F4F7] border border-[#D0D5DD] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>录入真人盲测校准</span>
          </button>
          <button
            type="button"
            onClick={() => exportFile('md')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111827] bg-white hover:bg-[#F2F4F7] border border-[#D0D5DD] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>导出 Markdown</span>
          </button>
          <button
            type="button"
            onClick={() => exportFile('json')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111827] bg-white hover:bg-[#F2F4F7] border border-[#D0D5DD] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>JSON</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(report.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>删除</span>
          </button>
        </div>
      </div>

      {/* Inline Calibration Drawer */}
      {calOpen && (
        <form
          onSubmit={handleSaveCalibration}
          className="bg-white border border-[#BFDBFE] rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[#111827]">对比真人灰度测打分（校准可信度）</h4>
            <span className="text-xs text-[#667085]">偏差在 ±8 分内自动判为「吻合」</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#344054]">校准维度</span>
              <select
                value={calDimension}
                onChange={(e) => setCalDimension(e.target.value as keyof DimensionScores)}
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg bg-white"
              >
                {(Object.keys(dimLabels) as Array<keyof DimensionScores>).map((k) => (
                  <option key={k} value={k}>
                    {dimLabels[k]}（AI 预测 {reportData.dimensionScores[k]}）
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[#344054]">真人盲测实得分</span>
                <span className="font-mono tabular-nums text-[#1D4ED8]">{calHumanScore}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={calHumanScore}
                onChange={(e) => setCalHumanScore(Number(e.target.value))}
                className="w-full accent-[#1D4ED8] mt-2"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#344054]">偏差备注</span>
              <input
                type="text"
                maxLength={600}
                value={calNotes}
                onChange={(e) => setCalNotes(e.target.value)}
                placeholder="例如：真玩家对打击感打分更低"
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
              />
            </label>
          </div>
          <div className="flex items-center justify-end gap-3">
            {calSaved && <span className="text-xs text-[#15803D] font-medium">已记录至校准基准库</span>}
            <button
              type="button"
              onClick={() => setCalOpen(false)}
              className="px-3 py-1.5 text-xs font-medium text-[#475467] hover:bg-[#F2F4F7] rounded-lg cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
            >
              保存校准记录
            </button>
          </div>
        </form>
      )}

      {/* Report Header Card */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs text-[#667085]">
              {report.genre}
              <span aria-hidden="true" className="mx-1.5">·</span>
              {report.platform}
              <span aria-hidden="true" className="mx-1.5">·</span>
              {report.stage}
              <span aria-hidden="true" className="mx-1.5">·</span>
              {reportData.hasScreenshots ? `含 ${reportData.screenshotCount} 张实机截图` : '纯文本推演'}
            </div>
            <h2 className="text-2xl font-semibold text-[#111827] tracking-tight">
              《{report.gameTitle}》评测报告
            </h2>
            <p className="text-sm text-[#475467] leading-relaxed">
              {reportData.executiveSummary}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 shrink-0 border-t pt-4 md:border-t-0 md:pt-0 md:border-l md:pl-6 border-[#EEF2F6]">
            <div>
              <p className="text-xs text-[#667085]">加权综合分</p>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#111827] mt-1">
                {report.overallScore}
                <span className="text-xs font-normal text-[#98A2B3]"> /100</span>
              </div>
              <p className="text-[11px] text-[#667085] mt-1">
                {reportData.rubricMeta?.label || `${report.personaCount} 位分身均分`}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#667085]">评估置信度</p>
              <div
                className="text-2xl font-semibold font-mono tabular-nums mt-1"
                style={{ color: conf.color }}
              >
                {report.confidenceScore}
                <span className="text-xs font-normal">%</span>
              </div>
              <p className="text-[11px] mt-1" style={{ color: conf.color }}>
                {conf.label}
              </p>
            </div>
            {audit && (
              <>
                <div>
                  <p className="text-xs text-[#667085]">证据锚定率</p>
                  <div className="text-2xl font-semibold font-mono tabular-nums text-[#15803D] mt-1">
                    {audit.evidenceCoveragePct}
                    <span className="text-xs font-normal">%</span>
                  </div>
                  <p className="text-[11px] text-[#667085] mt-1 tabular-nums">
                    {audit.groundedIssueCount} 证据 · {audit.inferredIssueCount} 推演
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#667085]">分身观点极差</p>
                  <div className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${audit.overallSpread >= 20 ? 'text-[#B45309]' : 'text-[#111827]'}`}>
                    {audit.overallSpread}
                    <span className="text-xs font-normal text-[#98A2B3]"> 分</span>
                  </div>
                  <p className="text-[11px] text-[#667085] mt-1">
                    {audit.overallSpread >= 20 ? '视角分化显著' : audit.overallSpread === 0 ? '单分身样本' : '跨群体趋于共识'}
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Transparent mathematical weighting formula */}
        {reportData.personaEvaluations.length > 0 && (
          <div className="text-[11px] text-[#667085] bg-[#F8FAFC] border border-[#EEF2F6] rounded-lg px-3.5 py-2 font-mono tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-sans font-medium text-[#344054]">透明加权公式：</span>
            {reportData.personaEvaluations.map((pe, idx) => (
              <span key={pe.personaId}>
                {idx > 0 ? '+ ' : ''}
                {pe.personaName}({pe.overallScore}×{pe.weightPercent ?? Math.round(100 / reportData.personaEvaluations.length)}%)
              </span>
            ))}
            <span>= {report.overallScore} 分</span>
          </div>
        )}

        {/* Confidence & Blind Spots Disclosure */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#EEF2F6]">
          <div className="space-y-1.5">
            <h4 className="text-xs font-semibold text-[#111827]">置信度判断依据</h4>
            <ul className="space-y-1 text-xs text-[#475467] leading-relaxed">
              {reportData.confidenceNotes.map((note, idx) => (
                <li key={idx}>· {note}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-1.5">
            <h4 className="text-xs font-semibold text-[#B45309] inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              AI 推演盲区披露（建议配合真人复核）
            </h4>
            <ul className="space-y-1 text-xs text-[#475467] leading-relaxed">
              {reportData.blindSpots.map((spot, idx) => (
                <li key={idx}>· {spot}</li>
              ))}
            </ul>
          </div>
        </div>

        {reportData.sources && reportData.sources.length > 0 && (
          <div className="pt-4 border-t border-[#EEF2F6] space-y-1.5">
            <h4 className="text-xs font-semibold text-[#111827]">联网检索参考来源</h4>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {reportData.sources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] hover:underline max-w-[280px] truncate"
                >
                  <ExternalLink className="w-3 h-3 shrink-0" />
                  <span className="truncate">{src.title || src.url}</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Perspective switcher tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EEF2F6] rounded-lg overflow-x-auto w-fit max-w-full">
        <button
          type="button"
          onClick={() => setActiveTab('summary')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'summary'
              ? 'bg-white text-[#111827] shadow-sm'
              : 'text-[#475467] hover:text-[#111827]'
          }`}
        >
          交叉验证总览
        </button>
        {reportData.personaEvaluations.map((pe) => (
          <button
            key={pe.personaId}
            type="button"
            onClick={() => setActiveTab(pe.personaId)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === pe.personaId
                ? 'bg-white text-[#111827] shadow-sm'
                : 'text-[#475467] hover:text-[#111827]'
            }`}
          >
            {pe.personaName} · {pe.overallScore}
          </button>
        ))}
      </div>

      {/* Tab Content: Summary */}
      {activeTab === 'summary' && (
        <div className="space-y-6">
          {/* 6-dimension breakdown */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#111827]">
                  六维体验评分分布（{reportData.rubricMeta?.label || '通用首测标准'}）
                </h3>
                <span className="text-[11px] text-[#667085]">极差 ≥20 分标为高分歧</span>
              </div>
              <div className="space-y-3.5">
                {(Object.keys(dimLabels) as Array<keyof DimensionScores>).map((key) => {
                  const meanVal = reportData.dimensionScores[key];
                  const spread = audit?.dimensionSpreads?.[key];
                  const isDivergent = typeof spread === 'number' && spread >= 20;
                  return (
                    <div key={key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="text-[#344054] font-medium">
                          {dimLabels[key]}
                          {isDivergent && (
                            <span className="ml-2 text-[11px] font-normal text-[#B45309]">
                              高分歧（极差 {spread}）
                            </span>
                          )}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[#111827] shrink-0">
                          {meanVal} / 100
                        </span>
                      </div>
                      <div className="h-2 bg-[#EEF2F6] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            meanVal >= 75
                              ? 'bg-[#15803D]'
                              : meanVal >= 58
                                ? 'bg-[#1D4ED8]'
                                : 'bg-[#B91C1C]'
                          }`}
                          style={{ width: `${meanVal}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-[#111827]">跨分身达成共识的亮点</h3>
              <ul className="space-y-3 text-xs text-[#475467] leading-relaxed">
                {reportData.strengths.map((item, idx) => (
                  <li key={idx} className="pb-3 border-b border-[#EEF2F6] last:border-b-0 last:pb-0">
                    <span className="font-mono text-[#15803D] font-semibold mr-2">0{idx + 1}.</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Consensus Issues Table */}
          <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E7EC]">
              <h3 className="text-sm font-semibold text-[#111827]">高优先级共性问题归因</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F9FAFB] text-[#667085] font-medium">
                    <th className="text-left px-6 py-3 w-24">严重度</th>
                    <th className="text-left px-4 py-3">问题与根因</th>
                    <th className="text-left px-4 py-3 w-36">受影响分身</th>
                    <th className="text-left px-4 py-3">落地修改建议</th>
                    <th className="text-left px-6 py-3 w-24">负责岗位</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F6]">
                  {reportData.consensusIssues.map((issue, idx) => {
                    const sev = SEVERITY_META[issue.severity] || SEVERITY_META.medium;
                    const evMeta = issue.evidenceType ? EVIDENCE_TYPE_META[issue.evidenceType] : null;
                    return (
                      <tr key={idx} className="align-top">
                        <td className={`px-6 py-4 font-semibold whitespace-nowrap ${sev.text}`}>
                          {sev.label}
                        </td>
                        <td className="px-4 py-4 space-y-1.5 max-w-xs">
                          <div className="font-semibold text-[#111827]">{issue.title}</div>
                          <p className="text-[#475467] leading-relaxed">{issue.rootCause}</p>
                          {(evMeta || issue.evidenceQuote) && (
                            <div className={`text-[11px] leading-relaxed rounded-md px-2.5 py-1.5 ${evMeta?.bg || 'bg-[#F8FAFC]'}`}>
                              {evMeta && (
                                <span className={`font-semibold ${evMeta.color}`}>{evMeta.label}：</span>
                              )}
                              <span className="text-[#344054]">
                                {issue.evidenceQuote || '未附原文锚点'}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-4 text-[#475467]">
                          {issue.affectedPersonas.join('、')}
                        </td>
                        <td className="px-4 py-4 text-[#111827] leading-relaxed max-w-sm">
                          {issue.actionItem}
                        </td>
                        <td className="px-6 py-4 text-[#475467] whitespace-nowrap">
                          {issue.ownerRole}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Focused Lean Human Verification Checklist */}
          {checklist.length > 0 && (
            <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ClipboardList className="w-4 h-4 text-[#1D4ED8] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#111827]">精简真人复核执行清单</h3>
                    <p className="text-xs text-[#667085] mt-0.5">
                      只将 5–8 名真实玩家集中用于 AI 高分歧、高危阻断、纯推演假设及感官/付费盲区，预计可节省 70% 人工评测成本
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {reviewedCount > 0 && (
                    <span className="text-xs font-mono tabular-nums text-[#475467]">
                      已复核 {reviewedCount}/{checklist.length} ·{' '}
                      <span className="text-[#15803D]">证实 {confirmedCount}</span> ·{' '}
                      <span className="text-[#B91C1C]">不符 {refutedCount}</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => exportFile('checklist')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111827] bg-white hover:bg-[#F2F4F7] border border-[#D0D5DD] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>导出执行清单</span>
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#EEF2F6]">
                {checklist.map((item, idx) => {
                  const cat = VERIFY_CATEGORY_META[item.category] || VERIFY_CATEGORY_META.human_blindspot;
                  return (
                    <div key={item.id} className="py-4 first:pt-1 last:pb-0 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5 text-xs max-w-3xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[#667085]">0{idx + 1}.</span>
                          <span className={`font-semibold ${cat.color}`}>{cat.label}</span>
                          <span aria-hidden="true" className="text-[#D0D5DD]">·</span>
                          <span className="text-[#475467]">建议样本：{item.targetSegment}</span>
                        </div>
                        <p className="text-[#111827] font-medium leading-relaxed">
                          定向任务：{item.taskPrompt}
                        </p>
                        <p className="text-[#475467]">
                          通过标准：{item.passCriteria}
                        </p>
                        <p className="text-[#667085]">
                          需真人理由：{item.whyHumanNeeded}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateChecklist?.(report.id, item.id, item.status === 'confirmed' ? 'pending' : 'confirmed')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                            item.status === 'confirmed'
                              ? 'bg-[#F0FDF4] border-[#15803D] text-[#15803D]'
                              : 'bg-white border-[#D0D5DD] text-[#475467] hover:border-[#15803D] hover:text-[#15803D]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>已证实</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateChecklist?.(report.id, item.id, item.status === 'refuted' ? 'pending' : 'refuted')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                            item.status === 'refuted'
                              ? 'bg-[#FEF2F2] border-[#B91C1C] text-[#B91C1C]'
                              : 'bg-white border-[#D0D5DD] text-[#475467] hover:border-[#B91C1C] hover:text-[#B91C1C]'
                          }`}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>不符</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Action Roadmap */}
          <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#111827]">整改优先级与真人验证建议</h3>
            <div className="divide-y divide-[#EEF2F6]">
              {reportData.recommendedActions.map((act, idx) => (
                <div key={idx} className="py-3.5 first:pt-0 last:pb-0 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                  <div className="md:col-span-1 font-mono font-semibold text-[#1D4ED8]">
                    {act.priority}
                  </div>
                  <div className="md:col-span-5 text-[#111827] font-medium leading-relaxed">
                    {act.action}
                  </div>
                  <div className="md:col-span-3 text-[#475467] leading-relaxed">
                    <span className="text-[#667085]">预期收益：</span>
                    {act.expectedImpact}
                  </div>
                  <div className="md:col-span-3 text-[#475467] leading-relaxed">
                    <span className="text-[#667085]">真人复核：</span>
                    {act.verifyWithHumans}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Tab Content: Individual Persona Deep Dive */}
      {activePersonaEval && (
        <div className="space-y-6">
          <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <Avatar
                  src={findAvatar(activePersonaEval.personaId, activePersonaEval.personaName)}
                  name={activePersonaEval.personaName}
                  size="lg"
                />
                <div>
                  <h3 className="text-base font-semibold text-[#111827]">
                    {activePersonaEval.personaName} · {activePersonaEval.archetype}
                  </h3>
                  <p className="text-xs text-[#667085] mt-0.5">
                    {SPENDING_STYLE_TEXT[activePersonaEval.spendingStyle]} · {READING_HABIT_TEXT[activePersonaEval.readingHabit]} · 熟练度 {activePersonaEval.skillLevel}/10 · 耐心阈值 {activePersonaEval.patienceMinutes} 分钟
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-semibold font-mono tabular-nums text-[#111827]">
                  {activePersonaEval.overallScore} / 100
                </div>
                <p className={`text-xs mt-0.5 ${activePersonaEval.wouldContinuePlaying ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
                  {activePersonaEval.predictedRetention}
                  {activePersonaEval.churnPointMinute > 0 && ` · 第 ${activePersonaEval.churnPointMinute} 分钟流失风险`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#EEF2F6] text-xs leading-relaxed">
              <div className="space-y-1">
                <h4 className="font-semibold text-[#111827]">第一人称初体验</h4>
                <p className="text-[#475467]">「{activePersonaEval.firstImpression}」</p>
              </div>
              <div className="space-y-1">
                <h4 className="font-semibold text-[#111827]">商业化与付费心理反应</h4>
                <p className="text-[#475467]">{activePersonaEval.monetizationReaction}</p>
              </div>
              <div className="space-y-1">
                <h4 className="font-semibold text-[#111827]">界面可读性与视觉观察</h4>
                <p className="text-[#475467]">{activePersonaEval.uiVisualObservation}</p>
              </div>
            </div>
          </section>

          {/* Interactive Emotion & Flow Curve */}
          <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#111827]">
                {activePersonaEval.personaName} 的心流与情绪波动曲线
              </h3>
              <p className="text-xs text-[#667085] mt-0.5">
                模拟游戏推进过程中的真实心理起伏与潜在流失临界点
              </p>
            </div>
            <EmotionCurveChart
              timeline={activePersonaEval.timeline}
              churnPointMinute={activePersonaEval.churnPointMinute}
            />
          </section>

          {/* Step-by-step Action & Inner Monologue Timeline */}
          <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#111827]">操作行为与内心独白时间轴</h3>
            <div className="divide-y divide-[#EEF2F6]">
              {activePersonaEval.timeline.map((node, i) => {
                const em = EMOTION_LABELS[node.emotionState] || { label: node.emotionState, color: '#475467' };
                return (
                  <div key={i} className="py-4 first:pt-0 last:pb-0 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                    <div className="md:col-span-2 space-y-0.5">
                      <div className="font-mono tabular-nums font-semibold text-[#111827]">
                        第 {node.minute} 分钟
                      </div>
                      <div className="text-[#667085]">{node.stageLabel}</div>
                      <div className="font-medium" style={{ color: em.color }}>
                        {em.label}
                        {node.frictionFlag ? ' · 摩擦点' : ''}
                      </div>
                    </div>
                    <div className="md:col-span-4 text-[#475467] leading-relaxed">
                      <span className="text-[#111827] font-medium">操作习惯：</span>
                      {node.action}
                    </div>
                    <div className="md:col-span-6 text-[#111827] leading-relaxed bg-[#F8FAFC] rounded-lg px-3.5 py-2.5">
                      「{node.innerThought}」
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Persona Issues */}
          <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#111827]">该分身提交的具体问题</h3>
            <div className="divide-y divide-[#EEF2F6]">
              {activePersonaEval.issues.map((issue, idx) => {
                const sev = SEVERITY_META[issue.severity] || SEVERITY_META.medium;
                const evMeta = issue.evidenceType ? EVIDENCE_TYPE_META[issue.evidenceType] : null;
                return (
                  <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-semibold ${sev.text}`}>{sev.label}</span>
                      <span aria-hidden="true" className="text-[#D0D5DD]">·</span>
                      <span className="font-semibold text-[#111827]">{issue.title}</span>
                      {evMeta && (
                        <>
                          <span aria-hidden="true" className="text-[#D0D5DD]">·</span>
                          <span className={`font-medium ${evMeta.color}`}>{evMeta.label}</span>
                        </>
                      )}
                    </div>
                    {issue.evidenceQuote && (
                      <div className={`rounded-md px-3 py-1.5 text-[11px] text-[#344054] ${evMeta?.bg || 'bg-[#F8FAFC]'}`}>
                        证据锚点：「{issue.evidenceQuote}」
                      </div>
                    )}
                    <p className="text-[#475467]">分析依据：{issue.evidence}</p>
                    <p className="text-[#111827]">建议：{issue.suggestion}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Multi-turn Live Debrief Interview Panel */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#1D4ED8]" />
            <div>
              <h3 className="text-sm font-semibold text-[#111827]">向 AI 玩家分身追问复盘</h3>
              <p className="text-xs text-[#667085]">
                验证改版方案：例如「如果把首充弹窗改成常驻图标，你会愿意多玩几天吗？」
              </p>
            </div>
          </div>

          <select
            value={chatPersonaId}
            onChange={(e) => {
              setChatPersonaId(e.target.value);
              setChatError('');
            }}
            className="px-3 py-1.5 text-xs font-medium border border-[#D0D5DD] rounded-lg bg-white text-[#111827]"
          >
            {reportData.personaEvaluations.map((pe) => (
              <option key={pe.personaId} value={pe.personaId}>
                采访：{pe.personaName}（{pe.archetype}）
              </option>
            ))}
          </select>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E4E7EC] rounded-lg p-4 space-y-3 min-h-[140px] max-h-[300px] overflow-y-auto">
          {activeChatHistory.length === 0 ? (
            <div className="space-y-2.5 text-xs text-[#667085]">
              <p>选择上方任意已参与测试的分身，开始一对一用研追问：</p>
              <div className="flex flex-wrap gap-2">
                {[
                  '哪个瞬间最让你想直接卸载？',
                  '如果去掉强制引导改为可跳过，你的评分会怎么变？',
                  '你愿意为这个游戏的哪类内容掏钱？',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setQuestion(prompt)}
                    className="px-2.5 py-1.5 bg-white border border-[#D0D5DD] hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded-md text-[#344054] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            activeChatHistory.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-white border border-[#E4E7EC] text-[#111827]'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))
          )}
          {chatLoading && (
            <div className="flex items-center gap-2 text-xs text-[#667085]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>分身正在回想刚才的游玩经历...</span>
            </div>
          )}
        </div>

        {chatError && (
          <p className="text-xs text-[#B91C1C]">{chatError}</p>
        )}

        <form onSubmit={handleAskDebrief} className="flex gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="输入你的追问或想测试的改版方案..."
            className="flex-1 px-3.5 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
          />
          <button
            type="submit"
            disabled={chatLoading || !question.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>发送</span>
          </button>
        </form>
      </section>
    </div>
  );
}
