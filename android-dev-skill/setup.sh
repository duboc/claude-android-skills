#!/bin/bash

# Claude Android Skills Setup Script
# This script copies the Claude Code Android development skill to a target project

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Print banner
print_banner() {
    echo -e "${BLUE}"
    echo "=============================================================="
    echo "          Claude Android Skills Setup                          "
    echo "          Android Development Template                         "
    echo "=============================================================="
    echo -e "${NC}"
}

# Print usage
usage() {
    echo "Usage: $0 <target-project-path> [options]"
    echo ""
    echo "Options:"
    echo "  -i, --interactive    Interactive mode (prompt for customization)"
    echo "  -f, --force          Overwrite existing files without prompting"
    echo "  -n, --no-backup      Don't create backups of existing files"
    echo "  -s, --skill-only     Only install the skill (skip project assets)"
    echo "  -h, --help           Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 /path/to/my-android-project"
    echo "  $0 /path/to/my-android-project --interactive"
    echo "  $0 /path/to/my-android-project --force"
    echo "  $0 --skill-only  # Install skill globally"
    exit 1
}

# Validate target directory
validate_target() {
    local target="$1"

    if [ -z "$target" ]; then
        echo -e "${RED}Error: Target project path is required${NC}"
        usage
    fi

    if [ ! -d "$target" ]; then
        echo -e "${YELLOW}Target directory does not exist. Create it? (y/n)${NC}"
        read -r create_dir
        if [ "$create_dir" = "y" ] || [ "$create_dir" = "Y" ]; then
            mkdir -p "$target"
            echo -e "${GREEN}Created directory: $target${NC}"
        else
            echo -e "${RED}Aborted.${NC}"
            exit 1
        fi
    fi
}

# Backup existing file
backup_file() {
    local file="$1"
    local no_backup="$2"

    if [ -f "$file" ] && [ "$no_backup" != "true" ]; then
        local backup="${file}.backup.$(date +%Y%m%d_%H%M%S)"
        cp "$file" "$backup"
        echo -e "${YELLOW}Backed up: $file -> $backup${NC}"
    fi
}

# Install MCP server dependencies
install_mcp_dependencies() {
    local mcp_dir="$1"

    echo -e "${BLUE}Installing MCP server dependencies...${NC}"

    if [ -f "$mcp_dir/package.json" ]; then
        if command -v npm &>/dev/null; then
            (cd "$mcp_dir" && npm install)
            echo -e "${GREEN}MCP server dependencies installed${NC}"
        else
            echo -e "${YELLOW}Warning: npm not found. Install Node.js to use MCP server${NC}"
            echo "  Run: cd $mcp_dir && npm install"
        fi
    fi
}

# Copy skill files to Claude Code skills directory
install_skill() {
    local skills_dir="${HOME}/.claude/skills"

    echo -e "${BLUE}Installing skill to Claude Code...${NC}"

    mkdir -p "$skills_dir/android-dev-skill"

    # Copy the entire skill
    cp -r "$SCRIPT_DIR/SKILL.md" "$skills_dir/android-dev-skill/"
    cp -r "$SCRIPT_DIR/references" "$skills_dir/android-dev-skill/"
    cp -r "$SCRIPT_DIR/scripts" "$skills_dir/android-dev-skill/"

    # Install MCP dependencies
    install_mcp_dependencies "$skills_dir/android-dev-skill/scripts/mcp-server"

    echo -e "${GREEN}Skill installed to: $skills_dir/android-dev-skill${NC}"
}

# Copy template files to target project
copy_templates() {
    local target="$1"
    local force="$2"
    local no_backup="$3"

    echo -e "${BLUE}Copying template files to project...${NC}"

    # Create .claude directory
    mkdir -p "$target/.claude"

    # Copy settings.json
    if [ -f "$target/.claude/settings.json" ] && [ "$force" != "true" ]; then
        echo -e "${YELLOW}Warning: .claude/settings.json already exists. Overwrite? (y/n/merge)${NC}"
        read -r overwrite
        if [ "$overwrite" = "n" ] || [ "$overwrite" = "N" ]; then
            echo "Skipping settings.json"
        elif [ "$overwrite" = "merge" ]; then
            echo -e "${YELLOW}Manual merge required. Settings file at: $target/.claude/settings.json${NC}"
            echo "Template at: $SCRIPT_DIR/assets/claude-settings.json"
        else
            backup_file "$target/.claude/settings.json" "$no_backup"
            cp "$SCRIPT_DIR/assets/claude-settings.json" "$target/.claude/settings.json"
            echo -e "${GREEN}Copied settings.json${NC}"
        fi
    else
        cp "$SCRIPT_DIR/assets/claude-settings.json" "$target/.claude/settings.json"
        echo -e "${GREEN}Copied settings.json${NC}"
    fi

    # Copy CLAUDE.md
    if [ -f "$target/CLAUDE.md" ] && [ "$force" != "true" ]; then
        echo -e "${YELLOW}Warning: CLAUDE.md already exists. Overwrite? (y/n)${NC}"
        read -r overwrite
        if [ "$overwrite" = "y" ] || [ "$overwrite" = "Y" ]; then
            backup_file "$target/CLAUDE.md" "$no_backup"
            cp "$SCRIPT_DIR/assets/CLAUDE.md" "$target/"
            echo -e "${GREEN}Copied CLAUDE.md${NC}"
        fi
    else
        cp "$SCRIPT_DIR/assets/CLAUDE.md" "$target/"
        echo -e "${GREEN}Copied CLAUDE.md${NC}"
    fi
}

