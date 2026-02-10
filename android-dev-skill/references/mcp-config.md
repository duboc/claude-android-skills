# MCP (Model Context Protocol) Configuration for Android Development

## Table of Contents
- [Overview](#overview)
- [MCP Server Setup](#mcp-server-setup)
- [Claude Code Configuration](#claude-code-configuration)
- [Tool Definitions](#tool-definitions)
- [Usage Examples](#usage-examples)
- [Custom MCP Server Implementation](#custom-mcp-server-implementation)

---

## Overview

MCP (Model Context Protocol) enables Claude Code to interact with Android development tools
through a structured, typed interface. Instead of raw bash commands, Claude Code can use
well-defined tools with proper input validation, output parsing, and error handling.

The MCP server wraps common Android CLI tools (ADB, Gradle, emulator, sdkmanager) into
a clean tool API.

## MCP Server Setup

### Option 1: Use the provided MCP server (Node.js)

```bash
# Install the MCP server
cd <skill-path>/scripts/mcp-server
npm install

# Test it
node index.js
```

### Option 2: Community MCP servers

Several community MCP servers exist for Android:

- **mcp-android-adb** — ADB device interaction
- **mcp-gradle** — Gradle build tool integration

Install via npm:
```bash
npm install -g @anthropic/mcp-android-adb
```

## Claude Code Configuration

### Project-level config: `.claude/settings.json`

Place this in the root of your Android project:

```json
{
  "mcpServers": {
    "android-adb": {
      "command": "node",
      "args": ["<path-to-skill>/scripts/mcp-server/index.js"],
      "env": {
        "ANDROID_HOME": "${env:ANDROID_HOME}",
        "PATH": "${env:PATH}"
      }
    }
  },
  "permissions": {
    "allow": [
      "Bash(adb *)",
      "Bash(./gradlew *)",
      "Bash(gradle *)",
      "Bash(emulator *)",
      "Bash(avdmanager *)",
      "Bash(sdkmanager *)",
      "Bash(apkanalyzer *)",
      "Bash(aapt2 *)",
      "Bash(bundletool *)",
      "Bash(keytool *)",
      "Bash(apksigner *)",
      "Bash(studio *)",
      "Bash(scrcpy *)",
      "Bash(ktlint *)",
      "Bash(ktfmt *)"
    ]
  }
}
```

### User-level config: `~/.claude/settings.json`

For global Android MCP availability across all projects:

```json
{
  "mcpServers": {
    "android-adb": {
      "command": "node",
      "args": ["/path/to/android-dev-skill/scripts/mcp-server/index.js"],
      "env": {
        "ANDROID_HOME": "/Users/<you>/Library/Android/sdk",
        "PATH": "/Users/<you>/Library/Android/sdk/platform-tools:/Users/<you>/Library/Android/sdk/tools/bin:/Users/<you>/Library/Android/sdk/emulator:${env:PATH}"
      }
    }
  }
}
```

### Claude Code `claude_code_config.json`

If using a managed Claude Code deployment, add to the config:

```json
{
  "mcpServers": {
    "android-adb": {
      "command": "node",
      "args": ["./scripts/mcp-server/index.js"],
      "disabled": false,
      "alwaysAllow": [
        "adb_devices",
        "adb_logcat",
        "gradle_tasks",
        "emulator_list"
      ]
    }
  }
}
```

## Tool Definitions

The MCP server exposes these tools:

### ADB Tools

| Tool | Description | Key Parameters |
|------|-------------|----------------|
| `adb_devices` | List connected devices | — |
| `adb_install` | Install APK | `apk_path`, `device?`, `flags?` |
| `adb_uninstall` | Uninstall package | `package`, `device?`, `keep_data?` |
| `adb_shell` | Execute shell command | `command`, `device?` |
| `adb_push` | Push file to device | `local_path`, `remote_path`, `device?` |
| `adb_pull` | Pull file from device | `remote_path`, `local_path`, `device?` |
| `adb_logcat` | Stream/capture logs | `filter?`, `lines?`, `pid?`, `tag?` |
| `adb_screenshot` | Capture screenshot | `output_path?`, `device?` |
| `adb_screenrecord` | Record screen | `output_path?`, `duration?`, `device?` |
| `adb_forward` | Port forwarding | `host_port`, `device_port`, `device?` |
| `adb_reverse` | Reverse port forwarding | `device_port`, `host_port`, `device?` |

### Gradle Tools

| Tool | Description | Key Parameters |
|------|-------------|----------------|
| `gradle_build` | Run build task | `task`, `flags?`, `module?` |
| `gradle_test` | Run tests | `type` (unit/instrumented), `filter?`, `module?` |
| `gradle_dependencies` | Show dependency tree | `module?`, `configuration?` |
| `gradle_tasks` | List available tasks | `module?` |
| `gradle_signing_report` | Show signing info | — |
| `gradle_lint` | Run lint analysis | `module?`, `variant?` |
| `gradle_clean` | Clean build | `module?` |

### Emulator Tools

| Tool | Description | Key Parameters |
|------|-------------|----------------|
| `emulator_list` | List AVDs | — |
| `emulator_launch` | Start emulator | `avd_name`, `headless?`, `wipe?` |
| `emulator_create` | Create AVD | `name`, `device`, `api_level`, `playstore?` |
| `emulator_delete` | Delete AVD | `name` |
| `emulator_snapshot_save` | Save snapshot | `name`, `avd?` |
| `emulator_snapshot_load` | Load snapshot | `name`, `avd?` |
| `emulator_kill` | Kill emulator | `device?` |

### SDK Tools

| Tool | Description | Key Parameters |
|------|-------------|----------------|
| `sdk_list` | List packages | `installed_only?` |
| `sdk_install` | Install package | `package` |
| `sdk_update` | Update all packages | — |
| `sdk_accept_licenses` | Accept all licenses | — |

### APK Analysis Tools

| Tool | Description | Key Parameters |
|------|-------------|----------------|
| `apk_info` | APK summary | `apk_path` |
| `apk_manifest` | Dump manifest | `apk_path` |
| `apk_permissions` | List permissions | `apk_path` |
| `apk_methods` | Method count | `apk_path` |
| `apk_size` | File size breakdown | `apk_path` |

## Usage Examples

### In Claude Code conversation:

```
User: "Deploy the debug build to my phone"

Claude Code actions:
1. Tool: gradle_build { task: "assembleDebug" }
2. Tool: adb_devices {}
3. Tool: adb_install { apk_path: "app/build/outputs/apk/debug/app-debug.apk" }
```

```
User: "Show me the last 50 error logs from my app"

Claude Code actions:
1. Tool: adb_logcat { filter: "*:E", lines: 50, tag: "com.example.app" }
```

```
User: "Create a Pixel 8 emulator with API 34 and start it"

Claude Code actions:
1. Tool: sdk_install { package: "system-images;android-34;google_apis_playstore;x86_64" }
2. Tool: emulator_create { name: "Pixel_8_API_34", device: "pixel_8", api_level: 34, playstore: true }
3. Tool: emulator_launch { avd_name: "Pixel_8_API_34" }
```

## Custom MCP Server Implementation

If you want to extend or build your own MCP server for Android, here's the architecture:

### File structure
```
mcp-server/
├── package.json
├── index.js              # Entry point, server setup
├── tools/
│   ├── adb.js           # ADB tool implementations
│   ├── gradle.js        # Gradle tool implementations
│   ├── emulator.js      # Emulator tool implementations
│   ├── sdk.js           # SDK manager tools
│   └── apk.js           # APK analysis tools
└── utils/
    ├── executor.js      # Safe command executor with timeout
    ├── parser.js        # Output parsers (logcat, devices, etc.)
    └── validator.js     # Input validation
```

### Key implementation patterns

**Safe command execution:**
Always use timeouts and sanitize inputs to prevent injection:

```javascript
const { execSync } = require('child_process');

function safeExec(command, args, options = {}) {
  const timeout = options.timeout || 30000;
  const sanitized = args.map(a => a.replace(/[;&|`$]/g, ''));
  const fullCommand = `${command} ${sanitized.join(' ')}`;
  return execSync(fullCommand, { timeout, encoding: 'utf-8' });
}
```

**Output parsing:**
Parse ADB and Gradle outputs into structured JSON:

```javascript
function parseDevices(output) {
  return output.split('\n')
    .filter(line => line.includes('\tdevice') || line.includes('\toffline'))
    .map(line => {
      const [serial, state] = line.split('\t');
      return { serial: serial.trim(), state: state.trim() };
    });
}
```

### MCP Server Protocol

The server communicates via stdio using JSON-RPC:

```javascript
// Minimal MCP server skeleton
const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');

const server = new Server({
  name: 'android-dev',
  version: '1.0.0',
}, {
  capabilities: {
    tools: {},
  },
});

// Register tools
server.setRequestHandler('tools/list', async () => ({
  tools: [
    {
      name: 'adb_devices',
      description: 'List connected Android devices',
      inputSchema: { type: 'object', properties: {} },
    },
    // ... more tools
  ],
}));

server.setRequestHandler('tools/call', async (request) => {
  const { name, arguments: args } = request.params;
  switch (name) {
    case 'adb_devices':
      return handleAdbDevices(args);
    // ... more handlers
  }
});

const transport = new StdioServerTransport();
server.connect(transport);
```

## Permissions & Security

The MCP server should:
- Never execute arbitrary shell commands without validation
- Sanitize all file paths (prevent path traversal)
- Use timeouts on all commands (emulator launch can hang)
- Log all operations for audit
- Restrict `adb shell` to a safe subset of commands by default

Configure allowed commands in the server config:

```json
{
  "security": {
    "allowedShellCommands": [
      "pm list packages",
      "am start",
      "am force-stop",
      "dumpsys battery",
      "dumpsys meminfo",
      "settings put global"
    ],
    "blockedPaths": ["/data/data", "/system"],
    "commandTimeout": 30000,
    "maxLogLines": 1000
  }
}
```
