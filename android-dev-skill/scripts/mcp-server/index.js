#!/usr/bin/env node
/**
 * Android Development MCP Server
 *
 * Provides Claude Code with structured tools for ADB, Gradle, Emulator, and SDK management.
 * Communicates via stdio using the Model Context Protocol.
 *
 * Install:
 *   cd scripts/mcp-server && npm install
 *
 * Configure in .claude/settings.json:
 *   {
 *     "mcpServers": {
 *       "android-dev": {
 *         "command": "node",
 *         "args": ["<path>/scripts/mcp-server/index.js"]
 *       }
 *     }
 *   }
 */

const { execSync, spawn } = require("child_process");
const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const {
  StdioServerTransport,
} = require("@modelcontextprotocol/sdk/server/stdio.js");

const ANDROID_HOME =
  process.env.ANDROID_HOME ||
  process.env.ANDROID_SDK_ROOT ||
  `${process.env.HOME}/Android/Sdk`;
const DEFAULT_TIMEOUT = 30000;
const LONG_TIMEOUT = 120000;

// ── Utility ─────────────────────────────────────────────

function safeExec(command, timeout = DEFAULT_TIMEOUT) {
  try {
    const result = execSync(command, {
      timeout,
      encoding: "utf-8",
      env: {
        ...process.env,
        ANDROID_HOME,
        PATH: `${ANDROID_HOME}/platform-tools:${ANDROID_HOME}/emulator:${ANDROID_HOME}/cmdline-tools/latest/bin:${process.env.PATH}`,
      },
    });
    return { success: true, output: result.trim() };
  } catch (err) {
    return {
      success: false,
      error: err.stderr?.trim() || err.message,
      output: err.stdout?.trim() || "",
    };
  }
}

function deviceFlag(device) {
  return device ? `-s ${device}` : "";
}

// ── Tool Handlers ───────────────────────────────────────

