import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CalibrationRecord, DimensionScores, EvaluationReport } from '../types';
import { DIMENSION_LABELS } from '../data/defaultPersonas';

interface CalibrationViewProps {
  reports: EvaluationReport[];
  calibrations: CalibrationRecord[];
  onAddCalibration: (record: Omit<CalibrationRecord, 'id' | 'createdAt'>) => Promise<void>;
  onDeleteCalibration: (id: string) => Promise<void>;
  isSignedIn: boolean;
}

const VERDICT_META = {
  aligned: { label: '高度吻合', color: 'text-[#15803D]' },
  overestimated: { label: 'AI 偏高估', color: 'text-[#B45309]' },
  underestimated: { label: 'AI 偏低估', color: 'text-[#1D4ED8]' },
  pending: { label: '待复核', color: 'text-[#667085]' },
};

export function CalibrationView({
  reports,
  calibrations,
  onAddCalibration,
  onDeleteCalibration,
  isSignedIn,
}: CalibrationViewProps) {
  const [reportId, setReportId] = useState(reports[0]?.id || '');
  const [dimension, setDimension] = useState<keyof DimensionScores>('onboarding');
  const [humanScore, setHumanScore] = useState(65);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const activeReport = reports.find((r) => r.id === reportId) || reports[0];

  const mae =
    calibrations.length > 0
      ? (
          calibrations.reduce((sum, c) => sum + Math.abs(c.aiScore - c.humanScore), 0) /
          calibrations.length
        ).toFixed(1)
      : '—';

  const alignedCount = calibrations.filter((c) => c.verdict === 'aligned').length;
  const alignedRate =
    calibrations.length > 0 ? `${Math.round((alignedCount / calibrations.length) * 100)}%` : '—';

  const avgBias =
    calibrations.length > 0
      ? (
          calibrations.reduce((sum, c) => sum + (c.aiScore - c.humanScore), 0) /
          calibrations.length
        ).toFixed(1)
      : '—';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReport) {
      setError('请先生成至少一份 AI 评测报告，再录入真人盲测对照分数。');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const aiScore = activeReport.reportData.dimensionScores[dimension];
      const diff = aiScore - humanScore;
      const verdict =
        Math.abs(diff) <= 8 ? 'aligned' : diff > 8 ? 'overestimated' : 'underestimated';
      await onAddCalibration({
        reportId: activeReport.id,
        gameTitle: activeReport.gameTitle,
        dimension: DIMENSION_LABELS[dimension],
        aiScore,
        humanScore,
        verdict,
        notes: notes.trim().slice(0, 600),
      });
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存校准记录失败。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <p className="text-xs text-[#667085]">平均绝对误差（MAE）</p>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#111827] mt-1">
            {mae === '—' ? '—' : `${mae} 分`}
          </div>
          <p className="text-xs text-[#667085] mt-1">越接近 0 代表分身越贴近真实玩家</p>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <p className="text-xs text-[#667085]">±8 分内吻合率</p>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#15803D] mt-1">
            {alignedRate}
          </div>
          <p className="text-xs text-[#667085] mt-1">已录入 {calibrations.length} 条盲测对照</p>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <p className="text-xs text-[#667085]">系统性偏差方向</p>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#111827] mt-1">
            {avgBias === '—' ? '—' : `${Number(avgBias) > 0 ? '+' : ''}${avgBias}`}
          </div>
          <p className="text-xs text-[#667085] mt-1">正值为 AI 偏乐观，负值为 AI 偏严苛</p>
        </div>
      </div>

      {!isSignedIn && (
        <p className="text-xs text-[#475467] bg-white border border-[#E4E7EC] rounded-lg px-4 py-2.5">
          当前未登录，校准记录暂存于本地浏览器。登录 Google 账号后可永久沉淀团队专属的 AI-真人校准基准。
        </p>
      )}

      {/* Add Calibration Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4"
      >
        <div>
          <h3 className="text-sm font-semibold text-[#111827]">录入小规模真人盲测对照分</h3>
          <p className="text-xs text-[#667085] mt-0.5">
            每次仅需抽样 5–10 名真人玩家打分对比，即可持续量化 AI 分身在自家品类中的预测可信度
          </p>
        </div>

        {error && (
          <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <label className="md:col-span-3 block space-y-1.5">
            <span className="text-xs font-medium text-[#344054]">对应报告</span>
            <select
              value={activeReport?.id || ''}
              onChange={(e) => setReportId(e.target.value)}
              disabled={reports.length === 0}
              className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg bg-white disabled:bg-[#F2F4F7]"
            >
              {reports.length === 0 ? (
                <option value="">暂无评测报告</option>
              ) : (
                reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.gameTitle}（均分 {r.overallScore}）
                  </option>
                ))
              )}
            </select>
          </label>
          <label className="md:col-span-3 block space-y-1.5">
            <span className="text-xs font-medium text-[#344054]">对比维度</span>
            <select
              value={dimension}
              onChange={(e) => setDimension(e.target.value as keyof DimensionScores)}
              className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg bg-white"
            >
              {(Object.keys(DIMENSION_LABELS) as Array<keyof DimensionScores>).map((k) => (
                <option key={k} value={k}>
                  {DIMENSION_LABELS[k]}
                  {activeReport ? `（AI ${activeReport.reportData.dimensionScores[k]}）` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="md:col-span-2 block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-[#344054]">真人实得分</span>
              <span className="font-mono tabular-nums text-[#1D4ED8]">{humanScore}</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={humanScore}
              onChange={(e) => setHumanScore(Number(e.target.value))}
              className="w-full accent-[#1D4ED8] my-2"
            />
          </label>
          <label className="md:col-span-3 block space-y-1.5">
            <span className="text-xs font-medium text-[#344054]">差异备注</span>
            <input
              type="text"
              maxLength={600}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="偏差原因观察..."
              className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
            />
          </label>
          <div className="md:col-span-1">
            <button
              type="submit"
              disabled={saving || reports.length === 0}
              className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>

      {/* Calibration Records Table */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h3 className="text-sm font-semibold text-[#111827]">历史校准对照记录</h3>
        </div>
        {calibrations.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-[#667085]">
            暂无校准记录。在真实灰度测试后回填对比分数，这里将自动追踪 AI 偏差走势。
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F9FAFB] text-[#667085] font-medium">
                  <th className="text-left px-6 py-3">游戏</th>
                  <th className="text-left px-4 py-3">维度</th>
                  <th className="text-right px-4 py-3">AI 预估</th>
                  <th className="text-right px-4 py-3">真人实测</th>
                  <th className="text-right px-4 py-3">差值</th>
                  <th className="text-left px-4 py-3">判定</th>
                  <th className="text-left px-4 py-3">备注</th>
                  <th className="text-right px-6 py-3">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                {calibrations.map((rec) => {
                  const diff = rec.aiScore - rec.humanScore;
                  const meta = VERDICT_META[rec.verdict] || VERDICT_META.pending;
                  return (
                    <tr key={rec.id}>
                      <td className="px-6 py-3.5 font-medium text-[#111827] whitespace-nowrap">
                        {rec.gameTitle}
                      </td>
                      <td className="px-4 py-3.5 text-[#475467] whitespace-nowrap">
                        {rec.dimension}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#111827]">
                        {rec.aiScore}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#1D4ED8] font-medium">
                        {rec.humanScore}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#475467]">
                        {diff > 0 ? `+${diff}` : diff}
                      </td>
                      <td className={`px-4 py-3.5 font-medium whitespace-nowrap ${meta.color}`}>
                        {meta.label}
                      </td>
                      <td className="px-4 py-3.5 text-[#475467] max-w-xs truncate">
                        {rec.notes || '—'}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteCalibration(rec.id)}
                          aria-label="删除记录"
                          className="p-1 text-[#98A2B3] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
