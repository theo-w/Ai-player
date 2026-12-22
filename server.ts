import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: '12mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const PRIMARY_MODEL = 'gemini-helium';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRateLimitError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return status === 429 || raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429');
}

async function runInteractionWithFallback(params: {
  input: unknown;
  system_instruction?: string;
  tools?: Array<{ type: 'google_search' }>;
  response_format?: Record<string, unknown>;
  thinkingLevel?: 'low' | 'minimal' | 'medium';
}): Promise<Awaited<ReturnType<typeof ai.interactions.create>> & { output_text?: string; steps?: Array<{ type?: string; content?: Array<{ type?: string; annotations?: Array<{ type?: string; url?: string; title?: string }> }> }> }> {
  const models = [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown;

  for (let mIdx = 0; mIdx < models.length; mIdx++) {
    const model = models[mIdx];
    const effectiveThinking =
      model === FALLBACK_MODEL ? 'minimal' : params.thinkingLevel || 'low';

    // Up to 2 attempts per model for transient RPM bursts
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const req: Record<string, unknown> = {
          model,
          input: params.input,
          generation_config: { thinking_level: effectiveThinking },
          store: false,
          stream: false,
        };
        if (params.system_instruction) req.system_instruction = params.system_instruction;
        if (params.tools) req.tools = params.tools;
        if (params.response_format) req.response_format = params.response_format;

        const res = await ai.interactions.create(req as unknown as Parameters<typeof ai.interactions.create>[0]);
        return res as Awaited<ReturnType<typeof ai.interactions.create>> & {
          output_text?: string;
          steps?: Array<{ type?: string; content?: Array<{ type?: string; annotations?: Array<{ type?: string; url?: string; title?: string }> }> }>;
        };
      } catch (err) {
        lastError = err;
        if (isRateLimitError(err)) {
          if (attempt === 0 && mIdx === 0) {
            await sleep(1800);
            continue;
          }
          // Try next model on persistent 429
          break;
        }
        throw err;
      }
    }
  }

  throw lastError;
}

interface PersonaInput {
  id: string;
  name: string;
  archetype: string;
  summary: string;
  ageGroup: string;
  playFrequency: string;
  skillLevel: number;
  patienceMinutes: number;
  frustrationSensitivity: number;
  readingHabit: 'skip' | 'skim' | 'thorough';
  spendingStyle: 'f2p' | 'light' | 'mid' | 'whale';
  explorationDrive: number;
  socialReliance: number;
  coreHabits: string;
  painTriggers: string;
}

interface ScreenshotInput {
  mimeType: string;
  data: string; // raw base64 without data: prefix
  name?: string;
}

interface GroundedSource {
  url: string;
  title?: string;
}

interface EvaluateBody {
  gameTitle: string;
  genre: string;
  platform: string;
  monetization: string;
  stage: string;
  scenarioDescription: string;
  personas: PersonaInput[];
  screenshots?: ScreenshotInput[];
  sources?: GroundedSource[];
}

function readingLabel(habit: string): string {
  if (habit === 'skip') return '极速跳过派（几乎不读长文本弹窗，直接凭直觉点按钮）';
  if (habit === 'thorough') return '细读考据派（会认真阅读剧情、技能说明与提示文案）';
  return '略读扫视派（只扫关键词、高亮数值和按钮图标）';
}

function spendingLabel(style: string): string {
  if (style === 'f2p') return '纯粹零氪（极度反感逼氪与付费弹窗）';
  if (style === 'light') return '微氪理性（仅愿为高性价比月卡/6元首充付费）';
  if (style === 'mid') return '中氪体验（关注养成效率与战令/角色抽卡ROI）';
  return '重氪收藏（重视稀缺体验、强度上限与社交荣誉）';
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API 密钥校验未通过，请在 Settings > Secrets 面板检查您的 GEMINI_API_KEY 配置。',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: `模型调用配额已达上限或触发限流（已自动重试并尝试切换轻量模型），请稍后重试或在 Settings > Secrets 面板切换付费计费密钥。详情：${raw.slice(0, 120)}`,
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: '服务端尚未检测到 GEMINI_API_KEY 环境变量，请在 Settings > Secrets 面板完成配置。',
    };
  }
  return {
    status: 500,
    message: `AI 评测引擎调用失败：${raw.slice(0, 260)}`,
  };
}

