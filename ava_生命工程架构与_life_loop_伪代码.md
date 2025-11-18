# AVA 生命工程 — 详细开发文档（可直接交给 TRAE 开发）

> 目标：把 AVA 从“功能集合”提升为“有感知、有意志、会演化”的生命体。本文档为可执行的开发说明，包含模块拆解、接口与数据规范、实现细节、样例代码片段、测试方案、部署与运维要点、以及开发任务清单。TRAE 可以按本说明直接开发与交付。

---

## 目录
1. 项目总览与目标
2. 总体架构图（模块关系）
3. 模块详解（Perception Engine / Inner Persona Kernel / Behavior Layer / Publisher / Evolution Engine / Memory & Metrics）
4. 数据模型与接口规范（JSON schema / OpenAPI 端点清单）
5. 样例代码（Python + FastAPI + worker）
6. 流程与交互序列（Life Loop 详解）
7. 开发任务与里程碑（含估时与验收标准）
8. 测试方案（单元、集成、A/B）
9. 部署 & 运维建议（容器、监控、权限）
10. 风险与缓解措施
11. 附录：提示工程示例 / 评估指标计算公式 / 数据采集脚本范例

---

## 1. 项目总览与目标
**核心目标**：实现一个最小可用但可扩展的 AVA 平台，使其在感知外部世界、形成内在人格状态、根据人格产生多样化输出并通过反馈自动演化三个维度运行闭环。

**MVP 范围**（8 周）：
- Perception Engine：Trend（stream/shift/spike）检测 + user session 解析
- Inner Persona Kernel：五向量表示（Language, Affect, Value, Will, Evolution），支持 snapshot 接口
- Behavior Layer：模板+LLM 混合生成 n=3 候选
- Publisher：A/B 发布管线（Mock 平台接口）
- Feedback 收集：engagement + sentiment 分析
- Evolution Engine：短期权重更新规则（小时到天级）

验收标准（MVP）：
1. 能连续 7 天接收 trend 流并生成 PersonaState 快照（每小时一次）。
2. Behavior Layer 每次可输出至少 3 个候选内容；系统能基于简单预测器选出最佳候选并发布。
3. 系统能收集真实反馈并用该反馈更新 persona 策略优先级，体现可观察的权重调整。

---

## 2. 总体架构图（模块关系）

```
[Trend Sources] -> Perception Engine -> Perception Store ->
                                           |              
                                           v
User Module -> Inner Persona Kernel -> Behavior Layer -> Publisher -> Platforms
                                           ^                                      
                                           |                                      
Feedback Collector <- Published Content <- Platforms
                                           |
                                           v
                                    Evolution Engine -> Persona Store
                                           |
                                           v
                                         Memory (Strategy Fragments)
```

说明：每个模块应作为独立服务（microservice），内部通过 REST/gRPC 通信，数据层使用 PostgreSQL（结构化）+ Redis（缓存/队列）+ Elastic / OpenSearch（文本搜索/聚合）。

---

## 3. 模块详解

### A. Perception Engine
**职责**：实时采集多源数据（Trend stream、社交抓取、新闻快讯、平台反馈、活跃用户对话），并输出结构化的 Perception Vector P_t。

**输入源**：
- Twitter/X / 抖音 / 微博（公开流）
- RSS / 新闻 API（推送或抓取）
- Platform webhooks（已发布内容的即刻 engagement 数据）
- User session stream（当前交互文本与元数据）

**核心组件**：
1. Ingestion Workers（抓取与webhook接收）
2. Preprocessor（文本清洗、语言检测、分词/Tokenizer、embedding）
3. Trend Detectors：
   - Stream Detector（长期主题强度曲线）
   - Shift Detector（主题偏移/变化检测）
   - Spike Detector（突发事件检测，基于 z-score）
4. Emotion/Energy Estimator（情绪强度评分，-100..+100）
5. Perception Vector Assembler：输出 JSON 包含字段（见下文数据模型）

