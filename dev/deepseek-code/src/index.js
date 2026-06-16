#!/usr/bin/env node

/**
 * deepseek-code — Claude Code-style agent using DeepSeek via Anthropic API
 *
 * Features:
 * - Full agentic loop with tool calls
 * - Asks user before making changes
 * - Interactive REPL with command palette
 * - Works with any Anthropic-compatible API
 * - Beautiful Claude Code-style UI with animations
 * - Syntax highlighting, progress bar, git status, file preview
 */

import Anthropic from "@anthropic-ai/sdk";
import chalk from "chalk";
import { createInterface } from "readline";
import { execSync } from "child_process";
import { statSync } from "fs";
import { tools as toolMap, setAutoApprove } from "./tools.js";
import {
  getApiKey,
  getModel,
  getMaxTokens,
  setApiKey,
  setModel,
  setMaxTokens,
  isAutoApprove,
  setAutoApprove as setConfigAutoApprove,
} from "./config.js";

// ─── Lazy imports (loaded on demand) ─────────────────────────────────────────

let _highlight = null;
let _progress = null;

async function getHighlight() {
  if (!_highlight) {
    _highlight = (await import("cli-highlight")).highlight;
  }
  return _highlight;
}

async function getProgress() {
  if (!_progress) {
    _progress = (await import("cli-progress")).SingleBar;
  }
  return _progress;
}

// ─── Syntax highlight helpers ────────────────────────────────────────────────

const CODE_LANG_MAP = {
  js: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  nix: "nix",
  py: "python",
  rs: "rust",
  go: "go",
  rs: "rust",
  java: "java",
  kt: "kotlin",
  css: "css",
  html: "html",
  json: "json",
  yaml: "yaml",
  yml: "yaml",
  toml: "toml",
  sh: "bash",
  bash: "bash",
  zsh: "bash",
  lua: "lua",
  sql: "sql",
  md: "markdown",
  xml: "xml",
  kdl: "kdl",
  rasi: "css",
};

async function highlightCode(code, lang) {
  try {
    const hl = await getHighlight();
    const mapped = CODE_LANG_MAP[lang] || lang || "bash";
    return hl(code, { language: mapped, ignoreIllegals: true });
  } catch {
    return code;
  }
}