function sanitizeJsonString(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  }
  return trimmed;
}

function clampScore(value: unknown, fallback = 60): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

const PERSONA_EVAL_SCHEMA = {
  type: 'object',
  properties: {
    overallScore: { type: 'number', description: '0-100综合评分，须严格符合该玩家人格标准，禁止客套虚高' },
    wouldContinuePlaying: { type: 'boolean', description: '在当前测试场景结束后是否愿意继续游玩' },
    predictedRetention: { type: 'string', description: '次日留存判断，例如：高概率留存 / 观望犹豫 / 大概率流失' },
    churnPointMinute: { type: 'number', description: '若存在明显流失风险，预计在第几分钟离开；若无明显流失风险可填 -1' },
    firstImpression: { type: 'string', description: '以该玩家第一人称给出的直白初体验评价（80-140字）' },
    monetizationReaction: { type: 'string', description: '对该游戏当前商业化/弹窗/数值卡点的真实心理反应与付费意愿分析' },
    uiVisualObservation: { type: 'string', description: '结合截图（如有）或场景信息指出的界面可读性、层级、按钮密度或视觉引导问题' },
    dimensionScores: {
      type: 'object',
      properties: {
        onboarding: { type: 'number' },
        coreLoop: { type: 'number' },
        controlsFeedback: { type: 'number' },
        uiReadability: { type: 'number' },
        retentionDrive: { type: 'number' },
        monetizationFairness: { type: 'number' },
      },
      required: [
        'onboarding',
        'coreLoop',
        'controlsFeedback',
        'uiReadability',
        'retentionDrive',
        'monetizationFairness',
      ],
    },
    timeline: {
      type: 'array',
      description: '5到6个按游戏推进时间排列的真实行为与心理节点',
      items: {
        type: 'object',
        properties: {
          minute: { type: 'number' },
          stageLabel: { type: 'string', description: '简洁阶段名，例如：首次进服/新手引导' },
          action: { type: 'string', description: '玩家的具体操作习惯与动作' },
          innerThought: { type: 'string', description: '贴合角色人设的第一人称内心独白（自然口语，拒绝假大空）' },
          emotionState: { type: 'string', enum: ['engaged', 'curious', 'confused', 'frustrated', 'delighted', 'bored'] },
          flowScore: { type: 'number', description: '0-100 当前心流投入度' },
          frustrationScore: { type: 'number', description: '0-100 当前挫败/烦躁值' },
          spendingImpulse: { type: 'number', description: '0-100 当前付费冲动值' },
          frictionFlag: { type: 'boolean', description: '该节点是否触发了显著体验摩擦或流失隐患' },
        },
        required: [
          'minute',
          'stageLabel',
          'action',
          'innerThought',
          'emotionState',
          'flowScore',
          'frustrationScore',
          'spendingImpulse',
          'frictionFlag',
        ],
      },
    },
    issues: {
      type: 'array',
      description: '该玩家发现的 2 到 4 个具体问题',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['critical', 'high', 'medium', 'suggestion'] },
          title: { type: 'string' },
          evidence: { type: 'string', description: '具体触发场景、操作阻力或视觉依据' },
          suggestion: { type: 'string', description: '可落地的修改建议（明确指向策划/UI/数值）' },
        },
        required: ['severity', 'title', 'evidence', 'suggestion'],
      },
    },
  },
  required: [
    'overallScore',
    'wouldContinuePlaying',
    'predictedRetention',
    'churnPointMinute',
    'firstImpression',
    'monetizationReaction',
    'uiVisualObservation',
    'dimensionScores',
    'timeline',
    'issues',
  ],
};

