# Android Development Skill for Claude Code

A comprehensive Android development skill that integrates Claude Code with Android Studio, ADB, Gradle, emulator management, and the full Android SDK toolchain.

## Quick Install

```bash
# Clone or download this skill
cd android-dev-skill

# Run the setup script
./setup.sh /path/to/your/android-project

# Or install the skill globally first
./setup.sh --skill-only

# Then set up individual projects
./setup.sh /path/to/project1
./setup.sh /path/to/project2
```

## What Gets Installed

### Skill Files (to `~/.claude/skills/android-dev-skill/`)

```
android-dev-skill/
├── SKILL.md                          # Main skill entry point
├── references/
│   ├── adb-commands.md               # 200+ ADB commands organized by category
│   ├── gradle-commands.md            # Gradle build, test, signing, lint, deps
│   ├── emulator-sdk.md               # AVD/emulator management, CI headless mode
│   ├── studio-cli.md                 # Android Studio CLI + Claude Code integration
│   ├── testing.md                    # Unit, instrumented, Espresso, Compose, UI Automator
│   └── mcp-config.md                 # Full MCP server setup & configuration guide
└── scripts/
    ├── check_env.sh                  # Environment validation (SDK, Java, devices)
    ├── scaffold_project.sh           # New project scaffolder (Compose or Views)
    └── mcp-server/
        ├── index.js                  # MCP server with 25+ tools
        └── package.json
```

### Project Files (to your Android project)

```
your-project/
├── .claude/
│   └── settings.json                 # MCP + permissions config
└── CLAUDE.md                         # Project instructions template
```

## Setup Options

```bash
# Basic setup - install skill and configure project
./setup.sh /path/to/project

# Interactive mode - prompts for project name, package, SDK version
./setup.sh /path/to/project --interactive

# Force overwrite existing files
./setup.sh /path/to/project --force

# Don't create backups of existing files
./setup.sh /path/to/project --no-backup

# Install skill only (no project configuration)
./setup.sh --skill-only
```

## MCP Server

The skill includes an MCP server that provides structured tools for Android development:

### ADB Tools
- `adb_devices` - List connected devices
- `adb_install` - Install APK
- `adb_uninstall` - Uninstall package
- `adb_shell` - Execute shell command
- `adb_push` / `adb_pull` - File transfer
- `adb_logcat` - Capture logs
- `adb_screenshot` - Capture screenshot
- `adb_forward` / `adb_reverse` - Port forwarding

### Gradle Tools
- `gradle_build` - Run build task
- `gradle_test` - Run tests
- `gradle_dependencies` - Show dependency tree
- `gradle_tasks` - List available tasks
- `gradle_signing_report` - Show signing info
- `gradle_lint` - Run lint analysis
- `gradle_clean` - Clean build

### Emulator Tools
- `emulator_list` - List AVDs
- `emulator_launch` - Start emulator
- `emulator_create` - Create AVD
- `emulator_delete` - Delete AVD
- `emulator_kill` - Kill emulator

### SDK Tools
- `sdk_list` - List packages
- `sdk_install` - Install package
- `sdk_update` - Update all packages
- `sdk_accept_licenses` - Accept licenses

### APK Analysis
- `apk_info` - APK summary
- `apk_manifest` - Dump manifest
- `apk_permissions` - List permissions
- `apk_size` - File size

## Requirements

- Node.js (for MCP server)
- Android SDK
- Java 17+
- Claude Code CLI

## Environment Check

After installation, the setup script runs an environment check. You can run it manually:

```bash
~/.claude/skills/android-dev-skill/scripts/check_env.sh
```

This validates:
- `ANDROID_HOME` / `ANDROID_SDK_ROOT` is set
- Java/JDK version is compatible (17+ recommended)
- ADB, emulator, avdmanager, sdkmanager are in PATH
- Connected devices/emulators

## Usage in Claude Code

Once installed, Claude Code will automatically use this skill when you work on Android projects. The skill provides:

1. **Build & Deploy**: `./gradlew assembleDebug`, `adb install`
2. **Debug & Inspect**: `adb logcat`, `adb shell dumpsys`
3. **Test**: `./gradlew test`, `./gradlew connectedAndroidTest`
4. **Emulator Management**: `emulator -avd`, `avdmanager create`
5. **Project Scaffolding**: Create new projects from CLI

## License

MIT