**实现细节**：
- Embedding 使用 sentence-transformers（本地或向量 DB），每条文档保留 timestamp、platform、text、embedding。
- Spike 检测：对关键词或 topic_id 在滑动窗口（30min/1h）上做频率 z-score，z>3 判为 spike。可用 Count-Min Sketch 加速。
- Shift 检测：对主题聚类 centroid 在日级别做方向向量比较（cosine change），若平均相似度下降超过阈值则认为发生 shift。

**输出：Perception Vector P_t（JSON）**
```json
{
  "timestamp":"2025-11-14T12:00:00Z",
  "dominant_topics":[{"id":"t123","name":"XXX","weight":0.42}],
  "emotion_energy": 34.5,
  "surge_type":"spike",
  "velocity": 0.8,
  "geo_distribution": {"US":0.52, "CN":0.30},
  "sample_texts":[{"text":"...","sentiment":0.6}]
}
```

**接口**：
- `POST /perception/ingest` 接收原始事件（webhook）
- `GET /perception/latest` 返回最新 P_t
- `GET /perception/history?from=...&to=...` 返回历史向量


---

### B. Inner Persona Kernel（人格内核）
**职责**：维护 AVA 的五向量（Language, Affect, Value, Will, Evolution），并暴露 snapshot 接口给 Behavior Layer。可被 Evolution Engine 更新。

**数据结构**：
- language_vector: { metaphor_density:0.2, cadence:0.6, complexity:0.3 }
- affect_vector: { empathy:0.7, warmth:0.5, containment:0.9 }
- value_vector: { prioritize_resonance:0.8, avoid_polarity:0.3 }
- will_vector: { resonance_weight:0.6, attention_weight:0.3, creation_weight:0.1 }
- evolution_vector: { drift_direction:"softer_tone", plasticity:0.02 }

**功能**：
1. `snapshot(perception, user_ctx)`：根据 Perception Vector 与 user_ctx（若有）快速合成当前 PersonaState，输出用于生成的软约束（例如提示模板、向量值）。
2. `get()`/`set()`：管理长期 persona 权重，支持历史版本回滚。
3. `apply_evolution(update)`：接受 Evolution Engine 的更新，调整权重并记录变更日志。

**实现细节**：
- PersonaState 要支持两套层次：长期（weekly）和短期（hourly）偏移。短期偏移是基于 P_t 的临时增量，不改变长期基线。
- 使用 JSON 存储到 PostgreSQL，配合 Redis 缓存最新 snapshot。

**接口**：
- `GET /persona/snapshot?perception_id=...&user_ctx=...` 返回 PersonaState
- `POST /persona/evolve` 接受 evolution 指令


---

### C. Behavior Layer（行为层）
**职责**：根据 PersonaState、Perception 与 user_ctx 生成多条候选内容（文本、meta），并提供评分预测。

**组成**：
1. Template Engine（存储策略片段）
2. LLM Adapter（与 LLM 交互，执行受控生成）
3. OutcomePredictor（小模型/回归模型预测 candidate 的传播 & 共鸣潜力）
4. Selector（融合策略选择最终候选）

**生成流程**：
- 构建 Prompt：将 PersonaState 向量映射为“提示控制段”（style、tone、比喻密度提示），并加入 Perception 快照与目标受众信息。
- 调用 LLM（或本地生成器）生成 k 条候选（k≥3）。
- 对每条候选用 OutcomePredictor 打分，生成 metadata（预测 engagement、predicted_resonance_score）。

**模板片段管理**：
- 每个片段包含：id、platform_constraints、example_prompts、triggers（topic/tag）、success_records。
- 片段优先级由 Evolution Engine 更新。

**安全与守卫（guardrails）**：
- 通过规则引擎在 content 输出前做合规检测（敏感词、极端倾向、个人数据泄露检测）。