const SYNTHESIS_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: { type: 'string', description: '面向游戏制作人与发行负责人的高密度总结（140-220字），直接点出核心优势、最致命流失点和最急迫修改优先级' },
    confidenceLevel: { type: 'string', enum: ['high', 'medium', 'low'] },
    confidenceScore: { type: 'number', description: '0-100，基于输入场景完整性、是否附带截图、分身视角多样性进行的诚实置信度评估' },
    confidenceNotes: {
      type: 'array',
      description: '3条关于本次评测置信度依据的说明',
      items: { type: 'string' },
    },
    blindSpots: {
      type: 'array',
      description: '3到4条 AI 分身无法完全替代真人实测的盲区提示（例如物理震动与帧率手感、长期社交生态、真实付费冲动等），提升对厂商的可信度',
      items: { type: 'string' },
    },
    strengths: {
      type: 'array',
      description: '3条跨分身达成共识的核心亮点',
      items: { type: 'string' },
    },
    consensusIssues: {
      type: 'array',
      description: '3到5条按优先级排序的共性/高危问题汇总',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['critical', 'high', 'medium', 'suggestion'] },
          title: { type: 'string' },
          affectedPersonas: { type: 'array', items: { type: 'string' } },
          rootCause: { type: 'string' },
          actionItem: { type: 'string' },
          ownerRole: { type: 'string', description: '负责角色，如：系统策划 / UI设计 / 数值策划 / 剧情策划' },
        },
        required: ['severity', 'title', 'affectedPersonas', 'rootCause', 'actionItem', 'ownerRole'],
      },
    },
    recommendedActions: {
      type: 'array',
      description: '分阶段落地路线图（P0 紧急阻断 / P1 留存优化 / P2 体验打磨）',
      items: {
        type: 'object',
        properties: {
          priority: { type: 'string', enum: ['P0', 'P1', 'P2'] },
          action: { type: 'string' },
          expectedImpact: { type: 'string' },
          verifyWithHumans: { type: 'string', description: '建议配合真人灰度测验证的具体指标' },
        },
        required: ['priority', 'action', 'expectedImpact', 'verifyWithHumans'],
      },
    },
  },
  required: [
    'executiveSummary',
    'confidenceLevel',
    'confidenceScore',
    'confidenceNotes',
    'blindSpots',
    'strengths',
    'consensusIssues',
    'recommendedActions',
  ],
};

function buildPersonaPrompt(body: EvaluateBody, persona: PersonaInput, hasScreenshots: boolean): string {
  return [
    `请完全进入以下真实玩家 AI 分身的角色，模拟你在该游戏测试场景中的真实操作习惯、认知负荷、微情绪波动和心理反应。`,
    ``,
    `【玩家分身档案】`,
    `- 姓名：${persona.name}（${persona.archetype}）`,
    `- 年龄段 / 游戏频次：${persona.ageGroup} · ${persona.playFrequency}`,
    `- 人物简介：${persona.summary}`,
    `- 操作熟练度：${persona.skillLevel}/10`,
    `- 耐心阈值：约 ${persona.patienceMinutes} 分钟（超出且无正反馈则强烈倾向离开）`,
    `- 挫败敏感度：${persona.frustrationSensitivity}/10`,
    `- 阅读习惯：${readingLabel(persona.readingHabit)}`,
    `- 付费倾向：${spendingLabel(persona.spendingStyle)}`,
    `- 探索欲：${persona.explorationDrive}/10 · 社交依赖：${persona.socialReliance}/10`,
    `- 典型操作习惯：${persona.coreHabits}`,
    `- 核心雷点/劝退触发器：${persona.painTriggers}`,
    ``,
    `【待测游戏信息】`,
    `- 游戏名称：${body.gameTitle}`,
    `- 游戏品类：${body.genre}`,
    `- 目标平台：${body.platform}`,
    `- 商业化模式：${body.monetization}`,
    `- 开发阶段：${body.stage}`,
    `- 测试场景与玩法描述：\n${body.scenarioDescription}`,
    hasScreenshots
      ? `- 附带视觉素材：已提供真实游戏/UI截图，请务必结合画面布局、文字字号、视觉焦点、按钮密度与信息层级给出具体观察，不要凭空编造画面里不存在的 UI 元素。`
      : `- 附带视觉素材：未提供截图，请仅基于文字描述推演，并在 uiVisualObservation 中坦诚说明缺乏实机画面可能带来的局限。`,
    ``,
    `【严格评估纪律】`,
    `1. 禁止当老好人！如果该游戏的设计触碰了你的雷点或不符合你的操作习惯，请果断打低分并指出流失分钟点。`,
    `2. 内心独白（innerThought）必须像真人在和朋友吐槽或玩游戏时的真实想法，具体到场景、操作和情绪。`,
    `3. 评分须拉开维度区分度，反映不同玩家群体的真实差异。`,
    `4. 全部内容使用简体中文输出，严格符合 JSON schema。`,
  ].join('\n');
}