# Update settings.json with correct skill path
update_skill_path() {
    local target="$1"
    local skills_dir="${HOME}/.claude/skills/android-dev-skill"
    local settings_file="$target/.claude/settings.json"

    if [ -f "$settings_file" ]; then
        # Update PATH_TO_SKILL placeholder
        if [[ "$OSTYPE" == "darwin"* ]]; then
            sed -i '' "s|PATH_TO_SKILL|$skills_dir|g" "$settings_file"
        else
            sed -i "s|PATH_TO_SKILL|$skills_dir|g" "$settings_file"
        fi
        echo -e "${GREEN}Updated skill path in settings.json${NC}"
    fi
}

# Make scripts executable
setup_scripts() {
    local skills_dir="${HOME}/.claude/skills/android-dev-skill"

    echo -e "${BLUE}Setting up scripts...${NC}"

    if [ -d "$skills_dir/scripts" ]; then
        chmod +x "$skills_dir/scripts/"*.sh 2>/dev/null || true
        echo -e "${GREEN}Made scripts executable${NC}"
    fi
}

# Update .gitignore
update_gitignore() {
    local target="$1"
    local gitignore="$target/.gitignore"

    echo -e "${BLUE}Updating .gitignore...${NC}"

    local entries=(
        ""
        "# Claude Code"
        ".claude/settings.local.json"
        ".claude/*.log"
    )

    if [ -f "$gitignore" ]; then
        # Check if Claude Code section already exists
        if ! grep -q "# Claude Code" "$gitignore"; then
            printf '%s\n' "${entries[@]}" >> "$gitignore"
            echo -e "${GREEN}Added Claude Code entries to .gitignore${NC}"
        else
            echo -e "${YELLOW}.gitignore already has Claude Code entries${NC}"
        fi
    else
        printf '%s\n' "${entries[@]}" > "$gitignore"
        echo -e "${GREEN}Created .gitignore with Claude Code entries${NC}"
    fi
}

# Interactive customization
interactive_setup() {
    local target="$1"

    echo -e "${BLUE}Interactive Setup${NC}"
    echo ""

    # Get project name
    echo "Enter your project name (e.g., MyAndroidApp):"
    read -r project_name

    if [ -n "$project_name" ]; then
        # Update CLAUDE.md
        if [ -f "$target/CLAUDE.md" ]; then
            if [[ "$OSTYPE" == "darwin"* ]]; then
                sed -i '' "s/\[Your App Name\]/$project_name/g" "$target/CLAUDE.md"
            else
                sed -i "s/\[Your App Name\]/$project_name/g" "$target/CLAUDE.md"
            fi
        fi
        echo -e "${GREEN}Updated project name to: $project_name${NC}"
    fi

    # Get package name
    echo ""
    echo "Enter your package name (e.g., com.example.myapp):"
    read -r package_name

    if [ -n "$package_name" ]; then
        if [ -f "$target/CLAUDE.md" ]; then
            if [[ "$OSTYPE" == "darwin"* ]]; then
                sed -i '' "s/com\.example\.app/$package_name/g" "$target/CLAUDE.md"
            else
                sed -i "s/com\.example\.app/$package_name/g" "$target/CLAUDE.md"
            fi
        fi
        echo -e "${GREEN}Updated package name to: $package_name${NC}"
    fi

    # Get min SDK
    echo ""
    echo "Minimum SDK version (default: 24):"
    read -r min_sdk
    min_sdk=${min_sdk:-24}

    if [ -f "$target/CLAUDE.md" ]; then
        if [[ "$OSTYPE" == "darwin"* ]]; then
            sed -i '' "s/Min SDK: 24/Min SDK: $min_sdk/g" "$target/CLAUDE.md"
        else
            sed -i "s/Min SDK: 24/Min SDK: $min_sdk/g" "$target/CLAUDE.md"
        fi
    fi

    echo -e "${GREEN}Set minimum SDK to: $min_sdk${NC}"
}

