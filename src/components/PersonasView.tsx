import React, { useState } from 'react';
import { Copy, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { PlayerPersona, ReadingHabit, SpendingStyle } from '../types';
import { Avatar } from './Avatar';
import { READING_HABIT_TEXT, SPENDING_STYLE_TEXT } from '../data/defaultPersonas';

interface PersonasViewProps {
  personas: PlayerPersona[];
  onSavePersona: (persona: PlayerPersona) => Promise<void>;
  onDeletePersona: (id: string) => Promise<void>;
  isSignedIn: boolean;
}

const EMPTY_FORM: Omit<PlayerPersona, 'id'> = {
  name: '',
  archetype: '',
  summary: '',
  avatarUrl: '',
  ageGroup: '22–28 岁',
  playFrequency: '每天 1 小时',
  skillLevel: 6,
  patienceMinutes: 10,
  frustrationSensitivity: 5,
  readingHabit: 'skim',
  spendingStyle: 'light',
  explorationDrive: 6,
  socialReliance: 5,
  coreHabits: '',
  painTriggers: '',
};

export function PersonasView({
  personas,
  onSavePersona,
  onDeletePersona,
  isSignedIn,
}: PersonasViewProps) {
  const [spendingFilter, setSpendingFilter] = useState<'all' | SpendingStyle>('all');
  const [editing, setEditing] = useState<PlayerPersona | null>(null);
  const [form, setForm] = useState<Omit<PlayerPersona, 'id'>>(EMPTY_FORM);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const filtered =
    spendingFilter === 'all'
      ? personas
      : personas.filter((p) => p.spendingStyle === spendingFilter);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setShowModal(true);
  };

  const openClone = (persona: PlayerPersona) => {
    setEditing(null);
    setForm({
      ...persona,
      isPreset: false,
      name: `${persona.name}（副本）`.slice(0, 60),
    });
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (persona: PlayerPersona) => {
    setEditing(persona);
    setForm({
      name: persona.name,
      archetype: persona.archetype,
      summary: persona.summary,
      avatarUrl: persona.avatarUrl,
      ageGroup: persona.ageGroup,
      playFrequency: persona.playFrequency,
      skillLevel: persona.skillLevel,
      patienceMinutes: persona.patienceMinutes,
      frustrationSensitivity: persona.frustrationSensitivity,
      readingHabit: persona.readingHabit,
      spendingStyle: persona.spendingStyle,
      explorationDrive: persona.explorationDrive,
      socialReliance: persona.socialReliance,
      coreHabits: persona.coreHabits,
      painTriggers: persona.painTriggers,
    });
    setFormError('');
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.archetype.trim() || !form.summary.trim()) {
      setFormError('请填写分身姓名、玩家类型和人物简介。');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await onSavePersona({
        ...form,
        id: editing ? editing.id : '',
        isPreset: false,
        name: form.name.trim().slice(0, 60),
        archetype: form.archetype.trim().slice(0, 60),
        summary: form.summary.trim().slice(0, 300),
        ageGroup: form.ageGroup.trim().slice(0, 30) || '22–28 岁',
        playFrequency: form.playFrequency.trim().slice(0, 60) || '每周 5 小时',
        coreHabits: form.coreHabits.trim().slice(0, 600),
        painTriggers: form.painTriggers.trim().slice(0, 400),
      });
      setShowModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '保存分身失败，请重试。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#EEF2F6] rounded-lg overflow-x-auto">
          {(
            [
              ['all', '全部'],
              ['f2p', '零氪党'],
              ['light', '微氪党'],
              ['mid', '中氪玩家'],
              ['whale', '重氪玩家'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setSpendingFilter(val)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                spendingFilter === val
                  ? 'bg-white text-[#111827] shadow-sm'
                  : 'text-[#475467] hover:text-[#111827]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>新建自定义分身</span>
        </button>
      </div>

      {!isSignedIn && (
        <p className="text-xs text-[#475467] bg-white border border-[#E4E7EC] rounded-lg px-4 py-2.5">
          提示：当前未登录账号，自定义分身将暂存于当前浏览器本地；登录 Google 账号后可永久保存至云端并跨设备同步。
        </p>
      )}

      {/* Personas Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((persona) => (
          <article
            key={persona.id}
            className="bg-white border border-[#E4E7EC] rounded-xl p-5 flex flex-col justify-between gap-5"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={persona.avatarUrl} name={persona.name} size="lg" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#111827] truncate">
                      {persona.name}
                    </h3>
                    <p className="text-xs text-[#475467] truncate mt-0.5">
                      {persona.archetype}
                    </p>
                    <p className="text-[11px] text-[#667085] mt-0.5">
                      {SPENDING_STYLE_TEXT[persona.spendingStyle]} · {READING_HABIT_TEXT[persona.readingHabit]}
                      {persona.isPreset ? ' · 内置原型' : ' · 自定义'}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#475467] leading-relaxed">{persona.summary}</p>

              {/* Trait bars */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs pt-2 border-t border-[#EEF2F6]">
                <div>
                  <div className="flex justify-between text-[#667085] mb-1">
                    <span>操作熟练</span>
                    <span className="font-mono tabular-nums text-[#111827]">{persona.skillLevel}/10</span>
                  </div>
                  <div className="h-1.5 bg-[#EEF2F6] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1D4ED8] rounded-full"
                      style={{ width: `${persona.skillLevel * 10}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[#667085] mb-1">
                    <span>挫败敏感</span>
                    <span className="font-mono tabular-nums text-[#111827]">{persona.frustrationSensitivity}/10</span>
                  </div>
                  <div className="h-1.5 bg-[#EEF2F6] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#B45309] rounded-full"
                      style={{ width: `${persona.frustrationSensitivity * 10}%` }}
                    />
                  </div>
                </div>
                <div className="col-span-2 flex items-center justify-between text-[#667085] pt-1">
                  <span>耐心流失阈值</span>
                  <span className="font-mono tabular-nums text-[#111827] font-medium">
                    约 {persona.patienceMinutes} 分钟
                  </span>
                </div>
              </div>

              {persona.painTriggers && (
                <div className="text-xs text-[#475467] leading-relaxed pt-2 border-t border-[#EEF2F6]">
                  <span className="text-[#667085] font-medium">核心雷点：</span>
                  {persona.painTriggers}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EEF2F6]">
              <button
                type="button"
                onClick={() => openClone(persona)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#475467] hover:text-[#111827] hover:bg-[#F2F4F7] rounded-md transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>克隆微调</span>
              </button>
              {!persona.isPreset && (
                <>
                  <button
                    type="button"
                    onClick={() => openEdit(persona)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#475467] hover:text-[#111827] hover:bg-[#F2F4F7] rounded-md transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>编辑</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePersona(persona.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>删除</span>
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Create/Edit Persona Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#111827]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E4E7EC] rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#111827]">
                {editing ? '编辑自定义玩家分身' : '创建真实玩家 AI 分身'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 text-[#667085] hover:text-[#111827] rounded-md cursor-pointer"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
              {formError && (
                <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#344054]">分身姓名 *</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="例如：阿凯"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#344054]">玩家类型 *</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={form.archetype}
                    onChange={(e) => setForm({ ...form, archetype: e.target.value })}
                    placeholder="例如：老牌 MMORPG 团长"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#344054]">人物画像简介 *</span>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="描述ta平时玩什么游戏、最在意什么体验..."
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#344054]">阅读引导习惯</span>
                  <select
                    value={form.readingHabit}
                    onChange={(e) => setForm({ ...form, readingHabit: e.target.value as ReadingHabit })}
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                  >
                    <option value="skip">极速跳过派（不读长弹窗）</option>
                    <option value="skim">略读扫视派（只扫关键词）</option>
                    <option value="thorough">细读考据派（精读文案规则）</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#344054]">付费倾向</span>
                  <select
                    value={form.spendingStyle}
                    onChange={(e) => setForm({ ...form, spendingStyle: e.target.value as SpendingStyle })}
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                  >
                    <option value="f2p">零氪党</option>
                    <option value="light">微氪理性</option>
                    <option value="mid">中氪体验</option>
                    <option value="whale">重氪收藏</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EEF2F6]">
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#344054]">操作熟练度</span>
                    <span className="font-mono tabular-nums text-[#1D4ED8]">{form.skillLevel}/10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={form.skillLevel}
                    onChange={(e) => setForm({ ...form, skillLevel: Number(e.target.value) })}
                    className="w-full accent-[#1D4ED8]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#344054]">挫败敏感度</span>
                    <span className="font-mono tabular-nums text-[#B45309]">{form.frustrationSensitivity}/10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={form.frustrationSensitivity}
                    onChange={(e) => setForm({ ...form, frustrationSensitivity: Number(e.target.value) })}
                    className="w-full accent-[#B45309]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#344054]">耐心流失临界时间</span>
                    <span className="font-mono tabular-nums text-[#111827]">{form.patienceMinutes} 分钟</span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={60}
                    value={form.patienceMinutes}
                    onChange={(e) => setForm({ ...form, patienceMinutes: Number(e.target.value) })}
                    className="w-full accent-[#1D4ED8]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#344054]">社交依赖度</span>
                    <span className="font-mono tabular-nums text-[#111827]">{form.socialReliance}/10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={form.socialReliance}
                    onChange={(e) => setForm({ ...form, socialReliance: Number(e.target.value) })}
                    className="w-full accent-[#1D4ED8]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#344054]">典型操作习惯</span>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={form.coreHabits}
                  onChange={(e) => setForm({ ...form, coreHabits: e.target.value })}
                  placeholder="例如：习惯一进战斗先按闪避测试无敌帧，很少打开图鉴..."
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#344054]">核心雷点 / 劝退触发器</span>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={form.painTriggers}
                  onChange={(e) => setForm({ ...form, painTriggers: e.target.value })}
                  placeholder="例如：强制弹窗引导、无保底抽卡、字体太小..."
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                />
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#EEF2F6]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#475467] hover:text-[#111827] hover:bg-[#F2F4F7] rounded-lg cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {saving ? '保存中...' : '保存分身'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