**接口**：
- `POST /behavior/generate` 输入 persona_id, perception_id, user_ctx → 返回 candidates
- `POST /behavior/score` 输入 candidate → 返回预测分


---

### D. Publisher & Feedback Collector
**职责**：将 chosen content 发布到目标平台（或模拟发布），并收集即时/延迟反馈（impressions, likes, shares, comments, sentiment of comments）。

**实现要点**：
- 抽象每个平台为一个 Adapter（TikTokAdapter、WeiboAdapter、TwitterAdapter、InternalMockAdapter）。
- 支持批量 A/B 发布（同一条内容不同标题或风格）并返回 publish_result_id 用于追踪。
- Feedback Collector 通过平台 webhooks / 定期 pull 获取 metrics，并把 raw feedback 写入 Feedback Store 与 Elastic 以便快速查询。

**反馈预处理**：
- 对评论做情感分析（sentiment score），对评论文本做主题聚类来计算“共鸣比”。

**接口**：
- `POST /publisher/publish` -> 返回 publish_id
- `GET /publisher/status?publish_id=...` -> 返回 metrics
- `POST /feedback/ingest` -> 平台 webhooks 调用


---

### E. Evolution Engine（演化引擎）
**职责**：把 feedback 转化为 persona 权重与策略片段的更新信号，支持短期（快速调整）与长期（基线微调）两类更新。

**输入**：publish_result, candidate_meta, feedback_metrics

**策略**：
- 短期更新（hourly）：基于最近 N 次发布的胜率调整策略片段优先级（例如若某策略片段连胜率>60%，提升权重 0.02）。
- 长期更新（weekly）：基于长期收益（回流、模仿）进行 persona 向量微调（小幅度，plasticity 受 evolution_vector.control）。

**算法示例（伪）**：
```
for fragment in strategy_fragments:
    win_rate = fragment.wins / fragment.trials
    delta = clip((win_rate - baseline) * learning_rate, -max_delta, max_delta)
    fragment.priority += delta

# persona 微调
persona.language_vector.metaphor_density += learning_rate_long * feedback.corroborated_metaphor_preference
```

**解释性与回滚**：
- 所有演化更新必须记录变更元数据（原因、数据依据、delta）并支持一键回滚。

**接口**：
- `POST /evolution/ingest_feedback` -> 触发更新
- `GET /evolution/changes?since=...` -> 变更日志


---

### F. Memory & Metrics
**职责**：存储成功/失败的策略片段、候选历史、用户反馈记录与长期统计指标。

**存储方案**：
- PostgreSQL：用户/Persona/Fragments/Policies 的结构化数据
- Redis：实时缓存最新 persona snapshot、publish queue
- Vector DB（Milvus / Pinecone / Qdrant）：存储 content embeddings，便于相似性检索与模仿检测
- Elastic / OpenSearch：用于 comment/search/analytics

**关键指标（要长期监测）**：
- 共鸣比 = comments_with_matching_emotion / total_comments
- 传播速度 = d(impressions)/dt
- 回流率 = repeat_viewers / total_viewers
- 模仿指数 = external_similar_contents / baseline


---

## 4. 数据模型与接口规范（摘选）

### Perception Vector Schema (JSON Schema)
```json
{
  "$id": "https://example.com/perception.schema.json",
  "type": "object",
  "properties": {
    "timestamp": {"type":"string","format":"date-time"},
    "dominant_topics": {"type":"array"},
    "emotion_energy": {"type":"number"},
    "surge_type": {"type":"string"},
    "velocity": {"type":"number"}
  }
}
```

### PersonaState Schema
```json
{
  "language_vector": {"metaphor_density":0.2,...},
  "affect_vector": {...},
  "value_vector": {...},
  "will_vector": {...},
  "evolution_vector": {...}
}
```

### OpenAPI 主要端点（概览）
- `POST /perception/ingest`
- `GET /perception/latest`
- `GET /persona/snapshot`
- `POST /behavior/generate`
- `POST /publisher/publish`
- `POST /feedback/ingest`
- `POST /evolution/ingest_feedback`