# Run environment check
run_env_check() {
    local skills_dir="${HOME}/.claude/skills/android-dev-skill"

    echo ""
    echo -e "${BLUE}Running environment check...${NC}"
    echo ""

    if [ -f "$skills_dir/scripts/check_env.sh" ]; then
        bash "$skills_dir/scripts/check_env.sh" || true
    fi
}

# Print summary
print_summary() {
    local target="$1"
    local skill_only="$2"
    local skills_dir="${HOME}/.claude/skills/android-dev-skill"

    echo ""
    echo -e "${GREEN}==============================================================${NC}"
    echo -e "${GREEN}                    Setup Complete!                           ${NC}"
    echo -e "${GREEN}==============================================================${NC}"
    echo ""

    echo -e "Skill installed to: ${BLUE}$skills_dir${NC}"
    echo ""
    echo "Skill structure:"
    echo "  android-dev-skill/"
    echo "  |- SKILL.md                     (main entry point)"
    echo "  |- references/"
    echo "  |  |- adb-commands.md           (200+ ADB commands)"
    echo "  |  |- gradle-commands.md        (build, test, signing)"
    echo "  |  |- emulator-sdk.md           (AVD management)"
    echo "  |  |- studio-cli.md             (Android Studio CLI)"
    echo "  |  |- testing.md                (unit, UI, instrumented)"
    echo "  |  +- mcp-config.md             (MCP setup guide)"
    echo "  +- scripts/"
    echo "     |- check_env.sh              (environment validator)"
    echo "     |- scaffold_project.sh       (project scaffolder)"
    echo "     +- mcp-server/"
    echo "        |- index.js               (MCP server with 25+ tools)"
    echo "        +- package.json"
    echo ""

    if [ "$skill_only" != "true" ] && [ -n "$target" ]; then
        echo -e "Project configured: ${BLUE}$target${NC}"
        echo ""
        echo "Project files:"
        echo "  |- .claude/settings.json      (MCP + permissions config)"
        echo "  +- CLAUDE.md                  (project instructions)"
        echo ""
    fi

    echo -e "${YELLOW}Next steps:${NC}"
    if [ "$skill_only" != "true" ] && [ -n "$target" ]; then
        echo "  1. cd $target"
        echo "  2. Edit CLAUDE.md with your project details"
        echo "  3. Run 'claude' to start your Claude Code session"
    else
        echo "  1. Run this script with a target project: $0 /path/to/project"
        echo "  2. Or use the skill directly in any Android project"
    fi
    echo ""
    echo -e "${BLUE}MCP Tools available:${NC}"
    echo "  ADB:      adb_devices, adb_install, adb_logcat, adb_shell, ..."
    echo "  Gradle:   gradle_build, gradle_test, gradle_lint, ..."
    echo "  Emulator: emulator_list, emulator_launch, emulator_create, ..."
    echo "  SDK:      sdk_list, sdk_install, sdk_update, ..."
    echo "  APK:      apk_info, apk_manifest, apk_permissions, ..."
    echo ""
}

# Main
main() {
    local target=""
    local interactive=false
    local force=false
    local no_backup=false
    local skill_only=false

    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            -i|--interactive)
                interactive=true
                shift
                ;;
            -f|--force)
                force=true
                shift
                ;;
            -n|--no-backup)
                no_backup=true
                shift
                ;;
            -s|--skill-only)
                skill_only=true
                shift
                ;;
            -h|--help)
                usage
                ;;
            *)
                if [ -z "$target" ]; then
                    target="$1"
                else
                    echo -e "${RED}Error: Unexpected argument: $1${NC}"
                    usage
                fi
                shift
                ;;
        esac
    done

    print_banner

    # Install the skill
    install_skill
    setup_scripts

    # If not skill-only, also set up the target project
    if [ "$skill_only" != "true" ]; then
        if [ -z "$target" ]; then
            echo -e "${YELLOW}No target project specified. Skill installed globally.${NC}"
            echo "To set up a project, run: $0 /path/to/your/android-project"
            echo ""
            run_env_check
            print_summary "" "true"
            exit 0
        fi

        validate_target "$target"

        # Convert to absolute path
        target="$(cd "$target" && pwd)"

        copy_templates "$target" "$force" "$no_backup"
        update_skill_path "$target"
        update_gitignore "$target"

        if [ "$interactive" = true ]; then
            interactive_setup "$target"
        fi
    fi

    run_env_check
    print_summary "$target" "$skill_only"
}

main "$@"
