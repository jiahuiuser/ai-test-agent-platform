// AI-Agent-OS 已发现的 Bug 详情映射（用于生成 GitLab Issue）

// 将历史 P0/P1/P2 映射为 GitLab 的「严重程度 + 优先级」双维度。
// severityLabel/priorityLabel 用于前端展示与提交 labels（与 GitLab 项目真实 label 严格对齐）。
export const BUG_GRADE_MAP = {
  P0: { severityLabel: '致命', priorityLabel: '高' },
  P1: { severityLabel: '严重', priorityLabel: '中' },
  P2: { severityLabel: '一般', priorityLabel: '低' }
};
// GitLab 提交用 labels：bug + 严重程度 + 优先级
// 例: ['bug', '严重', '优先级：中']
export const BUG_SEVERITY_LABEL_ORDER = ['致命', '严重', '一般'];
export const BUG_PRIORITY_LABEL_ORDER = ['高', '中', '低'];
export const GITLAB_BUG_LABEL = 'bug';

export function bugGrade(sev) {
  return BUG_GRADE_MAP[sev] || { severityLabel: '一般', priorityLabel: '中' };
}
export function bugLabels(sev) {
  const g = bugGrade(sev);
  return [`${GITLAB_BUG_LABEL}`, `${g.severityLabel}`, `优先级：${g.priorityLabel}`];
}