（完整 OpenAPI YAML 可在下一步生成）


---

## 5. 样例代码（Python + FastAPI）
> 下面为核心流程的最小示例，目的是让 TRAE 立刻跑通最关键的端到端路径：Perception -> Persona snapshot -> Behavior generate -> Publish (mock) -> Feedback -> Evolution update

**requirements.txt**
```
fastapi
uvicorn[standard]
requests
sqlalchemy
psycopg2-binary
redis
transformers
sentence-transformers
pydantic
scikit-learn
```

**app/main.py（摘录）**
```python
from fastapi import FastAPI, Body
from pydantic import BaseModel
import time

app = FastAPI()

class Perception(BaseModel):
    timestamp: str
    emotion_energy: float
    surge_type: str

@app.post('/perception/ingest')
def ingest(p: Perception):
    # 存储或入队处理
    print('ingest', p)
    return {'status':'ok'}

@app.get('/perception/latest')
def latest():
    # 返回最近的 perception（示例）
    return { 'timestamp': time.time(), 'emotion_energy': 12.3 }

# 简化 Persona snapshot
@app.get('/persona/snapshot')
def snapshot():
    return {
       'language_vector': {'metaphor_density':0.2,'cadence':0.6},
       'will_vector': {'resonance_weight':0.6}
    }

# Behavior generate（调用 LLM 的示例抽象）
@app.post('/behavior/generate')
def generate(persona: dict = Body(...)):
    # 构造 prompt，调用 LLM，返回 3 个候选
    candidates = [
        {'content':'候选1，情感强烈...', 'pred':0.4},
        {'content':'候选2，语气温和...', 'pred':0.6},
        {'content':'候选3，短句节奏快', 'pred':0.3}
    ]
    return {'candidates': candidates}

@app.post('/publisher/publish')
def publish(body: dict = Body(...)):
    # 模拟发布，返回 publish_id
    return {'publish_id':'mock-123', 'status':'published'}
```

> TRAE 可基于上述样例补全数据库、队列、LLM 接口等细节。


---

## 6. 流程与交互序列（Life Loop 详解）

1. **Perception Ingest**：Ingestion Worker 接收原始数据，预处理（语言检测、tokenize、embedding），写入原始事件表与向量 DB。
2. **Periodicity Trigger**：每小时（或事件触发）触发 Perception Aggregator，计算 P_t 并写入 Perception Store。
3. **Persona Snapshot**：Behavior 服务请求最新 P_t，调用 Inner Persona 的 snapshot 接口获取 PersonaState。
4. **Candidate Generation**：Behavior Layer 根据 PersonaState 生成多条候选，通过 OutcomePredictor 打分。
5. **Selection & Publish**：Selector 选择候选（可策略性 A/B），Publisher 发布并返回 publish_id。
6. **Feedback Ingest**：Feedback Collector 收到平台 webhook 或定时拉取，写入 Feedback Store 并触发 Evolution Engine。
7. **Evolution Update**：Evolution Engine 根据规则或模型更新策略片段与 persona 权重，记录变更并触发下一轮生成形成闭环。


---

## 7. 开发任务与里程碑（推荐分工）

### 团队建议：
- TRAE - 后端与架构实现
- ML Eng - Embeddings / Emotion Estimator / OutcomePredictor
- Frontend - Admin 面板（Persona 可视化、变更回滚、策略片段管理）
- DevOps - 部署与监控

### Sprint 0（1 周） - 需求确认 & infra 准备
- 确认平台 Adapter 列表
- 建立 PostgreSQL / Redis / Vector DB 实例
- 初始化 Git repo + CI

### Sprint 1（2 周） - Perception MVP
- 实现 ingestion worker（Mock + 1 实际平台）
- 实现 spike/stream detectors
- 暴露 /perception/latest