const toolHandlers = {
  // ── ADB ─────────────────────────
  adb_devices: () => {
    const result = safeExec("adb devices -l");
    if (!result.success) return result;
    const devices = result.output
      .split("\n")
      .slice(1)
      .filter((l) => l.trim())
      .map((line) => {
        const parts = line.split(/\s+/);
        const serial = parts[0];
        const state = parts[1];
        const props = {};
        parts.slice(2).forEach((p) => {
          const [k, v] = p.split(":");
          if (k && v) props[k] = v;
        });
        return { serial, state, ...props };
      });
    return { success: true, devices };
  },

  adb_install: ({ apk_path, device, flags = "" }) => {
    return safeExec(
      `adb ${deviceFlag(device)} install ${flags} "${apk_path}"`,
      LONG_TIMEOUT
    );
  },

  adb_uninstall: ({ package_name, device, keep_data = false }) => {
    const kFlag = keep_data ? "-k" : "";
    return safeExec(
      `adb ${deviceFlag(device)} uninstall ${kFlag} ${package_name}`
    );
  },

  adb_shell: ({ command, device }) => {
    // Basic sanitization — block dangerous operations
    const blocked = ["rm -rf /", "dd if=", "mkfs", "format"];
    if (blocked.some((b) => command.includes(b))) {
      return { success: false, error: "Blocked: potentially destructive command" };
    }
    return safeExec(`adb ${deviceFlag(device)} shell ${command}`);
  },

  adb_push: ({ local_path, remote_path, device }) => {
    return safeExec(
      `adb ${deviceFlag(device)} push "${local_path}" "${remote_path}"`
    );
  },

  adb_pull: ({ remote_path, local_path, device }) => {
    return safeExec(
      `adb ${deviceFlag(device)} pull "${remote_path}" "${local_path}"`
    );
  },

  adb_logcat: ({ filter = "", lines = 100, tag = "", device }) => {
    const tagFilter = tag ? `-s ${tag}` : "";
    const levelFilter = filter || "*:V";
    return safeExec(
      `adb ${deviceFlag(device)} logcat -d -t ${lines} ${tagFilter} ${levelFilter}`,
      15000
    );
  },

  adb_screenshot: ({ output_path = "./screenshot.png", device }) => {
    const result = safeExec(
      `adb ${deviceFlag(device)} exec-out screencap -p > "${output_path}"`
    );
    if (result.success) result.output = `Screenshot saved to ${output_path}`;
    return result;
  },

  adb_forward: ({ host_port, device_port, device }) => {
    return safeExec(
      `adb ${deviceFlag(device)} forward tcp:${host_port} tcp:${device_port}`
    );
  },

  adb_reverse: ({ device_port, host_port, device }) => {
    return safeExec(
      `adb ${deviceFlag(device)} reverse tcp:${device_port} tcp:${host_port}`
    );
  },

  // ── Gradle ──────────────────────
  gradle_build: ({ task = "assembleDebug", flags = "", module = "" }) => {
    const mod = module ? `:${module}:` : "";
    return safeExec(`./gradlew ${mod}${task} ${flags}`, LONG_TIMEOUT);
  },

  gradle_test: ({
    type = "unit",
    filter = "",
    module = "",
    flags = "",
  }) => {
    const mod = module ? `:${module}:` : "";
    const testTask =
      type === "instrumented" ? "connectedAndroidTest" : "test";
    const testFilter = filter ? `--tests "${filter}"` : "";
    return safeExec(
      `./gradlew ${mod}${testTask} ${testFilter} ${flags}`,
      LONG_TIMEOUT
    );
  },

  gradle_dependencies: ({ module = "app", configuration = "" }) => {
    const config = configuration ? `--configuration ${configuration}` : "";
    return safeExec(`./gradlew :${module}:dependencies ${config}`);
  },

  gradle_tasks: ({ module = "" }) => {
    const mod = module ? `:${module}:` : "";
    return safeExec(`./gradlew ${mod}tasks --quiet`);
  },

  gradle_signing_report: () => {
    return safeExec("./gradlew signingReport");
  },

  gradle_lint: ({ module = "app", variant = "debug" }) => {
    return safeExec(
      `./gradlew :${module}:lint${variant.charAt(0).toUpperCase() + variant.slice(1)}`,
      LONG_TIMEOUT
    );
  },

  gradle_clean: () => {
    return safeExec("./gradlew clean");
  },

  // ── Emulator ────────────────────
  emulator_list: () => {
    return safeExec("emulator -list-avds");
  },

  emulator_launch: ({
    avd_name,
    headless = false,
    wipe = false,
    no_snapshot = false,
  }) => {
    const flags = [
      headless ? "-no-window -no-audio" : "",
      wipe ? "-wipe-data" : "",
      no_snapshot ? "-no-snapshot" : "",
      "-no-boot-anim",
    ]
      .filter(Boolean)
      .join(" ");

    // Launch in background
    const child = spawn("emulator", ["-avd", avd_name, ...flags.split(" ").filter(Boolean)], {
      detached: true,
      stdio: "ignore",
      env: {
        ...process.env,
        ANDROID_HOME,
        PATH: `${ANDROID_HOME}/emulator:${ANDROID_HOME}/platform-tools:${process.env.PATH}`,
      },
    });
    child.unref();
    return {
      success: true,
      output: `Emulator ${avd_name} launching (PID: ${child.pid})`,
    };
  },

  emulator_create: ({
    name,
    device = "pixel_7",
    api_level = 34,
    playstore = true,
    arch = "x86_64",
  }) => {
    const image_type = playstore ? "google_apis_playstore" : "google_apis";
    const image = `system-images;android-${api_level};${image_type};${arch}`;

    // Install system image first
    safeExec(`sdkmanager "${image}"`, LONG_TIMEOUT);

    return safeExec(
      `echo "no" | avdmanager create avd -n "${name}" -k "${image}" -d "${device}" --force`
    );
  },

  emulator_delete: ({ name }) => {
    return safeExec(`avdmanager delete avd -n "${name}"`);
  },

  emulator_kill: ({ device }) => {
    return safeExec(`adb ${deviceFlag(device)} emu kill`);
  },

  // ── SDK ─────────────────────────
  sdk_list: ({ installed_only = false }) => {
    const flag = installed_only ? "--list_installed" : "--list";
    return safeExec(`sdkmanager ${flag}`);
  },

  sdk_install: ({ package_name }) => {
    return safeExec(
      `sdkmanager "${package_name}"`,
      LONG_TIMEOUT
    );
  },

  sdk_update: () => {
    return safeExec("sdkmanager --update", LONG_TIMEOUT);
  },

  sdk_accept_licenses: () => {
    return safeExec('yes | sdkmanager --licenses', LONG_TIMEOUT);
  },

  // ── APK Analysis ────────────────
  apk_info: ({ apk_path }) => {
    return safeExec(`aapt2 dump badging "${apk_path}"`);
  },

  apk_manifest: ({ apk_path }) => {
    return safeExec(`aapt2 dump xmltree --file AndroidManifest.xml "${apk_path}"`);
  },

  apk_permissions: ({ apk_path }) => {
    return safeExec(`aapt2 dump permissions "${apk_path}"`);
  },

  apk_size: ({ apk_path }) => {
    const result = safeExec(`ls -lh "${apk_path}"`);
    if (result.success) {
      const size = result.output.split(/\s+/)[4];
      return { success: true, output: `APK size: ${size}` };
    }
    return result;
  },
};

