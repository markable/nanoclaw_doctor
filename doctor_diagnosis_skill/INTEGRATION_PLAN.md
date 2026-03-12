# 医疗诊断 Skill 集成方案

## 当前状态分析

### 已完成的工作
1. ✅ doctor_agent 目录已挂载到容器 `/workspace/extra/doctor_agent/`
2. ✅ QA 知识库文件存在：`dot_instruct_2/dot_instruct_merged.txt`
3. ✅ 记忆文件存在：`eval_agent_memory/core/memory/reflexion_memory.pkl`
4. ✅ 基础 skill 结构：`.claude/skills/add-doctor-diagnosis/`

### 待解决的问题
1. ❌ Python 模块导入路径问题
2. ❌ 复杂的依赖关系（retrieval_diagnosis, eval_agent_memory, qwen_agent）
3. ❌ 缺少简化的调用接口
4. ❌ 环境变量配置问题（LLM 服务器地址、API 密钥）

## 架构设计

### 分层设计
```
NanoClaw Agent
    ↓
MedicalDiagnosisSkill (封装层)
    ↓
Core Components (doctor_agent)
    ├── RetrievalSystem (检索系统)
    ├── MemorySystem (记忆系统)
    └── LLM Integration (模型调用)
```

### 关键组件
1. **Skill Wrapper** (`doctor_diagnosis_skill/`):
   - 简化的 API 接口
   - 错误处理和日志
   - 路径管理和依赖注入

2. **Core Functions**:
   - `run_diagnosis(patient_data)` - 运行完整诊断
   - `check_system()` - 检查系统状态
   - `get_diagnosis_history()` - 获取历史诊断

3. **Data Flow**:
   ```
   患者数据 → 检索 QA 对 → 初始诊断 → 记忆优化 → 最终诊断
   ```

## 实施步骤

### 阶段一：创建简化版本（MVP）
**目标**：创建一个可用的最小版本

**任务**：
1. ✅ 创建 `medical_diagnosis.py` 封装器
2. ⏳ 实现基本的诊断接口
3. ⏳ 添加错误处理
4. ⏳ 创建使用文档

**预计时间**：30分钟

### 阶段二：集成核心功能
**目标**：集成 retrieval 和 memory 系统

**任务**：
1. ⏳ 修复模块导入路径
2. ⏳ 实现检索功能
3. ⏳ 实现记忆优化
4. ⏳ 测试完整流程

**预计时间**：1小时

### 阶段三：配置和优化
**目标**：确保系统稳定运行

**任务**：
1. ⏳ 配置环境变量
2. ⏳ 优化性能
3. ⏳ 添加日志和监控
4. ⏳ 创建测试用例

**预计时间**：30分钟

### 阶段四：文档和部署
**目标**：完成文档和集成

**任务**：
1. ⏳ 更新 SKILL.md 文档
2. ⏳ 创建使用示例
3. ⏳ 更新 manifest.yaml
4. ⏳ 集成到 NanoClaw

**预计时间**：30分钟

## 技术方案

### 方案 A：直接调用（推荐）
**优点**：
- 代码复用
- 功能完整
- 易于维护

**缺点**：
- 依赖复杂
- 需要完整的环境配置

### 方案 B：简化重构
**优点**：
- 依赖少
- 易于理解
- 快速集成

**缺点**：
- 需要重写部分逻辑
- 可能缺少某些功能

## 推荐方案

**采用方案 A（直接调用）**，但添加以下改进：

1. **封装层**：提供简化的 API
2. **路径管理**：自动处理模块路径
3. **错误处理**：友好的错误消息
4. **配置管理**：从环境变量读取配置

## 下一步行动

1. 完成 `medical_diagnosis.py` 的实现
2. 创建使用示例
3. 更新 skill 配置文件
4. 进行功能测试
5. 部署和验证