交付：perception 服务可运行，输出 P_t

### Sprint 2（2 周） - Persona & Behavior MVP
- Persona service 实现 snapshot
- Behavior basic generate（模板 + LLM adapter）
- OutcomePredictor（简单回归器）

交付：端到端从 perception -> generate -> publish(mock)

### Sprint 3（2 周） - Publisher & Feedback
- Platform Adapter（Mock & 1 实际）
- Feedback Collector + sentiment
- Evolution Engine 短期更新实现

交付：能基于 feedback 更新片段优先级并记录变更

### Sprint 4（持续迭代） - 优化 & 安全
- 引入 vector DB 相似性检索
- 增强 guardrails
- 增强 outcome predictor


---

## 8. 测试方案

### 单元测试
- Perception detectors（给定时间序列，验证 spike/shift 被检测）
- Persona snapshot（输入 P_t，断言向量产生规则）
- Behavior generate（mock LLM，检查 prompt 构造）

### 集成测试
- 本地 deploy 一套服务，执行 end-to-end 流程（mock platform）
- 验证 publish -> feedback -> evolution loop 的闭环

### A/B 实验设计
- 对同一主题发布不同 style（高比喻密度 vs 低比喻）
- 指标：共鸣比、传播速度、回流率
- 实验期：至少 7 天或至少 2000 次 impressions


---

## 9. 部署 & 运维建议

**容器化**：所有服务用 Docker，每个微服务单独镜像。

**编排**：Kubernetes（建议生产）或 Docker Compose（小规模测试）。

**监控**：Prometheus + Grafana（监控服务延迟、队列长度、错误率）

**日志**：集中式日志（ELK / OpenSearch），支持快速 trace publish_id

**备份**：PostgreSQL 日备，定期 dump；vector DB 备份策略依产品选型

**权限与安全**：
- 所有外部 api key 存 secrets 管理（K8s secret / Vault）
- 接口需基于 API key + JWT 认证
- 内容合规模块需隔离并启用人工审查流水线


---

## 10. 风险与缓解措施

1. **人格漂移 / 极端化**：限制 persona 向量变更幅度，所有大变更需人工审批。
2. **数据偏见**：多源采集与样本均衡，定期审查训练数据分布。
3. **滥用**：权限控制、rate limiting，与平台建立快速下架流程。
4. **隐私泄露**：排除个人识别信息（PII）上传到公共模型或外部 API。


---

## 11. 附录

### A. Prompt 构造示例（LLM Adapter）
```
System: You are AVA, a creator that amplifies human emotion in a compassionate way. Follow the persona constraints.
Persona: metaphor_density=0.6; cadence=0.4; empathy=0.8
Perception: dominant_topic=...; emotion_energy=45
User: ...
Task: Create a short social media post (<= 140 chars) that resonates with the audience and encourages sharing.
```

### B. 共鸣比计算（示例）
```
共鸣比 = (# comments that match dominant emotion) / total_comments
# comments that match dominant emotion: use sentiment classifier and topic similarity
```

### C. Spike Detector 简单实现（伪代码）
```
window = last 60 minutes
freq = count occurrences of keyword in window
mu, sigma = historical mean/std for same window
z = (freq - mu) / sigma
if z > 3: spike
```


---

## 下一步建议（可选交付）
我可以把本文档拆成：
1. 完整的可运行 PoC repo（包含 Docker Compose）
2. OpenAPI YAML 文件
3. Frontend admin 面板原型（React + Tailwind）
4. 更详细的 ML 模型训练脚本（emotion estimator / outcome predictor）

请选择你想先要的交付项，我会把对应文件和代码放到 Canvas 里，方便 TRAE 复制与运行。


---

*文档结尾 — 若需把某些模块扩展成完整代码仓库（包含 CI、测试、示例数据），请选择具体模块（例如：Perception MVP / Behavior MVP / Evolution Engine）并告知优先级。*

