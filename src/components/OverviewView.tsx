import { useState } from 'react';
import { ArrowRight, Plus, FileText, Users, SlidersHorizontal } from 'lucide-react';
import type { AppView, CalibrationRecord, EvaluationReport, PlayerPersona } from '../types';
import { CONFIDENCE_LABELS, HERO_STUDIO_IMAGE, SCENARIO_TEMPLATES } from '../data/defaultPersonas';

interface OverviewViewProps {
  personas: PlayerPersona[];
  reports: EvaluationReport[];
  calibrations: CalibrationRecord[];
  isSignedIn: boolean;
  onNavigate: (view: AppView) => void;
  onSelectReport: (reportId: string) => void;
  onLaunchTemplate: (templateIdx: number) => void;
  onSignIn: () => void;
}

export function OverviewView({
  personas,
  reports,
  calibrations,
  isSignedIn,
  onNavigate,
  onSelectReport,
  onLaunchTemplate,
  onSignIn,
}: OverviewViewProps) {
  const [heroError, setHeroError] = useState(false);

  const avgConfidence =
    reports.length > 0
      ? Math.round(reports.reduce((acc, r) => acc + r.confidenceScore, 0) / reports.length)
      : null;

  const mae =
    calibrations.length > 0
      ? (
          calibrations.reduce((acc, c) => acc + Math.abs(c.aiScore - c.humanScore), 0) /
          calibrations.length
        ).toFixed(1)
      : null;

  return (
    <div className="space-y-8">
      {/* Studio intro banner (2-column balanced split) */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 lg:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#475467]">
              真实玩家 AI 分身实验室
            </p>
            <h2 className="text-2xl lg:text-[28px] font-semibold tracking-tight text-[#111827] leading-snug max-w-xl">
              在上线真人灰度测之前，用高仿真玩家分身先跑通核心问题
            </h2>
            <p className="text-sm text-[#475467] leading-relaxed max-w-[60ch]">
              为每类核心受众配置操作熟练度、耐心阈值、阅读习惯与付费敏感度，多视角并行推演并输出带置信度声明、情绪波动曲线与盲测校准基准的决策报告。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>发起新评测</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('personas')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#111827] bg-white hover:bg-[#F2F4F7] border border-[#D0D5DD] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>管理 AI 分身</span>
            </button>
            {!isSignedIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="text-sm font-medium text-[#1D4ED8] hover:underline px-2 py-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                登录同步云端记录
              </button>
            )}
          </div>
        </div>
        <div className="lg:col-span-5 relative min-h-[200px] bg-[#EEF2F6]">
          {!heroError ? (
            <img
              src={HERO_STUDIO_IMAGE}
              alt="真感评测用研工作室"
              referrerPolicy="no-referrer"
              onError={() => setHeroError(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-8 text-sm text-[#475467]">
              PlaySense 游戏用研评测中心
            </div>
          )}
        </div>
      </section>

      {/* Full-width 4-column summary metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#667085] mb-2">
            <span>可用玩家分身</span>
            <Users className="w-4 h-4 text-[#98A2B3]" />
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#111827]">
            {personas.length}
          </div>
          <p className="text-xs text-[#667085] mt-1">含 5 位内置真实原型</p>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#667085] mb-2">
            <span>已完成评测报告</span>
            <FileText className="w-4 h-4 text-[#98A2B3]" />
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#111827]">
            {reports.length}
          </div>
          <p className="text-xs text-[#667085] mt-1">{isSignedIn ? '已同步至云端库' : '当前仅保存在本地'}</p>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#667085] mb-2">
            <span>报告平均置信度</span>
            <span className="text-xs font-mono text-[#98A2B3]">%</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#111827]">
            {avgConfidence !== null ? `${avgConfidence}%` : '—'}
          </div>
          <p className="text-xs text-[#667085] mt-1">基于真实多视角交叉计算</p>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#667085] mb-2">
            <span>真人盲测偏差 MAE</span>
            <SlidersHorizontal className="w-4 h-4 text-[#98A2B3]" />
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#111827]">
            {mae !== null ? `${mae} 分` : '—'}
          </div>
          <p className="text-xs text-[#667085] mt-1">
            {calibrations.length > 0 ? `基于 ${calibrations.length} 条校准样本` : '待录入真人对比分'}
          </p>
        </div>
      </section>

      {/* Quick launch real simulation templates */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-[#111827]">体验虚构示例模板（或点击「新建评测」检索任意真实游戏）</h3>
            <p className="text-xs text-[#667085] mt-0.5">
              以下 3 个模板为演示流程用的虚构场景，可在评测室直接输入任意真实游戏名联网抓取公开信息
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SCENARIO_TEMPLATES.map((tpl, idx) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => onLaunchTemplate(idx)}
              className="text-left bg-white border border-[#E4E7EC] hover:border-[#1D4ED8]/50 rounded-xl p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
            >
              <div className="space-y-2">
                <div className="text-xs text-[#667085]">
                  {tpl.genre}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {tpl.stage}
                </div>
                <div className="text-sm font-semibold text-[#111827] group-hover:text-[#1D4ED8] transition-colors">
                  {tpl.label}
                </div>
                <p className="text-xs text-[#475467] leading-relaxed line-clamp-3">
                  {tpl.scenarioDescription}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs font-medium text-[#1D4ED8]">
                <span>载入并评测</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent reports table */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#111827]">最近评测报告</h3>
          {reports.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              查看全部
            </button>
          )}
        </div>

        {reports.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#111827]">尚未生成任何评测报告</p>
            <p className="text-xs text-[#667085] mt-1 mb-4 max-w-md mx-auto">
              您可以先点击上方任一预设场景，或填写自家游戏的新手引导与关卡截图，由 AI 玩家分身即时推演并出具完整报告。
            </p>
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>开始首次评测</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] text-xs font-medium text-[#667085] bg-[#F9FAFB]">
                  <th className="text-left px-6 py-3">游戏名称</th>
                  <th className="text-left px-4 py-3">品类与阶段</th>
                  <th className="text-right px-4 py-3">参与分身</th>
                  <th className="text-right px-4 py-3">综合评分</th>
                  <th className="text-left px-4 py-3">置信度</th>
                  <th className="text-right px-6 py-3">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                {reports.slice(0, 6).map((report) => {
                  const conf = CONFIDENCE_LABELS[report.confidenceLevel] || CONFIDENCE_LABELS.medium;
                  return (
                    <tr
                      key={report.id}
                      onClick={() => onSelectReport(report.id)}
                      className="hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                    >
                      <td className="px-6 py-3.5 font-medium text-[#111827] whitespace-nowrap">
                        {report.gameTitle}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#475467] whitespace-nowrap">
                        {report.genre} · {report.stage}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-xs text-[#475467]">
                        {report.personaCount} 人
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums font-medium text-[#111827]">
                        {report.overallScore}
                      </td>
                      <td className="px-4 py-3.5 text-xs whitespace-nowrap" style={{ color: conf.color }}>
                        {conf.label} · {report.confidenceScore}%
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <span className="text-xs font-medium text-[#1D4ED8]">查看报告</span>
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