// ── Tool Schemas ────────────────────────────────────────

const toolDefinitions = [
  {
    name: "adb_devices",
    description: "List all connected Android devices with details",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "adb_install",
    description: "Install an APK on a connected device",
    inputSchema: {
      type: "object",
      properties: {
        apk_path: { type: "string", description: "Path to the APK file" },
        device: { type: "string", description: "Device serial (optional)" },
        flags: {
          type: "string",
          description: "Install flags, e.g. '-r -d' for reinstall+downgrade",
        },
      },
      required: ["apk_path"],
    },
  },
  {
    name: "adb_uninstall",
    description: "Uninstall a package from a device",
    inputSchema: {
      type: "object",
      properties: {
        package_name: { type: "string", description: "Package name" },
        device: { type: "string", description: "Device serial (optional)" },
        keep_data: { type: "boolean", description: "Keep app data" },
      },
      required: ["package_name"],
    },
  },
  {
    name: "adb_shell",
    description: "Execute a shell command on the device",
    inputSchema: {
      type: "object",
      properties: {
        command: { type: "string", description: "Shell command to execute" },
        device: { type: "string", description: "Device serial (optional)" },
      },
      required: ["command"],
    },
  },
  {
    name: "adb_push",
    description: "Push a file from host to device",
    inputSchema: {
      type: "object",
      properties: {
        local_path: { type: "string" },
        remote_path: { type: "string" },
        device: { type: "string" },
      },
      required: ["local_path", "remote_path"],
    },
  },
  {
    name: "adb_pull",
    description: "Pull a file from device to host",
    inputSchema: {
      type: "object",
      properties: {
        remote_path: { type: "string" },
        local_path: { type: "string" },
        device: { type: "string" },
      },
      required: ["remote_path", "local_path"],
    },
  },
  {
    name: "adb_logcat",
    description: "Capture device logs with filters",
    inputSchema: {
      type: "object",
      properties: {
        filter: { type: "string", description: "Log level filter, e.g. '*:E'" },
        lines: { type: "number", description: "Number of lines (default 100)" },
        tag: { type: "string", description: "Filter by log tag" },
        device: { type: "string" },
      },
    },
  },
  {
    name: "adb_screenshot",
    description: "Capture a screenshot from the device",
    inputSchema: {
      type: "object",
      properties: {
        output_path: { type: "string", description: "Save path (default: ./screenshot.png)" },
        device: { type: "string" },
      },
    },
  },
  {
    name: "adb_forward",
    description: "Forward a host port to a device port",
    inputSchema: {
      type: "object",
      properties: {
        host_port: { type: "number" },
        device_port: { type: "number" },
        device: { type: "string" },
      },
      required: ["host_port", "device_port"],
    },
  },
  {
    name: "adb_reverse",
    description: "Reverse forward a device port to a host port",
    inputSchema: {
      type: "object",
      properties: {
        device_port: { type: "number" },
        host_port: { type: "number" },
        device: { type: "string" },
      },
      required: ["device_port", "host_port"],
    },
  },
  {
    name: "gradle_build",
    description: "Run a Gradle build task",
    inputSchema: {
      type: "object",
      properties: {
        task: { type: "string", description: "Gradle task (default: assembleDebug)" },
        flags: { type: "string", description: "Extra flags like --stacktrace" },
        module: { type: "string", description: "Module name (e.g., 'app')" },
      },
    },
  },
  {
    name: "gradle_test",
    description: "Run tests via Gradle",
    inputSchema: {
      type: "object",
      properties: {
        type: { type: "string", enum: ["unit", "instrumented"], description: "Test type" },
        filter: { type: "string", description: "Test filter pattern" },
        module: { type: "string" },
        flags: { type: "string" },
      },
    },
  },
  {
    name: "gradle_dependencies",
    description: "Show dependency tree for a module",
    inputSchema: {
      type: "object",
      properties: {
        module: { type: "string", description: "Module (default: app)" },
        configuration: { type: "string" },
      },
    },
  },
  {
    name: "gradle_tasks",
    description: "List available Gradle tasks",
    inputSchema: {
      type: "object",
      properties: { module: { type: "string" } },
    },
  },
  {
    name: "gradle_signing_report",
    description: "Show signing report with SHA fingerprints",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "gradle_lint",
    description: "Run Android lint analysis",
    inputSchema: {
      type: "object",
      properties: {
        module: { type: "string" },
        variant: { type: "string", description: "Build variant (default: debug)" },
      },
    },
  },
  {
    name: "gradle_clean",
    description: "Clean the build",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "emulator_list",
    description: "List available Android Virtual Devices",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "emulator_launch",
    description: "Launch an Android emulator",
    inputSchema: {
      type: "object",
      properties: {
        avd_name: { type: "string", description: "AVD name" },
        headless: { type: "boolean", description: "Run headless (no window)" },
        wipe: { type: "boolean", description: "Wipe data on launch" },
        no_snapshot: { type: "boolean", description: "Disable snapshots" },
      },
      required: ["avd_name"],
    },
  },
  {
    name: "emulator_create",
    description: "Create a new Android Virtual Device",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "AVD name" },
        device: { type: "string", description: "Device profile (default: pixel_7)" },
        api_level: { type: "number", description: "API level (default: 34)" },
        playstore: { type: "boolean", description: "Include Play Store" },
        arch: { type: "string", enum: ["x86_64", "arm64-v8a"] },
      },
      required: ["name"],
    },
  },
  {
    name: "emulator_delete",
    description: "Delete an AVD",
    inputSchema: {
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
    },
  },
  {
    name: "emulator_kill",
    description: "Kill a running emulator",
    inputSchema: {
      type: "object",
      properties: { device: { type: "string", description: "Emulator serial" } },
    },
  },
  {
    name: "sdk_list",
    description: "List available or installed SDK packages",
    inputSchema: {
      type: "object",
      properties: {
        installed_only: { type: "boolean" },
      },
    },
  },
  {
    name: "sdk_install",
    description: "Install an SDK package",
    inputSchema: {
      type: "object",
      properties: {
        package_name: {
          type: "string",
          description: 'Package string, e.g. "platforms;android-34"',
        },
      },
      required: ["package_name"],
    },
  },
  {
    name: "sdk_update",
    description: "Update all installed SDK packages",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "sdk_accept_licenses",
    description: "Accept all SDK licenses",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "apk_info",
    description: "Get APK summary (package, version, permissions, etc.)",
    inputSchema: {
      type: "object",
      properties: { apk_path: { type: "string" } },
      required: ["apk_path"],
    },
  },
  {
    name: "apk_manifest",
    description: "Dump the AndroidManifest from an APK",
    inputSchema: {
      type: "object",
      properties: { apk_path: { type: "string" } },
      required: ["apk_path"],
    },
  },
  {
    name: "apk_permissions",
    description: "List permissions declared in an APK",
    inputSchema: {
      type: "object",
      properties: { apk_path: { type: "string" } },
      required: ["apk_path"],
    },
  },
  {
    name: "apk_size",
    description: "Get APK file size",
    inputSchema: {
      type: "object",
      properties: { apk_path: { type: "string" } },
      required: ["apk_path"],
    },
  },
];

// ── MCP Server Setup ────────────────────────────────────

const server = new Server(
  { name: "android-dev", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler("tools/list", async () => ({
  tools: toolDefinitions,
}));

server.setRequestHandler("tools/call", async (request) => {
  const { name, arguments: args } = request.params;

  if (!toolHandlers[name]) {
    return {
      content: [{ type: "text", text: `Unknown tool: ${name}` }],
      isError: true,
    };
  }

  const result = toolHandlers[name](args || {});
  return {
    content: [
      {
        type: "text",
        text: result.success
          ? typeof result.output === "string"
            ? result.output
            : JSON.stringify(result, null, 2)
          : `Error: ${result.error}\n${result.output || ""}`,
      },
    ],
    isError: !result.success,
  };
});

// ── Start ───────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Android Dev MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