const GAME_LOOKUP_SCHEMA = {
  type: 'object',
  properties: {
    found: { type: 'boolean', description: '是否检索到了该真实游戏的可靠公开信息' },
    gameTitle: { type: 'string', description: '规范的游戏名称（中文常用名）' },
    genre: { type: 'string', description: '核心游戏品类，<= 30字' },
    platform: { type: 'string', description: '主要发售/上线平台，例如：PC / PS5 / 移动端 iOS & Android' },
    monetization: { type: 'string', description: '真实商业化模式，例如：买断制 / 免费游玩 + 抽卡与月卡' },
    stage: { type: 'string', description: '当前状态，例如：已公测上线 / Steam EA / 首测阶段' },
    scenarioDescription: {
      type: 'string',
      description:
        '供 AI 玩家分身试玩评测的 260-480 字真实场景脚本：客观总结真实的新手期前 15-30 分钟流程、核心玩法循环、操作与界面特征，以及社区真实反馈的高频亮点与典型槽点/痛点（严禁编造具体不存在的数值或虚构弹窗）。',
    },
    note: { type: 'string', description: '简短补充说明（如未查到或同名游戏提示）' },
  },
  required: [
    'found',
    'gameTitle',
    'genre',
    'platform',
    'monetization',
    'stage',
    'scenarioDescription',
    'note',
  ],
};

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.post('/api/lookup-game', async (req, res) => {
  try {
    const rawQuery = String(req.body?.query || '').trim().slice(0, 100);
    if (!rawQuery) {
      res.status(400).json({ error: '请输入要检索的真实游戏名称。' });
      return;
    }

    // Step 1: Google Search grounded retrieval (with retry & lite fallback)
    const searchInteraction = await runInteractionWithFallback({
      input: [
        `请通过联网搜索核实真实游戏「${rawQuery}」的公开信息：`,
        `1. 规范游戏名称、开发/发行商与当前上线或测试状态；`,
        `2. 核心品类、上线平台与真实商业化模式（买断制/免费内购/抽卡/通行证等）；`,
        `3. 核心玩法循环与新玩家前 15–30 分钟的实际体验流程、操作门槛与 UI 复杂度；`,
        `4. 玩家社区（TapTap、Steam、B站、Reddit 等）真实高频好评点与常见槽点/流失原因。`,
        `请保持客观严谨，如果确实没有找到这款游戏，请明确说明未找到。`,
      ].join('\n'),
      tools: [{ type: 'google_search' }],
      thinkingLevel: 'low',
    });

    // Extract deduplicated url_citation annotations
    const sourceMap = new Map<string, GroundedSource>();
    for (const step of searchInteraction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && !sourceMap.has(ann.url)) {
                sourceMap.set(ann.url, { url: ann.url, title: ann.title });
              }
            }
          }
        }
      }
    }
    const sources = Array.from(sourceMap.values()).slice(0, 6);
    const searchSummary = searchInteraction.output_text?.trim() || '';

    // Brief pacing gap to reduce burst RPM throttling
    await sleep(600);

    // Step 2: Normalize grounded findings into exact structured form fields
    const normalizeInteraction = await runInteractionWithFallback({
      input: [
        `用户搜索的游戏关键词：「${rawQuery}」`,
        `以下是刚刚通过联网检索获得的资料摘要：`,
        searchSummary || '（未检索到有效文本摘要）',
        ``,
        `请严格基于上述检索资料，提炼并填入目标 JSON 字段。严禁凭空捏造资料中未提及的具体价格、弹窗或虚构剧情。全部使用简体中文。`,
      ].join('\n'),
      system_instruction: '你是严谨的游戏行业资料整理研究员，只提炼可被检索结果支撑的事实。',
      thinkingLevel: 'low',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: GAME_LOOKUP_SCHEMA,
      },
    });

    const parsed = JSON.parse(sanitizeJsonString(normalizeInteraction.output_text || '{}'));
    res.json({
      found: Boolean(parsed.found),
      gameTitle: String(parsed.gameTitle || rawQuery).slice(0, 100),
      genre: String(parsed.genre || '').slice(0, 60),
      platform: String(parsed.platform || '').slice(0, 60),
      monetization: String(parsed.monetization || '').slice(0, 60),
      stage: String(parsed.stage || '').slice(0, 60),
      scenarioDescription: String(parsed.scenarioDescription || '').slice(0, 2000),
      note: String(parsed.note || ''),
      sources,
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/evaluate-stream', async (req, res) => {
  const body = req.body as Partial<EvaluateBody>;
  if (!body.gameTitle?.trim() || !body.scenarioDescription?.trim() || !Array.isArray(body.personas) || body.personas.length === 0) {
    res.status(400).json({ error: '请填写完整的游戏名称、测试场景描述，并至少选择 1 名 AI 玩家分身。' });
    return;
  }

  if (body.personas.length > 5) {
    res.status(400).json({ error: '单次评测最多支持 5 名 AI 玩家分身并行推演。' });
    return;
  }

  const cleanBody: EvaluateBody = {
    gameTitle: String(body.gameTitle).trim().slice(0, 100),
    genre: String(body.genre || '动作/RPG').trim().slice(0, 60),
    platform: String(body.platform || '移动端 / iOS & Android').trim().slice(0, 60),
    monetization: String(body.monetization || '免费游玩 + 内购').trim().slice(0, 60),
    stage: String(body.stage || '核心玩法原型 / 首测').trim().slice(0, 60),
    scenarioDescription: String(body.scenarioDescription).trim().slice(0, 2000),
    personas: body.personas,
    screenshots: Array.isArray(body.screenshots) ? body.screenshots.slice(0, 3) : [],
    sources: Array.isArray(body.sources)
      ? body.sources
          .filter((s) => s && typeof s.url === 'string' && /^https?:\/\//i.test(s.url))
          .slice(0, 6)
          .map((s) => ({ url: s.url, title: s.title ? String(s.title).slice(0, 120) : undefined }))
      : [],
  };

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const validScreenshots = (cleanBody.screenshots || []).filter(
      (s) => s && typeof s.data === 'string' && s.data.length > 0 && typeof s.mimeType === 'string' && s.mimeType.startsWith('image/')
    );
    const hasScreenshots = validScreenshots.length > 0;

    sendEvent('init', {
      totalPersonas: cleanBody.personas.length,
      hasScreenshots,
      screenshotCount: validScreenshots.length,
    });

    const personaEvaluations: Array<Record<string, unknown>> = [];

    // Run personas sequentially with gentle pacing to avoid free-tier RPM bursts
    for (let i = 0; i < cleanBody.personas.length; i++) {
      const persona = cleanBody.personas[i];
      if (i > 0) await sleep(900);

      sendEvent('persona_start', {
        personaId: persona.id,
        name: persona.name,
        archetype: persona.archetype,
      });

      const textPrompt = buildPersonaPrompt(cleanBody, persona, hasScreenshots);
      const inputContent = hasScreenshots
        ? [
            ...validScreenshots.map((shot) => ({
              type: 'image' as const,
              mime_type: shot.mimeType,
              data: shot.data,
            })),
            { type: 'text' as const, text: textPrompt },
          ]
        : textPrompt;

      const interaction = await runInteractionWithFallback({
        input: inputContent,
        system_instruction:
          '你是高仿真游戏玩家认知与行为模拟器。你的目标不是写出泛泛而谈的公关评价，而是严格忠实于给定玩家的操作习惯、阅读习惯、耐心阈值与付费心理，输出可被游戏厂商用于定位问题和决策的真实测试反馈。禁止客套和编造不存在的画面元素。',
        thinkingLevel: 'low',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: PERSONA_EVAL_SCHEMA,
        },
      });

      const rawJson = sanitizeJsonString(interaction.output_text || '{}');
      const parsed = JSON.parse(rawJson);

      const enriched = {
        personaId: persona.id,
        personaName: persona.name,
        archetype: persona.archetype,
        spendingStyle: persona.spendingStyle,
        readingHabit: persona.readingHabit,
        skillLevel: persona.skillLevel,
        patienceMinutes: persona.patienceMinutes,
        overallScore: clampScore(parsed.overallScore, 60),
        wouldContinuePlaying: Boolean(parsed.wouldContinuePlaying),
        predictedRetention: String(parsed.predictedRetention || '待观察'),
        churnPointMinute: typeof parsed.churnPointMinute === 'number' ? parsed.churnPointMinute : -1,
        firstImpression: String(parsed.firstImpression || ''),
        monetizationReaction: String(parsed.monetizationReaction || ''),
        uiVisualObservation: String(parsed.uiVisualObservation || ''),
        dimensionScores: {
          onboarding: clampScore(parsed.dimensionScores?.onboarding, 60),
          coreLoop: clampScore(parsed.dimensionScores?.coreLoop, 60),
          controlsFeedback: clampScore(parsed.dimensionScores?.controlsFeedback, 60),
          uiReadability: clampScore(parsed.dimensionScores?.uiReadability, 60),
          retentionDrive: clampScore(parsed.dimensionScores?.retentionDrive, 60),
          monetizationFairness: clampScore(parsed.dimensionScores?.monetizationFairness, 60),
        },
        timeline: Array.isArray(parsed.timeline) ? parsed.timeline : [],
        issues: Array.isArray(parsed.issues) ? parsed.issues : [],
      };

      personaEvaluations.push(enriched);

      sendEvent('persona_done', {
        personaId: persona.id,
        personaName: persona.name,
        overallScore: enriched.overallScore,
        wouldContinuePlaying: enriched.wouldContinuePlaying,
        predictedRetention: enriched.predictedRetention,
        churnPointMinute: enriched.churnPointMinute,
        firstImpression: enriched.firstImpression,
        issueCount: enriched.issues.length,
      });
    }

    // Preserve user-selected persona order
    const orderMap = new Map(cleanBody.personas.map((p, idx) => [p.id, idx]));
    personaEvaluations.sort(
      (a, b) => (orderMap.get(String(a.personaId)) ?? 99) - (orderMap.get(String(b.personaId)) ?? 99)
    );

    sendEvent('synthesizing', { count: personaEvaluations.length });

    // Compute mathematical mean scores across personas (deterministic & transparent)
    const count = personaEvaluations.length;
    const avgOf = (getter: (item: Record<string, unknown>) => number) =>
      Math.round(personaEvaluations.reduce((sum, item) => sum + getter(item), 0) / count);

    const overallScore = avgOf((p) => Number(p.overallScore) || 0);
    const dimensionScores = {
      onboarding: avgOf((p) => Number((p.dimensionScores as Record<string, number>).onboarding) || 0),
      coreLoop: avgOf((p) => Number((p.dimensionScores as Record<string, number>).coreLoop) || 0),
      controlsFeedback: avgOf((p) => Number((p.dimensionScores as Record<string, number>).controlsFeedback) || 0),
      uiReadability: avgOf((p) => Number((p.dimensionScores as Record<string, number>).uiReadability) || 0),
      retentionDrive: avgOf((p) => Number((p.dimensionScores as Record<string, number>).retentionDrive) || 0),
      monetizationFairness: avgOf((p) => Number((p.dimensionScores as Record<string, number>).monetizationFairness) || 0),
    };

    const synthesisPrompt = [
      `你是游戏发行与用研首席分析师。请基于以下 ${count} 名不同类型 AI 玩家分身对《${cleanBody.gameTitle}》的独立评测结果，生成面向厂商决策层的交叉验证报告。`,
      ``,
      `【待测信息元数据】`,
      `- 品类 / 平台：${cleanBody.genre} / ${cleanBody.platform}`,
      `- 商业化模式 / 阶段：${cleanBody.monetization} / ${cleanBody.stage}`,
      `- 是否包含实机截图：${hasScreenshots ? `是（${validScreenshots.length}张）` : '否（仅文字描述，置信度应适当下调并在 blindSpots 中坦诚披露）'}`,
      `- 场景描述字数：${cleanBody.scenarioDescription.length} 字`,
      `- 量化均分（由系统数学计算）：综合 ${overallScore}/100，新手引导 ${dimensionScores.onboarding}，核心循环 ${dimensionScores.coreLoop}，操作反馈 ${dimensionScores.controlsFeedback}，UI可读性 ${dimensionScores.uiReadability}，留存驱动 ${dimensionScores.retentionDrive}，付费合理性 ${dimensionScores.monetizationFairness}`,
      ``,
      `【各分身独立评测数据】`,
      JSON.stringify(
        personaEvaluations.map((p) => ({
          name: p.personaName,
          archetype: p.archetype,
          overallScore: p.overallScore,
          wouldContinuePlaying: p.wouldContinuePlaying,
          churnPointMinute: p.churnPointMinute,
          firstImpression: p.firstImpression,
          issues: p.issues,
        })),
        null,
        2
      ),
      ``,
      `请给出严格诚实的置信度评估：若没有附带截图或只有 1 名分身，confidenceScore 应偏保守（45-68）；若附带截图且有多名分身交叉验证（>=3人）且场景详实，confidenceScore 可在 75-89 之间，绝不虚标 99% 置信度。全部使用简体中文。`,
    ].join('\n');

    await sleep(600);
    const synthesisInteraction = await runInteractionWithFallback({
      input: synthesisPrompt,
      system_instruction:
        '你是严谨的游戏用户研究总监，强调证据归因、跨样本交叉验证与诚实披露 AI 推演边界，帮助厂商降低误判成本。',
      thinkingLevel: 'low',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SYNTHESIS_SCHEMA,
      },
    });

    const synthesis = JSON.parse(sanitizeJsonString(synthesisInteraction.output_text || '{}'));
    const confidenceScore = clampScore(synthesis.confidenceScore, hasScreenshots ? 76 : 61);
    const confidenceLevel: 'high' | 'medium' | 'low' =
      synthesis.confidenceLevel === 'high' || synthesis.confidenceLevel === 'medium' || synthesis.confidenceLevel === 'low'
        ? synthesis.confidenceLevel
        : confidenceScore >= 75
          ? 'high'
          : confidenceScore >= 55
            ? 'medium'
            : 'low';

    const finalPayload = {
      gameTitle: cleanBody.gameTitle,
      genre: cleanBody.genre,
      platform: cleanBody.platform,
      monetization: cleanBody.monetization,
      stage: cleanBody.stage,
      scenarioDescription: cleanBody.scenarioDescription,
      overallScore,
      confidenceLevel,
      confidenceScore,
      personaCount: count,
      reportData: {
        executiveSummary: String(synthesis.executiveSummary || ''),
        hasScreenshots,
        screenshotCount: validScreenshots.length,
        dimensionScores,
        confidenceNotes: Array.isArray(synthesis.confidenceNotes) ? synthesis.confidenceNotes : [],
        blindSpots: Array.isArray(synthesis.blindSpots) ? synthesis.blindSpots : [],
        strengths: Array.isArray(synthesis.strengths) ? synthesis.strengths : [],
        consensusIssues: Array.isArray(synthesis.consensusIssues) ? synthesis.consensusIssues : [],
        recommendedActions: Array.isArray(synthesis.recommendedActions) ? synthesis.recommendedActions : [],
        personaEvaluations,
        ...(cleanBody.sources && cleanBody.sources.length > 0 ? { sources: cleanBody.sources } : {}),
      },
    };

    sendEvent('complete', finalPayload);
    res.end();
  } catch (err) {
    const info = extractGeminiError(err);
    sendEvent('error', { status: info.status, message: info.message });
    res.end();
  }
});

