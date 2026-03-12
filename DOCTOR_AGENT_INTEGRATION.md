# Doctor Agent LLM Pipeline Integration Guide

This guide explains how to integrate the doctor_agent LLM pipeline into NanoClaw for AI-powered medical diagnosis.

## Overview

The integration combines:
- **RAG (Retrieval-Augmented Generation)**: Uses medical QA knowledge base with 9000+ entries
- **Memory-based Refinement**: Reflexion memory system to improve diagnoses over time
- **LLM Integration**: Qwen3-30B-A3B-Instruct model for generating diagnoses
- **NanoClaw Interface**: WebSocket-based real-time diagnosis service

## Architecture

```
User Message (WebSocket)
    ↓
NanoClaw Agent (Node.js)
    ↓
DoctorDiagnosisSkill (Node.js wrapper)
    ↓
medical_diagnosis.py (Python bridge)
    ↓
doctor_agent Core (Python modules)
    ├── retrieval_diagnosis (QA retrieval)
    ├── eval_agent_memory (memory system)
    └── LLM (Qwen model)
```

## Installation Steps

### 1. Apply the Doctor Diagnosis Skill

```bash
npx tsx scripts/apply-skill.ts .claude/skills/add-doctor-diagnosis
```

### 2. Verify Installation

Check that the skill directory exists:

```bash
ls -la doctor_diagnosis_skill/
```

Should contain:
- `medical_diagnosis.py` - Main Python implementation
- `index.js` - Node.js skill wrapper
- `test_diagnosis.js` - Test script

### 3. Copy to Group Scripts

Copy the skill to all groups that need diagnosis capability:

```bash
cp -r doctor_diagnosis_skill/ groups/web/scripts/
cp -r doctor_diagnosis_skill/ groups/default/scripts/
```

### 4. Rebuild and Restart

```bash
npm run build
systemctl --user restart nanoclaw
```

## Configuration

### Container Mounts

Ensure the following mount is configured in your container:

```yaml
mounts:
  - type: bind
    source: /home/lianzhengnan/atlas_RAG/doctor_agent
    target: /workspace/extra/doctor_agent
    readonly: true
```

### Environment Variables

The system expects these paths to exist:

```bash
/workspace/extra/doctor_agent/dot_instruct_2/dot_instruct_merged.txt
/workspace/extra/doctor_agent/retrieval_diagnosis/core/retrieval_system_optimized.py
/workspace/extra/doctor_agent/eval_agent_memory/core/eval_agent_with_memory.py
```

## Usage

### From WebSocket Client

Send messages like:

```json
{
  "type": "message",
  "content": "帮我诊断一个患者：主诉反复咳嗽咳痰10年，加重伴发热1周。体温38.3℃，WBC 21.78×10⁹/L，胸部CT提示慢支、肺气肿。"
}
```

### From NanoClaw Agent

Ask the agent:

> "Run a medical diagnosis for an 84-year-old male with COPD exacerbation, fever, and yellow sputum"

### Direct API Usage

```javascript
const DoctorDiagnosisSkill = require('./doctor_diagnosis_skill/index.js');
const skill = new DoctorDiagnosisSkill();

// Parse patient message
const patientData = skill.parsePatientMessage(message);

// Run diagnosis
const result = await skill.runDiagnosis(patientData, {
  useMemory: true,
  topK: 20
});

// Format for display
const formatted = skill.formatDiagnosis(result);
```

## Features

### 1. Automatic Message Parsing

The skill automatically extracts medical information from user messages:

- **患者病历**: Medical history and chief complaint
- **症状体征**: Signs and symptoms
- **常规检查**: Routine lab results
- **病原学检查**: Pathology results
- **影像学检查**: Imaging results

### 2. Diagnosis Pipeline

1. **QA Retrieval**: Searches 9000+ medical QA pairs for relevant knowledge
2. **LLM Generation**: Generates initial diagnosis using Qwen model
3. **Memory Refinement**: Improves diagnosis using past cases
4. **Result Formatting**: Returns structured diagnosis

### 3. Fallback Mechanism

If LLM is unavailable:
- Uses simplified diagnostic logic
- Still provides reasonable diagnosis based on patterns
- Logs warning for debugging

## Testing

### 1. Test System Status

```bash
node doctor_diagnosis_skill/test_diagnosis.js
```

Or directly:
```bash
docker exec <container> python3 scripts/doctor_diagnosis_skill/medical_diagnosis.py --check
```

### 2. Test Diagnosis

```bash
docker exec <container> python3 scripts/doctor_diagnosis_skill/medical_diagnosis.py --test
```

### 3. Test WebSocket Integration

Use the test HTML page:
```bash
open examples/websocket-diagnosis-test.html
```

## Troubleshooting

### Common Issues

1. **Import Errors**
   ```
   ModuleNotFoundError: No module named 'retrieval_diagnosis'
   ```
   - Solution: Check mount points and verify files exist

2. **LLM Connection Failed**
   ```
   ConnectionError: Failed to connect to LLM server
   ```
   - Solution: Start LLM server or disable LLM in configuration

3. **Memory File Missing**
   ```
   记忆文件不存在，将不使用记忆优化
   ```
   - This is a warning, not an error. The system works without memory.

### Debug Commands

```bash
# Check mounted files
docker exec <container> ls /workspace/extra/doctor_agent/dot_instruct_2/

# Check Python path
docker exec <container> python3 -c "import sys; print(sys.path)"

# Test retrieval system
docker exec <container> python3 -c "
from retrieval_diagnosis.core.retrieval_system_optimized import OptimizedReasoningQARetriever
retriever = OptimizedReasoningQARetriever('/workspace/extra/doctor_agent/dot_instruct_2/dot_instruct_merged.txt')
print(f'Loaded {len(retriever.qa_pairs)} QA pairs')
"

# Check memory
docker exec <container> ls /workspace/extra/doctor_agent/eval_agent_memory/core/memory/
```

## Performance

- **QA Retrieval**: < 1 second
- **Memory Refinement**: ~0.5-1 second
- **LLM Generation**: ~2-5 seconds (depends on server)
- **Total Time**: 3-7 seconds typical

## Security Notes

- Patient data is processed locally in the container
- No data sent to external services except LLM API
- Consider encrypting memory files for production
- Audit logs are maintained in diagnosis_results/

## Future Enhancements

1. **Multi-model Support**: Add support for other LLMs
2. **Enhanced NLP**: Better medical entity extraction
3. **Caching**: Cache frequent diagnoses for faster response
4. **Feedback Loop**: Allow doctors to rate and improve diagnoses
5. **Integration**: Connect to hospital information systems

## API Reference

### DoctorDiagnosisSkill

#### Methods

- `runDiagnosis(patientData, options)` - Run medical diagnosis
- `checkSystem()` - Check system status
- `parsePatientMessage(message)` - Extract medical data from text
- `formatDiagnosis(result)` - Format diagnosis for display

#### Options

- `useMemory` (boolean): Enable memory refinement (default: true)
- `topK` (number): Number of QA pairs to retrieve (default: 30)
- `saveDir` (string): Directory to save results (default: 'diagnosis_results')