---
name: run-python-script
description: Run Python scripts from NanoClaw container agent
---

# Python Script Support

This skill adds a simple Python script that can be executed from the NanoClaw container agent using the Bash tool.

## Tools

- `Bash` tool - Use to run Python scripts

## Installation

### Apply the skill

```bash
npx tsx scripts/apply-skill.ts .claude/skills/run-python-script
```

### Rebuild and restart

```bash
npm run build
./container/build.sh
systemctl --user restart nanoclaw
```

## Usage

After installation, ask the agent:

> "Run the hello world Python script"

The agent will use the Bash tool to execute the script at `/workspace/scripts/hello-world.py`.

## Example

```
User: Run python hello world
Andy: I'll run the hello world Python script for you.
[Tool use: Bash]
Andy: Running /usr/bin/env python3 /workspace/scripts/hello-world.py...
Andy: The script output is:
Hello World!
```

## Available Scripts

- `/workspace/scripts/hello-world.py` - Simple Hello World script

## Creating New Scripts

To add new Python scripts:

1. Create a new `.py` file in the `scripts/` directory
2. Make it executable: `chmod +x scripts/your-script.py`
3. Restart the container (or just use the Bash tool to run it)

Example new script:

```python
#!/usr/bin/env python3
"""Example custom Python script"""

import sys

def main():
    print("Hello from custom Python script!")
    # Add your custom logic here

if __name__ == "__main__":
    main()
```

## How It Works

The skill:
1. Creates the `scripts/` directory in the project root
2. Adds a `hello-world.py` script that prints "Hello World!"
3. Updates `groups/CLAUDE.md` with documentation about Python script support
4. The container mounts the `scripts/` directory to `/workspace/scripts/`

The agent can then use the `Bash` tool to run any Python script in `/workspace/scripts/`.

## Troubleshooting

### Agent says "script not found"

Check that:
1. The skill was applied successfully
2. The script exists in the `scripts/` directory
3. The script is executable (`chmod +x scripts/your-script.py`)

### Python not found in container

The Python interpreter (`python3`) should be available in the container. If not, the agent will report an error.