app.post('/api/debrief', async (req, res) => {
  try {
    const {
      gameTitle,
      scenarioDescription,
      persona,
      personaEvaluation,
      history,
      question,
    } = req.body as {
      gameTitle: string;
      scenarioDescription: string;
      persona: {
        name: string;
        archetype: string;
        summary?: string;
        coreHabits?: string;
        painTriggers?: string;
        spendingStyle?: string;
        readingHabit?: string;
      };
      personaEvaluation: Record<string, unknown>;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      question: string;
    };

    if (!question?.trim() || !persona?.name) {
      res.status(400).json({ error: '请输入要向分身追问的问题。' });
      return;
    }

    const systemInstruction = [
      `你刚刚以真实玩家分身「${persona.name}」（${persona.archetype}）的身份完整体验了游戏《${gameTitle}》。`,
      persona.summary ? `你的个人背景：${persona.summary}` : '',
      persona.coreHabits ? `你的操作习惯：${persona.coreHabits}` : '',
      persona.painTriggers ? `你的雷点：${persona.painTriggers}` : '',
      `游戏测试场景：\n${String(scenarioDescription || '').slice(0, 1200)}`,
      `你刚才出具的个人评测记录：\n${JSON.stringify({
        overallScore: personaEvaluation?.overallScore,
        wouldContinuePlaying: personaEvaluation?.wouldContinuePlaying,
        churnPointMinute: personaEvaluation?.churnPointMinute,
        firstImpression: personaEvaluation?.firstImpression,
        monetizationReaction: personaEvaluation?.monetizationReaction,
        issues: personaEvaluation?.issues,
      })}`,
      `现在游戏制作人/策划正在向你进行一对一深度访谈。请始终保持「${persona.name}」的真实玩家口吻与心理逻辑回答：直白、具体、接地气、敢于说真话；若策划提出的改动方案真正缓解了你的痛点，请说明你会因此改变多少预期；若仍未解决核心问题，也请坦诚指出。回复控制在 200 字以内，不要使用客服腔或列出一堆机械套话。`,
    ]
      .filter(Boolean)
      .join('\n');

    const safeHistory = Array.isArray(history) ? history.slice(-10) : [];
    const input =
      safeHistory.length === 0
        ? question.trim()
        : [
            ...safeHistory.map((turn) =>
              turn.role === 'user'
                ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: turn.text }] }
                : { type: 'model_output' as const, content: [{ type: 'text' as const, text: turn.text }] }
            ),
            { type: 'user_input' as const, content: [{ type: 'text' as const, text: question.trim() }] },
          ];

    const interaction = await runInteractionWithFallback({
      input,
      system_instruction: systemInstruction,
      thinkingLevel: 'low',
    });

    res.json({
      reply: interaction.output_text?.trim() || '抱歉，我刚才走神了，能再具体说说你想调整哪个部分吗？',
    });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PlaySense server listening on http://localhost:${PORT}`);
  });
}

startServer();