export const BUG_DETAIL_MAP_PART1 = {
  'BUG-GPU-BUSY-500': {
    title: '[BUG] GPU busy 接口返回 500 内部错误', severity: 'P0', module: 'GPU 切片管理',
    endpoint: 'GET /api/v1/gpu-slices/{gpu_index}/busy',
    sourceFile: 'app/api/v1/gpu_slices.py - busy() 缺少边界检查与异常捕获',
    sourceHint: 'GPU 索引越界或 gpu 对象未初始化时，未捕获异常直接冒泡到 500。',
    steps: ['使用管理员账号 admin/aoni301189 登录 AI-Agent-OS 平台', '调用 GET /api/v1/gpu-slices/0/busy 携带 Bearer Token', '观察返回状态码', '分别尝试 gpu_index=0/1/999，均返回 500 Internal Server Error'],
    expected: '返回 200 + {"busy": true/false}；不存在的 GPU 索引返回 404',
    actual: '所有 gpu_index 参数均返回 500 Internal Server Error',
    impact: 'GPU 切片管理页无法判断 GPU 是否繁忙，核心功能不可用',
    screenshot: '接口测试面板显示: HTTP 500 GET /api/v1/gpu-slices/0/busy',
    codeSnippet: '@app.get("/api/v1/gpu-slices/{gpu_index}/busy")\nasync def gpu_busy(gpu_index: int):\n    gpu = gpus[gpu_index]  # 未捕获 IndexError/AttributeError\n    return {"busy": gpu.is_busy()}\n\n# 修复: 增加索引边界检查和 try-except'
  },
  'BUG-MODEL-DUP-500': {
    title: '[BUG] 重复创建模型返回 500 而非 409', severity: 'P0', module: '模型管理',
    endpoint: 'POST /api/v1/models',
    sourceFile: 'app/api/v1/models/routes.py - create_model() 缺少 IntegrityError 捕获',
    sourceHint: '数据库唯一约束 UniqueViolation 未被捕获，直接冒泡到 500。',
    steps: ['登录平台获取 Token', 'POST /api/v1/models body: {"model_id":"dup","name":"dup"}', '再次 POST 相同的 model_id', '第二次返回 500'],
    expected: '返回 409 Conflict + {"detail":"模型已存在"}',
    actual: '返回 500 + 数据库 UniqueViolation 错误',
    impact: '用户看到不明原因的服务器错误，无法理解是重复创建导致',
    screenshot: '接口测试面板: HTTP 500 POST /api/v1/models (重复 model_id)',
    codeSnippet: 'from fastapi import HTTPException\nfrom sqlalchemy.exc import IntegrityError\n\n@app.post("/api/v1/models")\nasync def create_model(data, db):\n    try:\n        db.add(Model(**data.dict()))\n        db.commit()\n    except IntegrityError:\n        raise HTTPException(409, "模型ID已存在")'
  },
  'BUG-ROUTE-SQL-LEAK': {
    title: '[BUG] 超长路由名暴露完整 SQL 语句和数据库堆栈', severity: 'P0', module: '外部路由管理',
    endpoint: 'POST /api/v1/external-routes',
    sourceFile: 'app/api/v1/external_routes/routes.py - 缺少字段长度校验和全局异常处理',
    sourceHint: 'psycopg2.errors.StringDataRightTruncation 未捕获，数据库异常堆栈直接暴露给客户端。',
    steps: ['登录平台获取 Token', 'POST /api/v1/external-routes', 'body: name 长度 10000', '返回 500 + 完整 SQL 语句'],
    expected: '返回 422 + "name 字段长度超限"',
    actual: '返回 500 + 暴露 psycopg2 错误和完整 INSERT SQL 语句',
    impact: '严重安全漏洞：可探测数据库结构、表名、字段类型',
    screenshot: '500 响应: (psycopg2.errors.StringDataRightTruncation) value too long for type character varying(255) [SQL: INSERT INTO external_models ...]',
    codeSnippet: 'from pydantic import BaseModel, Field\nclass ExternalRouteCreate(BaseModel):\n    name: str = Field(max_length=255)\n    baseUrl: str = Field(max_length=2048)\n\n@app.exception_handler(IntegrityError)\nasync def db_exception_handler(request, exc):\n    return JSONResponse(status_code=422, content={"detail": "数据验证失败"})'
  }
};
export const BUG_DETAIL_MAP_PART2 = {
  'BUG-ROUTE-XSS': {
    title: '[BUG] 路由名未转义，可注入 Stored XSS', severity: 'P0', module: '外部路由管理',
    endpoint: 'POST /api/v1/external-routes',
    sourceFile: '前端渲染路由列表时使用 v-html/innerHTML，后端 name 未 sanitize',
    sourceHint: 'name 字段未做 HTML 转义，前端渲染时执行恶意脚本。',
    steps: ['登录平台获取 Token', 'POST /api/v1/external-routes body name="<img src=x onerror=alert(1)>"', '返回 200，name 原样存储', '在路由管理页面打开列表，XSS 标签被执行'],
    expected: '返回 422 拒绝特殊标签，或后端转义',
    actual: '返回 200，标签原样存储，前端渲染时执行 JS',
    impact: 'Stored XSS：任何查看路由列表的用户触发恶意脚本',
    screenshot: '创建成功: {"name":"<img src=x onerror=alert(1)>"}',
    codeSnippet: 'import html\nclass ExternalRouteCreate(BaseModel):\n    name: str\n    @validator("name")\n    def sanitize_name(cls, v):\n        return html.escape(v)\n\n# 前端: 使用 textContent 代替 innerHTML'
  },
  'BUG-ROUTE-EMPTY': {
    title: '[BUG] 空名称+空BaseUrl的外部路由可创建成功', severity: 'P1', module: '外部路由管理',
    endpoint: 'POST /api/v1/external-routes',
    sourceFile: 'app/schemas/external_routes.py - name/baseUrl 未加 min_length 约束',
    sourceHint: 'Pydantic 模型未设置字段必填/非空约束。',
    steps: ['登录平台获取 Token', 'POST /api/v1/external-routes body: {"name":"","baseUrl":"","provider":""}', '返回 200，创建了全空路由'],
    expected: '返回 422 + 字段非空校验错误',
    actual: '返回 200，创建 name="" + baseUrl="" 的路由',
    impact: '产生无效路由条目，智能路由可能转发到空地址导致超时',
    screenshot: '200: {"name":"","provider":"","baseUrl":"","modelName":"","apiKey":""}',
    codeSnippet: 'class ExternalRouteCreate(BaseModel):\n    name: str = Field(min_length=1, max_length=255)\n    baseUrl: str = Field(min_length=1)'
  },
  'BUG-ROUTE-DEL-TWICE': {
    title: '[BUG] 已删除路由再次删除返回 200', severity: 'P1', module: '外部路由管理',
    endpoint: 'DELETE /api/v1/external-routes/{id}',
    sourceFile: 'app/api/v1/external_routes/routes.py - delete() 未检查 deleted_at',
    sourceHint: '软删除但仍能二次删除成功，未校验 deleted_at 状态。',
    steps: ['创建一个外部路由，记录 route_id', 'DELETE /api/v1/external-routes/{route_id} -> 200', '再次 DELETE 相同 route_id', '仍返回 200 {"status":"success"}'],
    expected: '第二次返回 404 {"detail":"路由不存在"}',
    actual: '第二次返回 200 {"status":"success"}',
    impact: '违反 REST 幂等性，前端无法判断删除是否真正生效',
    screenshot: '两次 DELETE 均返回 200',
    codeSnippet: '@router.delete("/{external_model_id}")\nasync def delete_route(id, db):\n    route = db.query(ExternalModel).filter_by(id=id, deleted_at=None).first()\n    if not route:\n        raise HTTPException(404, "路由不存在")\n    route.deleted_at = datetime.utcnow()\n    db.commit()'
  }
};
export const BUG_DETAIL_MAP_PART3 = {
  'BUG-ROUTE-DUP-NAME': {
    title: '[BUG] 相同名称路由可重复创建', severity: 'P1', module: '外部路由管理',
    endpoint: 'POST /api/v1/external-routes',
    sourceFile: 'app/models/external_models.py - name 无 unique 约束',
    sourceHint: 'name 字段无唯一约束，智能路由转发可能冲突。',
    steps: ['POST /api/v1/external-routes body: {"name":"dup","baseUrl":"http://127.0.0.1","provider":"custom"}', '再次 POST 相同内容', '两次均返回 200，创建了两条同名路由'],
    expected: '第二次返回 409 Conflict',
    actual: '创建成功，产生两条同名路由',
    impact: '智能路由无法确定将请求转发到哪个同名路由',
    screenshot: '两条路由拥有不同 id 但完全相同的 name',
    codeSnippet: 'class ExternalModel(Base):\n    name = Column(String(255), unique=True, nullable=False)'
  },
  'BUG-AGENT-ACTION-500': {
    title: '[BUG] 操作不存在的 Agent 实例返回 500', severity: 'P1', module: 'Agent 管理',
    endpoint: 'POST /api/v1/agents/instances/{instance_id}/action',
    sourceFile: 'app/api/v1/agents/instances/routes.py - action() 无实例存在性检查',
    sourceHint: 'Docker 客户端操作异常未被正确捕获。',
    steps: ['登录平台获取 Token', 'POST /api/v1/agents/instances/nonexistent-id/action body: {"action":"start"}', '返回 500 {"detail":"操作失败: "}'],
    expected: '返回 404 {"detail":"实例不存在"}',
    actual: '返回 500 Internal Server Error',
    impact: '前端无法区分"实例不存在"和"服务器内部错误"',
    screenshot: 'HTTP 500 POST /api/v1/agents/instances/nonexistent-id/action',
    codeSnippet: '@router.post("/{instance_id}/action")\nasync def instance_action(instance_id, action, db):\n    instance = db.query(Instance).get(instance_id)\n    if not instance:\n        raise HTTPException(404, "实例不存在")\n    # ... 执行 Docker 操作'
  },
  'BUG-AGENT-FAKE-LOGS': {
    title: '[BUG] 不存在的实例日志返回 200', severity: 'P1', module: 'Agent 管理',
    endpoint: 'GET /api/v1/agents/instances/{instance_id}/logs',
    sourceFile: 'app/api/v1/agents/instances/routes.py - get_logs() 未校验实例存在',
    sourceHint: '日志接口不校验 instance_id 是否存在，直接返回空日志。',
    steps: ['登录平台获取 Token', 'GET /api/v1/agents/instances/nonexistent-id/logs', '返回 200 {"logs":""}'],
    expected: '返回 404 {"detail":"实例不存在"}',
    actual: '返回 200 + 空日志',
    impact: '前端无法区分"实例没有日志"和"实例不存在"',
    screenshot: 'HTTP 200 GET .../instances/nonexistent-id/logs -> {"logs":""}',
    codeSnippet: '@router.get("/{instance_id}/logs")\nasync def get_logs(instance_id, db):\n    instance = db.query(Instance).get(instance_id)\n    if not instance:\n        raise HTTPException(404, "实例不存在")'
  }
};
export const BUG_DETAIL_MAP_PART4 = {
  'BUG-DES-EMPTY-WORD': {
    title: '[BUG] 空脱敏词可创建成功', severity: 'P1', module: '脱敏词管理',
    endpoint: 'POST /api/v1/desensitize/words',
    sourceFile: 'app/schemas/desensitize.py - word 字段无 min_length 约束',
    sourceHint: 'word 字段未校验非空。',
    steps: ['登录平台获取 Token', 'POST /api/v1/desensitize/words body: {"word":"","category":"custom","list_type":"blacklist"}', '返回 200，创建了空词'],
    expected: '返回 422 + 字段非空校验错误',
    actual: '返回 200，空词被存入数据库',
    impact: '产生无效的脱敏词规则，可能影响过滤逻辑',
    screenshot: '200: {"word":"","category":"custom","listType":"blacklist"}',
    codeSnippet: 'class WordCreate(BaseModel):\n    word: str = Field(min_length=1, max_length=255)'
  },
  'BUG-DES-LONG-500': {
    title: '[BUG] 超长脱敏词返回 500', severity: 'P1', module: '脱敏词管理',
    endpoint: 'POST /api/v1/desensitize/words',
    sourceFile: 'app/schemas/desensitize.py - word 字段无 max_length 限制',
    sourceHint: '字段长度未校验导致数据库异常冒泡到 500。',
    steps: ['登录平台获取 Token', 'POST /api/v1/desensitize/words body word 长度 10000', '返回 500'],
    expected: '返回 422 + 字段长度校验错误',
    actual: '返回 500',
    impact: '同 SQL 注入风险，可能暴露数据库结构',
    screenshot: 'HTTP 500 POST /api/v1/desensitize/words',
    codeSnippet: 'class WordCreate(BaseModel):\n    word: str = Field(min_length=1, max_length=255)'
  },
  'BUG-BUILD-FAKE-COMMIT': {
    title: '[BUG] build-info 的 commit 字段为占位符', severity: 'P2', module: '系统管理',
    endpoint: 'GET /api/v1/system/build-info',
    sourceFile: 'app/api/v1/system/routes.py - build_info() 返回硬编码 {"commit":"abcdef"}',
    sourceHint: 'CI/CD 未注入真实 GIT_COMMIT_SHA，使用硬编码占位符。',
    steps: ['登录平台获取 Token', 'GET /api/v1/system/build-info', '返回 {"branch":"release-1.4","commit":"abcdef","build_time":"2026-07-01 12:00:00"}'],
    expected: 'commit 为真实的 7-40 位 git SHA',
    actual: 'commit 为 "abcdef" 占位符，build_time 也是硬编码',
    impact: '无法追溯当前运行版本的精确代码状态，影响问题排查',
    screenshot: '{"branch":"release-1.4","commit":"abcdef"}',
    codeSnippet: '# Dockerfile: ENV GIT_COMMIT_SHA=${GIT_COMMIT_SHA:-unknown}\nimport os\n@app.get("/api/v1/system/build-info")\nasync def build_info():\n    return {"commit": os.getenv("GIT_COMMIT_SHA", "unknown")}'
  },
  'BUG-INIT-NO-AUTH': {
    title: '[BUG] /api/init-status 无需认证可访问，泄露内部信息', severity: 'P1', module: '认证与安全',
    endpoint: 'GET /api/init-status',
    sourceFile: 'app/api/init_status.py - 路由未添加认证依赖',
    sourceHint: '该接口未添加认证中间件，返回了系统内部初始化详情。',
    steps: ['不携带任何 Token，直接 GET /api/init-status', '返回 200 + 完整初始化信息（时间戳、步骤、错误）'],
    expected: '返回 401 Unauthorized，或脱敏后仅返回 {"initialized":true}',
    actual: '返回 200 + started_at/finished_at/error 等内部字段',
    impact: '泄露服务器内部时间戳和初始化流程，可被用于信息侦察',
    screenshot: '200: {"initialized":true,"started_at":"2026-08-07T10:31:59.879589+00:00","finished_at":"..."}',
    codeSnippet: 'from app.deps import get_current_user\n@router.get("/api/init-status", dependencies=[Depends(get_current_user)])\nasync def init_status():\n    return {"initialized": status.initialized, "progress": status.progress}'
  },
  'BUG-MODEL-DEPLOY-VRAM-TIMEOUT': {
    title: '[BUG] 模型部署时显存不足导致 WebSocket 决议超时，部署非正常终止',
    severity: 'P1', module: '模型管理',
    endpoint: 'POST /api/v1/models/{model_id}/deploy (WebSocket gpu_warning_ask)',
    sourceFile: 'backend/app/api/models.py - 第 1143-1145 行部署 WebSocket 决议等待',
    sourceHint: '部署时若显存不足，后端通过 WebSocket 向前端发送 gpu_warning_ask，用 asyncio.wait_for 只等待 30 秒；操作员在 30 秒内未响应即抛 TimeoutError -> "显存警告响应超时，部署终止"，导致部署非正常终止。',
    steps: ['使用大模型自动生成用例，输入"登录后进入专家模式并部署一个模型"', '用例自动登录 -> 选专家模式 -> 进入模型管理 -> 选中一个模型点击部署', '前端页面弹显存警告决议，但 30 秒内未收到确认', '后端返回: "内部异常: 显存警告响应超时，部署终止"'],
    expected: '显存不足时等待操作员决议，或默认允许部署并给出充分提示；不应在固定 30 秒后静默终止',
    actual: 'WebSocket 决议 30 秒固定超时，直接抛出 "显存警告响应超时，部署终止"，部署非正常终止且无重试/默认处理',
    impact: '模型部署在显存不足场景下必然失败；自动化/无人值守部署无法继续',
    screenshot: '部署弹窗返回: "内部异常: 显存警告响应超时，部署终止"',
    codeSnippet: 'try:\n    choice = json.loads(await asyncio.wait_for(websocket.receive_text(), timeout=30))\nexcept asyncio.TimeoutError:\n    raise Exception("显存警告响应超时，部署终止")\n\n# 建议: 超时后提供默认处理(如允许继续并记录)或显著延长/可配置决议时间'
  }
};

export const BUG_DETAIL_MAP = {
  ...BUG_DETAIL_MAP_PART1,
  ...BUG_DETAIL_MAP_PART2,
  ...BUG_DETAIL_MAP_PART3,
  ...BUG_DETAIL_MAP_PART4
};