function detectLang(line) {
  const m = line.match(/```(\w+)/);
  return m ? m[1] : null;
}

// ─── Progress bar ────────────────────────────────────────────────────────────

async function withProgressBar(total, message, fn) {
  if (!process.stdout.isTTY || total < 2) return fn();
  const ProgressBar = await getProgress();
  const bar = new ProgressBar({
    format: `${PAD}${chalk.hex("#4FC3F7")("{bar}")} {percentage}% | {value}/{total} | ${chalk.dim(message)}`,
    barCompleteChar: "█",
    barIncompleteChar: "░",
    hideCursor: true,
  });
  bar.start(total, 0);
  try {
    const result = await fn((p) => bar.update(p));
    bar.stop();
    process.stdout.write(`\r${PAD}${chalk.green("✓")} ${chalk.dim(message)}\n`);
    return result;
  } catch (err) {
    bar.stop();
    throw err;
  }
}

// ─── Git status helper ───────────────────────────────────────────────────────

function getGitStatus() {
  try {
    const status = execSync("git status --porcelain 2>/dev/null", {
      encoding: "utf-8",
      timeout: 2000,
      cwd: process.cwd(),
    });
    const lines = status.split("\n").filter(Boolean);
    if (lines.length === 0)
      return { dirty: false, count: 0, label: chalk.green("clean") };
    const modified = lines.filter(
      (l) => l.startsWith(" M") || l.startsWith("M "),
    ).length;
    const added = lines.filter(
      (l) => l.startsWith("??") || l.startsWith("A "),
    ).length;
    const deleted = lines.filter(
      (l) => l.startsWith(" D") || l.startsWith("D "),
    ).length;
    const parts = [];
    if (modified) parts.push(chalk.yellow(`~${modified}`));
    if (added) parts.push(chalk.green(`+${added}`));
    if (deleted) parts.push(chalk.red(`-${deleted}`));
    return { dirty: true, count: lines.length, label: parts.join(" ") };
  } catch {
    return { dirty: false, count: 0, label: chalk.dim("no git") };
  }
}

// ─── File icon helper ────────────────────────────────────────────────────────

const FILE_ICONS = {
  ".nix": chalk.hex("#7EC8E3")("❄"),
  ".js": chalk.yellow(""),
  ".ts": chalk.blue(""),
  ".py": chalk.blue(""),
  ".rs": chalk.hex("#DEA584")(""),
  ".go": chalk.cyan(""),
  ".java": chalk.hex("#ED8B00")(""),
  ".kt": chalk.hex("#7F52FF")(""),
  ".css": chalk.hex("#42A5F5")(""),
  ".html": chalk.hex("#E44D26")(""),
  ".json": chalk.yellow(""),
  ".yaml": chalk.hex("#6CB6FF")(""),
  ".toml": chalk.hex("#9C27B0")(""),
  ".md": chalk.blue(""),
  ".sh": chalk.green(""),
  ".lua": chalk.hex("#000080")(""),
  ".rasi": chalk.hex("#FFD54F")(""),
  ".kdl": chalk.magenta(""),
  ".lock": chalk.dim(""),
};

function getFileIcon(filePath) {
  const ext = filePath.substring(filePath.lastIndexOf("."));
  return FILE_ICONS[ext] || chalk.dim("");
}

// ─── Terminal width ─────────────────────────────────────────────────────────

const TERM_WIDTH = Math.min(process.stdout.columns || 120, 120);
const PAD = "  ";

function center(text) {
  const visible = text.replace(/\x1b\[[0-9;]*m/g, "");
  const pad = Math.max(0, Math.floor((TERM_WIDTH - visible.length) / 2));
  return " ".repeat(pad) + text;
}

function hr(char = "─", color = chalk.dim) {
  return color(char.repeat(TERM_WIDTH));
}

// ─── Claude Code-style UI helpers ────────────────────────────────────────────

const UI = {
  dim: (s) => chalk.dim(s),
  muted: (s) => chalk.gray(s),
  info: (s) => chalk.blue(s),
  success: (s) => chalk.green(s),
  warn: (s) => chalk.yellow(s),
  error: (s) => chalk.red(s),
  bold: (s) => chalk.bold(s),
  text: (s) => chalk.white(s),
  code: (s) => chalk.cyan(s),
  accent: (s) => chalk.hex("#4FC3F7")(s),
  label: (s) => chalk.hex("#B39DDB")(s),
  icon: {
    arrow: "▶",
    dot: "●",
    check: "✓",
    cross: "✗",
    warn: "⚠",
    info: "ℹ",
    star: "✦",
    tool: "🔧",
    think: "💭",
    file: "📄",
    folder: "📁",
    bash: "$",
    search: "🔍",
    edit: "✏️",
    trash: "🗑️",
    move: "➜",
    user: "╰─",
    ai: "╰─",
    sparkle: "✨",
  },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getTermWidth() {
  return Math.min(process.stdout.columns || 120, 120);
}

function formatTokens(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(0) + "k";
  return String(n);
}

// ─── Animated spinner ────────────────────────────────────────────────────────

function spinnerFrames() {
  return ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
}

async function withSpinner(message, fn) {
  if (process.stdout.isTTY) {
    const frames = spinnerFrames();
    let i = 0;
    process.stdout.write(
      `\r${PAD}${chalk.hex("#4FC3F7")(frames[0])} ${chalk.dim(message)}`,
    );
    const interval = setInterval(() => {
      i = (i + 1) % frames.length;
      process.stdout.write(
        `\r${PAD}${chalk.hex("#4FC3F7")(frames[i])} ${chalk.dim(message)}`,
      );
    }, 80);
    try {
      const result = await fn();
      clearInterval(interval);
      process.stdout.write(
        `\r${PAD}${UI.success(UI.icon.check)} ${chalk.dim(message)}\n`,
      );
      return result;
    } catch (err) {
      clearInterval(interval);
      process.stdout.write(
        `\r${PAD}${UI.error(UI.icon.cross)} ${chalk.dim(message)}\n`,
      );
      throw err;
    }
  } else {
    console.log(`${PAD}${UI.muted(UI.icon.dot)} ${chalk.dim(message)}`);
    return fn();
  }
}

// ─── Typing effect (for non-TTY) ─────────────────────────────────────────────

async function typeText(text) {
  const lines = text.split("\n");
  for (const line of lines) {
    // Print line with subtle indent
    process.stdout.write(`${PAD}  ${chalk.white(line)}\n`);
    await new Promise((r) => setTimeout(r, 2));
  }
}

// ─── Print banner ────────────────────────────────────────────────────────────

function printBanner() {
  const title = `${chalk.hex("#4FC3F7").bold("DeepSeek Code")}`;
  const subtitle = chalk.dim("Claude Code-style agent powered by DeepSeek");
  const w = getTermWidth();

  // Top border
  console.log(
    center(
      `${chalk.hex("#81C784")("┌")}${chalk
        .hex("#81C784")("─")
        .repeat(w - 2)}${chalk.hex("#81C784")("┐")}`,
    ),
  );

  // Title line with git status
  const git = getGitStatus();
  const gitLabel = git.dirty
    ? `${chalk.dim("git ")}${git.label}`
    : `${chalk.dim("git ")}${git.label}`;
  const titleLine = `${chalk.hex("#81C784")("│")}  ${chalk.hex("#4FC3F7")("✦")}  ${title}  ${chalk.hex("#4FC3F7")("✦")}`;
  const titleVisible = titleLine.replace(/\x1b\[[0-9;]*m/g, "");
  const gitStr = ` ${gitLabel}`;
  const padding =
    w -
    2 -
    titleVisible.length -
    gitStr.replace(/\x1b\[[0-9;]*m/g, "").length -
    2;
  console.log(
    center(
      `${titleLine}${" ".repeat(Math.max(padding, 1))}${gitStr} ${chalk.hex("#81C784")("│")}`,
    ),
  );

  // Subtitle
  console.log(
    center(
      `${chalk.hex("#81C784")("│")}  ${subtitle}  ${chalk.hex("#81C784")("│".padStart(w - 2 - subtitle.length - 2))}`,
    ),
  );

  // Bottom border
  console.log(
    center(
      `${chalk.hex("#81C784")("└")}${chalk
        .hex("#81C784")("─")
        .repeat(w - 2)}${chalk.hex("#81C784")("┘")}`,
    ),
  );

  // Empty line after banner
  console.log();
}

// ─── Status bar ──────────────────────────────────────────────────────────────

function printStatus() {
  const model = getModel();
  const auto = isAutoApprove();

  const parts = [
    chalk.dim("model ") + chalk.cyan(model),
    chalk.dim("auto ") +
      (auto ? UI.success("on") : chalk.hex("#7986CB")("off")),
    chalk.dim("tokens ") + chalk.cyan(formatTokens(getMaxTokens())),
  ];

  const line = parts.join(chalk.dim("  ·  "));
  console.log(center(line));
  console.log();
}

// ─── Print divider ───────────────────────────────────────────────────────────

function printDivider() {
  console.log(
    `\n${chalk.dim("  · ".repeat(Math.floor((TERM_WIDTH - 4) / 4)))}\n`,
  );
}

// ─── COMMANDS definition ─────────────────────────────────────────────────────

const COMMANDS = [
  {
    name: "/exit",
    value: "/exit",
    description: "Exit the program",
    icon: "🚪",
  },
  { name: "/help", value: "/help", description: "Show help", icon: "📖" },
  {
    name: "/clear",
    value: "/clear",
    description: "Clear conversation history",
    icon: "🧹",
  },
  {
    name: "/auto",
    value: "/auto",
    description: "Toggle auto-approve mode",
    icon: "🤖",
  },
  {
    name: "/model",
    value: "/model",
    description: "Select a model from list or set manually",
    icon: "🧠",
  },
  {
    name: "/tokens",
    value: "/tokens",
    description: "Show or set the max tokens limit",
    icon: "📏",
  },
  {
    name: "/key",
    value: "/key",
    description: "Show or set the API key",
    icon: "🔑",
  },
];

// ─── CLI helpers ─────────────────────────────────────────────────────────────

let rlInterface = null;

function createRlInterface() {
  if (rlInterface) rlInterface.close();
  rlInterface = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return rlInterface;
}

async function rlQuestion(prompt) {
  const rl = createRlInterface();
  return new Promise((resolve) => {
    rl.question(prompt, async (answer) => {
      const trimmed = answer.trim();

      if (trimmed === "/") {
        rl.close();
        try {
          const searchPrompt = (await import("@inquirer/search")).default;
          const chosen = await searchPrompt({
            message: "Choose a command:",
            source: (term) => {
              if (!term) return COMMANDS;
              return COMMANDS.filter((c) =>
                c.name.toLowerCase().includes(term.toLowerCase()),
              );
            },
            pageSize: 10,
          });
          resolve(chosen);
        } catch {
          resolve("/exit");
        }
        return;
      }

      rl.close();
      resolve(trimmed);
    });
  });
}

function printHelp() {
  console.log(`
${center(chalk.bold("Usage"))}
${center(chalk.cyan("deepseek-code") + " " + chalk.dim("Start interactive REPL"))}
${center(chalk.cyan("deepseek-code") + " " + chalk.yellow('"your prompt"') + "  " + chalk.dim("Run a single prompt"))}
${center(chalk.cyan("deepseek-code") + " " + chalk.yellow("--help") + "   " + chalk.dim("Show this help"))}

${center(chalk.bold("Environment"))}
${center(chalk.cyan("DEEPSEEK_API_KEY") + "      " + chalk.dim("Your DeepSeek API key (required)"))}
${center(chalk.cyan("DEEPSEEK_MODEL") + "        " + chalk.dim("Model name (default: deepseek-v4-pro)"))}
${center(chalk.cyan("DEEPSEEK_MAX_TOKENS") + "   " + chalk.dim("Max tokens (default: 65536, supports up to 1M)"))}
${center(chalk.cyan("DEEPSEEK_AUTO_APPROVE") + " " + chalk.dim("Auto-approve mode (true/1/yes)"))}

${center(chalk.bold("Commands"))}
${center(chalk.yellow("/exit") + "    " + chalk.dim("Exit the program"))}
${center(chalk.yellow("/help") + "    " + chalk.dim("Show this help"))}
${center(chalk.yellow("/clear") + "   " + chalk.dim("Clear conversation history"))}
${center(chalk.yellow("/auto") + "    " + chalk.dim("Toggle auto-approve mode"))}
${center(chalk.yellow("/model") + "   " + chalk.dim("Select a model or set manually"))}
${center(chalk.yellow("/tokens") + "  " + chalk.dim("Show or set max tokens"))}
${center(chalk.yellow("/key") + "     " + chalk.dim("Show or set API key"))}

${center(chalk.bold("Examples"))}

${center(chalk.dim("# Start interactive session"))}
${center(chalk.green("deepseek-code"))}

${center(chalk.dim("# Run a single prompt"))}
${center(chalk.green('deepseek-code "Refactor the main config in flake.nix"'))}

${center(chalk.dim("# Inside REPL"))}
${center(chalk.green("> Refactor flake.nix to use a newer nixpkgs"))}
  `);
}

// ─── Conversation management ─────────────────────────────────────────────────

class Conversation {
  constructor(systemPrompt) {
    this.messages = [];
    this.systemPrompt = systemPrompt;
  }

  addMessage(role, content) {
    this.messages.push({ role, content });
  }

  getApiMessages() {
    return this.messages.map((m) => ({
      role: m.role,
      content: Array.isArray(m.content)
        ? m.content
        : [{ type: "text", text: m.content }],
    }));
  }
}

// ─── Anthropic tool format ───────────────────────────────────────────────────

function buildAnthropicTools() {
  return Object.entries(toolMap).map(([name, def]) => ({
    name,
    description: def.description,
    input_schema: def.input_schema,
  }));
}

function truncateArg(key, value) {
  if (typeof value === "string" && value.length > 80) {
    return value.substring(0, 60) + "...";
  }
  if (typeof value === "object") {
    return JSON.stringify(value).substring(0, 60) + "...";
  }
  return value;
}

// ─── Tool icons map ──────────────────────────────────────────────────────────

function getToolIcon(name) {
  const readTools = [
    "read_file",
    "read_file_range",
    "list_directory",
    "get_file_info",
    "grep",
    "find_path",
    "glob",
  ];
  const writeTools = [
    "write_file",
    "edit_file",
    "create_directory",
    "move_path",
    "delete_path",
  ];

  if (readTools.includes(name)) return "🔍";
  if (writeTools.includes(name)) return "✏️";
  if (name === "bash") return "$";
  if (name === "delete_path") return "🗑️";
  if (name === "move_path") return "➜";
  return "🔧";
}

function isReadTool(name) {
  return [
    "read_file",
    "read_file_range",
    "list_directory",
    "get_file_info",
    "grep",
    "find_path",
    "glob",
  ].includes(name);
}

// ─── Print user prompt ───────────────────────────────────────────────────────

function printUserMessage(text) {
  console.log();
  // Top border
  console.log(
    `${PAD}${chalk.hex("#81C784")("┌")} ${chalk.hex("#A5D6A7").bold("You")}`,
  );
  // Message content
  const lines = text.split("\n");
  const label = `${PAD}${chalk.hex("#81C784")("│")}`;
  for (const line of lines) {
    console.log(`${label} ${chalk.white(line)}`);
  }
  // Bottom border with arrow
  console.log(
    `${PAD}${chalk.hex("#81C784")("└")}${chalk.hex("#81C784")("─").repeat(3)}${chalk.hex("#4FC3F7")("▶")}`,
  );
  console.log();
}

// ─── Print AI response ───────────────────────────────────────────────────────

function printAiResponse(text) {
  // Top border with label
  console.log(
    `${PAD}${chalk.hex("#4FC3F7")("┌")} ${chalk.hex("#4FC3F7").bold("DeepSeek")}  ${chalk.dim("answer")}`,
  );

  // Content with left border
  const lines = text.split("\n");
  const label = `${PAD}${chalk.hex("#4FC3F7")("│")}`;
  let inCodeBlock = false;
  let codeLang = "";
  let codeLines = [];

  function flushCodeBlock() {
    if (codeLines.length === 0) return;
    const code = codeLines.join("\n");
    highlightCode(code, codeLang).then((highlighted) => {
      const hlLines = highlighted.split("\n");
      for (const hlLine of hlLines) {
        console.log(`${label} ${hlLine}`);
      }
    });
    codeLines = [];
    codeLang = "";
  }

  for (const line of lines) {
    if (line.startsWith("```")) {
      if (inCodeBlock) {
        flushCodeBlock();
        console.log(`${label} ${chalk.hex("#78909C")("└")}${chalk.dim("```")}`);
        inCodeBlock = false;
      } else {
        codeLang = detectLang(line);
        console.log(
          `${label} ${chalk.hex("#78909C")("┌")}${chalk.dim(codeLang ? ` ${codeLang}` : " code")}`,
        );
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    // Detect headings
    if (line.startsWith("# ")) {
      console.log(
        `${label} ${chalk.bold(chalk.hex("#FFD54F")(line.substring(2)))}`,
      );
    } else if (line.startsWith("## ")) {
      console.log(
        `${label} ${chalk.bold(chalk.hex("#FFE082")(line.substring(3)))}`,
      );
    } else if (line.startsWith("### ")) {
      console.log(
        `${label} ${chalk.bold(chalk.hex("#FFECB3")(line.substring(4)))}`,
      );
    } else if (line.startsWith("- ")) {
      console.log(
        `${label} ${chalk.hex("#B39DDB")("·")} ${chalk.white(line.substring(2))}`,
      );
    } else if (line.match(/^[a-zA-Z]/) && line.includes("`")) {
      const formatted = line.replace(/`([^`]+)`/g, (m, c) => chalk.cyan(c));
      console.log(`${label} ${chalk.white(formatted)}`);
    } else {
      console.log(`${label} ${chalk.white(line)}`);
    }
  }

  // Flush any remaining code block at end
  if (inCodeBlock) {
    flushCodeBlock();
    console.log(`${label} ${chalk.hex("#78909C")("└")}${chalk.dim("```")}`);
  }

  // Bottom border
  const w = getTermWidth();
  const remaining = w - PAD.length - 2;
  console.log(
    `${PAD}${chalk.hex("#4FC3F7")("└")}${chalk.hex("#4FC3F7")("─").repeat(Math.max(remaining, 4))}`,
  );
}

// ─── Print tool call results ─────────────────────────────────────────────────

async function handleToolCalls(contentBlocks) {
  const results = [];

  // Separate tool calls by type
  const readCalls = [];
  const writeCalls = [];
  const bashCalls = [];
  const otherCalls = [];

  for (const block of contentBlocks) {
    if (block.type === "tool_use") {
      const { name } = block;
      if (
        [
          "read_file",
          "read_file_range",
          "list_directory",
          "get_file_info",
          "grep",
          "find_path",
          "glob",
        ].includes(name)
      ) {
        readCalls.push(block);
      } else if (
        [
          "write_file",
          "edit_file",
          "create_directory",
          "move_path",
          "delete_path",
        ].includes(name)
      ) {
        writeCalls.push(block);
      } else if (name === "bash") {
        bashCalls.push(block);
      } else {
        otherCalls.push(block);
      }
    }
  }

  const allCalls = [...readCalls, ...writeCalls, ...bashCalls, ...otherCalls];

  // Tool header
  if (allCalls.length > 0) {
    console.log(
      `${PAD}${chalk.dim("┌─ tools ────────────────────────────────────")}`,
    );
  }

  for (let i = 0; i < allCalls.length; i++) {
    const block = allCalls[i];
    const { name, id, input } = block;
    const toolDef = toolMap[name];

    if (!toolDef) {
      results.push({
        type: "tool_result",
        tool_use_id: id,
        content: `Error: Unknown tool "${name}"`,
      });
      continue;
    }

    const icon = getToolIcon(name);
    const label = name.replace(/_/g, " ");
    const argsStr = input
      ? Object.entries(input)
          .map(([k, v]) => `${k}=${JSON.stringify(truncateArg(k, v))}`)
          .join(", ")
      : "";

    if (name === "bash") {
      const cmd = input?.command || "";
      console.log(
        `${PAD}${chalk.hex("#78909C")("│")} ${icon} ${chalk.yellow(cmd.length > 90 ? cmd.substring(0, 87) + "..." : cmd)}`,
      );
    } else {
      // Add file icon for file-related tools
      const filePath = input?.path || input?.source || "";
      const fileIcon = filePath ? getFileIcon(filePath) + " " : "";
      console.log(
        `${PAD}${chalk.hex("#78909C")("│")} ${icon} ${fileIcon}${chalk.hex("#B0BEC5")(label)}  ${chalk.dim(argsStr)}`,
      );
    }

    try {
      const result = await toolDef.handler(input);
      if (result.success) {
        if (isReadTool(name) && result.result && result.result.length < 120) {
          // Show file icon in results
          const filePath = input?.path || "";
          const icon = filePath ? getFileIcon(filePath) + " " : "";
          console.log(
            `${PAD}${chalk.hex("#78909C")("│")}   ${icon}${chalk.dim(result.result)}`,
          );
        } else if (isReadTool(name)) {
          const sizeInfo = result.result
            ? chalk.dim(` (${result.result.length} chars)`)
            : "";
          console.log(
            `${PAD}${chalk.hex("#78909C")("│")}   ${UI.success(UI.icon.check)} ${chalk.dim(`Read${sizeInfo}`)}`,
          );
        } else if (name === "write_file" || name === "edit_file") {
          const filePath = input?.path || "";
          const fileIcon = filePath ? getFileIcon(filePath) + " " : "";
          console.log(
            `${PAD}${chalk.hex("#78909C")("│")}   ${UI.success(UI.icon.check)} ${fileIcon}${chalk.dim(result.result || "Written")}`,
          );
        } else if (name === "bash") {
          // Show first result line as preview
          const output = result.result || "";
          const firstLine = output.split("\n")[0] || "";
          if (firstLine.length > 0 && firstLine.length < 80) {
            console.log(
              `${PAD}${chalk.hex("#78909C")("│")}   ${UI.icon.arrow} ${chalk.dim(firstLine)}`,
            );
          } else {
            console.log(
              `${PAD}${chalk.hex("#78909C")("│")}   ${UI.success(UI.icon.check)} ${chalk.dim(`Done (${output.length} chars)`)}`,
            );
          }
        } else {
          console.log(
            `${PAD}${chalk.hex("#78909C")("│")}   ${UI.success(UI.icon.check)} ${chalk.dim(result.result || "Succeeded")}`,
          );
        }
        results.push({
          type: "tool_result",
          tool_use_id: id,
          content: result.result || "(completed)",
        });
      } else {
        console.log(
          `${PAD}${chalk.hex("#78909C")("│")}   ${UI.error(UI.icon.cross)} ${chalk.dim(result.error)}`,
        );
        results.push({
          type: "tool_result",
          tool_use_id: id,
          content: `Error: ${result.error}`,
          is_error: true,
        });
      }
    } catch (err) {
      console.log(
        `${PAD}${chalk.hex("#78909C")("│")}   ${UI.error(UI.icon.cross)} ${chalk.dim(err.message)}`,
      );
      results.push({
        type: "tool_result",
        tool_use_id: id,
        content: `Error: ${err.message}`,
        is_error: true,
      });
    }
  }

  if (allCalls.length > 0) {
    console.log(
      `${PAD}${chalk.dim("└────────────────────────────────────────────")}`,
    );
  }

  return results;
}

// ─── Main agent loop ─────────────────────────────────────────────────────────

async function agentLoop(client, conversation, maxIterations = 50) {
  let iteration = 0;

  while (iteration < maxIterations) {
    iteration++;

    // --- Step 1: Call API with spinner ---
    let response;
    let responseError = null;
    try {
      response = await withSpinner(
        iteration === 1
          ? "Thinking..."
          : `Thinking (step ${iteration}/${maxIterations})...`,
        async () => {
          return await client.messages
            .stream({
              model: getModel(),
              max_tokens: getMaxTokens(),
              system: conversation.systemPrompt,
              messages: conversation.getApiMessages(),
              tools: buildAnthropicTools(),
            })
            .finalMessage();
        },
      );
    } catch (err) {
      responseError = err;
      console.log(
        `${PAD}${UI.error(`${UI.icon.cross} API Error: ${err.message}`)}`,
      );
      if (err.status === 401) {
        console.log(
          `${PAD}${UI.warn("ℹ Check your API key. Use /key to set a new one.")}`,
        );
      } else if (err.status === 429) {
        console.log(`${PAD}${UI.warn("ℹ Rate limited. Retrying...")}`);
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      } else if (
        err.message?.includes("ECONNREFUSED") ||
        err.message?.includes("ENOTFOUND")
      ) {
        console.log(
          `${PAD}${UI.warn("ℹ Connection error. Check your internet.")}`,
        );
        break;
      } else {
        console.log(`${PAD}${UI.warn("ℹ Try again or use /clear to reset.")}`);
        break;
      }
    }

    if (!response) break;

    const responseContent = response.content;

    // --- Step 2: Extract text response ---
    let assistantText = "";
    for (const block of responseContent) {
      if (block.type === "text") {
        assistantText = block.text.trim();
      }
    }

    // --- Step 3: Check for tool calls ---
    const toolBlocks = responseContent.filter((b) => b.type === "tool_use");

    if (toolBlocks.length === 0) {
      // Final response — print it nicely
      if (assistantText) {
        printAiResponse(assistantText);
        conversation.addMessage("assistant", assistantText);
      }
      break;
    }

    // --- There are more tool calls, print text and execute ---
    if (assistantText) {
      printAiResponse(assistantText);
    }

    // Add assistant's full response to conversation
    conversation.addMessage("assistant", responseContent);

    // Execute tools
    const toolResults = await handleToolCalls(toolBlocks);

    // Add tool results to conversation
    conversation.addMessage(
      "user",
      toolBlocks.map((b) => ({
        type: "tool_result",
        tool_use_id: b.id,
        content: "(completed)",
      })),
    );
  }

  // Tip
  if (!isAutoApprove()) {
    console.log(
      `\n${PAD}${chalk.dim("💡 Tip: Use /auto to skip confirmations next time.")}`,
    );
  }
}

// ─── REPL mode ──────────────────────────────────────────────────────────────

async function replMode(client) {
  const systemPrompt = `You are an expert software engineer acting as a coding agent.
You have access to a set of tools to help you accomplish tasks.

Guidelines:
- You can read, write, and edit files, run bash commands, search code, etc.
- Before making destructive changes, explain what you plan to do.
- Write clean, idiomatic code. Prefer minimal diffs.
- If you need more information, ask the user.
- When running commands that may take a while, explain what you're doing.
- After making changes, validate them if possible.

You work in the project directory: ${process.cwd()}`;

  const conversation = new Conversation(systemPrompt);

  // Welcome message
  console.log(
    `${PAD}${chalk.dim("✦ Interactive mode. Send a message or type / for commands.")}`,
  );
  console.log();

  while (true) {
    createRlInterface();
    const input = await rlQuestion(`${PAD}${chalk.hex("#A5D6A7")("> ")}`);

    if (!input) continue;

    // Handle meta-commands
    if (input.startsWith("/")) {
      const [cmd, ...args] = input.slice(1).split(" ");
      switch (cmd) {
        case "exit":
        case "quit":
          console.log(
            `\n${PAD}${chalk.hex("#81C784")("┌─")} ${UI.success("Goodbye!")} ${chalk.hex("#81C784")("─".repeat(Math.max(TERM_WIDTH - 20, 4)))}`,
          );
          console.log(
            `${PAD}${chalk.hex("#81C784")("└")}${chalk
              .hex("#81C784")("─")
              .repeat(TERM_WIDTH - 2)}`,
          );
          process.exit(0);

        case "help":
          printHelp();
          break;

        case "clear":
          conversation.messages = [];
          console.log(`\n${PAD}${UI.info("🧹 Conversation cleared.")}`);
          console.log();
          break;

        case "auto": {
          const newVal = !isAutoApprove();
          setAutoApprove(newVal);
          setConfigAutoApprove(newVal);
          console.log(
            `\n${PAD}${newVal ? UI.success("✓ Auto-approve: ON") : UI.info("Auto-approve: OFF")}`,
          );
          console.log();
          break;
        }

        case "model":
          if (args.length > 0) {
            setModel(args[0]);
            console.log(
              `\n${PAD}${UI.success(`✓ Model set to: ${chalk.cyan(args[0])}`)}`,
            );
          } else {
            try {
              const searchPrompt = (await import("@inquirer/search")).default;
              const MODELS = [
                {
                  name: "deepseek-v4-flash (fast, cheap)",
                  value: "deepseek-v4-flash",
                  description:
                    "Fast model — best for quick edits and simple tasks",
                },
                {
                  name: "deepseek-v4-pro (powerful, reasoning)",
                  value: "deepseek-v4-pro",
                  description:
                    "Full reasoning model — best for complex tasks and refactoring",
                },
                {
                  name: "deepseek-chat (latest chat)",
                  value: "deepseek-chat",
                  description: "Latest chat-optimized DeepSeek model",
                },
                {
                  name: "deepseek-reasoner (thinking)",
                  value: "deepseek-reasoner",
                  description: "Reasoning model with chain-of-thought",
                },
                {
                  name: "──── custom ────",
                  value: null,
                  description: "Type a custom model name",
                },
              ];
              const chosen = await searchPrompt({
                message: "Select a model:",
                source: (term) => {
                  if (!term) return MODELS;
                  return MODELS.filter(
                    (m) =>
                      m.name &&
                      m.name.toLowerCase().includes(term.toLowerCase()),
                  );
                },
                pageSize: 10,
              });
              if (chosen === null) {
                const inquirer = await import("@inquirer/prompts");
                const custom = await inquirer.input({
                  message: "Enter custom model name:",
                  default: getModel(),
                });
                if (custom) {
                  setModel(custom);
                }
              } else {
                setModel(chosen);
              }
            } catch {
              // fallback
            }
          }
          // Redraw status bar after model change
          process.stdout.write("\x1B[2J\x1B[H");
          printBanner();
          printStatus();
          break;

        case "tokens":
          if (args.length > 0) {
            const num = parseInt(args[0], 10);
            if (isNaN(num) || num < 1) {
              console.log(
                `\n${PAD}${UI.error("Invalid number. Use e.g. /tokens 65536")}`,
              );
              console.log();
              break;
            }
            setMaxTokens(num);
          } else {
            try {
              const inquirer = await import("@inquirer/prompts");
              const input = await inquirer.input({
                message: "Enter max tokens:",
                default: String(getMaxTokens()),
                validate: (v) => {
                  const n = parseInt(v, 10);
                  return !isNaN(n) && n > 0
                    ? true
                    : "Must be a positive number";
                },
              });
              const num = parseInt(input, 10);
              setMaxTokens(num);
            } catch {
              // fallback
            }
          }
          // Redraw status bar after tokens change
          process.stdout.write("\x1B[2J\x1B[H");
          printBanner();
          printStatus();
          break;

        case "key":
          if (args.length > 0) {
            setApiKey(args[0]);
            console.log(`\n${PAD}${UI.success("✓ API key saved.")}`);
          } else {
            const key = getApiKey();
            console.log(
              `\n${PAD}${UI.info(`API key: ${key ? chalk.cyan(key.substring(0, 8) + "...") : chalk.yellow("(not set)")}`)}`,
            );
          }
          console.log();
          break;

        default:
          console.log(`\n${PAD}${UI.error(`Unknown command: /${cmd}`)}`);
          console.log(
            `${PAD}${chalk.dim("Type / to see available commands.")}`,
          );
          console.log();
      }
      continue;
    }

    // Print user message in bubble
    printUserMessage(input);

    // Send to agent
    conversation.addMessage("user", input);
    await agentLoop(client, conversation);

    // Spacer after response
    console.log();
  }
}

// ─── Single prompt mode ─────────────────────────────────────────────────────

async function singlePromptMode(client, prompt) {
  const systemPrompt = `You are an expert software engineer acting as a coding agent.
You have access to tools to read, write, and edit files, run bash commands, search code, etc.
Before making changes, explain what you plan to do. Write clean, idiomatic code.

Work directory: ${process.cwd()}`;

  const conversation = new Conversation(systemPrompt);
  conversation.addMessage("user", prompt);

  printUserMessage(prompt);
  await agentLoop(client, conversation);
}

// ─── Entry point ────────────────────────────────────────────────────────────

async function main() {
  // Check for --help and --version first
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }
  if (args.includes("--version") || args.includes("-v")) {
    console.log("deepseek-code v1.0.0");
    process.exit(0);
  }

  // Print banner
  console.clear();
  printBanner();
  printStatus();

  // Resolve API key
  let apiKey = getApiKey();
  if (!apiKey) {
    const inquirer = await import("@inquirer/prompts");
    const keyInput = await inquirer.input({
      message: "Enter your DeepSeek API key",
      validate: (v) => (v ? true : "API key is required"),
    });
    apiKey = keyInput;

    const save = await inquirer.confirm({
      message: "Save API key for future use?",
      default: false,
    });
    if (save) {
      setApiKey(apiKey);
    }
  }

  // Auto-approve setting
  if (isAutoApprove()) {
    setAutoApprove(true);
  }

  // Initialize Anthropic client pointing to DeepSeek
  const client = new Anthropic({
    baseURL: "https://api.deepseek.com/anthropic",
    apiKey: apiKey,
  });

  // Route to single prompt or REPL
  const filteredArgs = args.filter((a) => !a.startsWith("-"));
  if (filteredArgs.length > 0) {
    await singlePromptMode(client, filteredArgs.join(" "));
  } else {
    await replMode(client);
  }
}

main().catch(async (err) => {
  console.error(`\n${PAD}${UI.error(`✗ Fatal error: ${err.message}`)}`);
  process.exit(1);
});
