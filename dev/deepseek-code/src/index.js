#!/usr/bin/env node

/**
 * deepseek-code — Claude Code-style agent using DeepSeek via Anthropic API
 *
 * Features:
 * - Full agentic loop with tool calls
 * - Asks user before making changes
 * - Interactive REPL for prompts
 * - Works with any Anthropic-compatible API
 * - Beautiful Claude Code-style UI
 */

import Anthropic from "@anthropic-ai/sdk";
import chalk from "chalk";
import { createInterface } from "readline";
import { tools as toolMap, setAutoApprove } from "./tools.js";
import {
  getApiKey,
  getModel,
  getMaxTokens,
  setApiKey,
  setModel,
  isAutoApprove,
  setAutoApprove as setConfigAutoApprove,
} from "./config.js";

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
  command: (s) => chalk.magenta(s),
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
    spinner: "⏳",
  },
};

function spinnerFrames() {
  return ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
}

async function withSpinner(message, fn) {
  if (process.stdout.isTTY) {
    const frames = spinnerFrames();
    let i = 0;
    const interval = setInterval(() => {
      process.stdout.write(`\r${UI.muted(frames[i])} ${UI.dim(message)}`);
      i = (i + 1) % frames.length;
    }, 80);
    try {
      const result = await fn();
      clearInterval(interval);
      process.stdout.write(
        `\r${UI.success(UI.icon.check)} ${UI.dim(message)}\n`,
      );
      return result;
    } catch (err) {
      clearInterval(interval);
      process.stdout.write(`\r${UI.error(UI.icon.cross)} ${UI.dim(message)}\n`);
      throw err;
    }
  } else {
    console.log(`${UI.muted(UI.icon.dot)} ${UI.dim(message)}`);
    return fn();
  }
}

function printSeparator() {
  console.log(UI.muted("─".repeat(process.stdout.columns || 80)));
}

function printSection(title) {
  console.log(`\n${UI.bold(title)}`);
  printSeparator();
}

// ─── COMMANDS definition ─────────────────────────────────────────────────────

const COMMANDS = [
  {
    name: "/exit",
    value: "/exit",
    description: "Exit the program",
    icon: "🚪",
  },
  {
    name: "/help",
    value: "/help",
    description: "Show help",
    icon: "📖",
  },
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
    description: "Show or set the model name",
    icon: "🧠",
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

      // If "/", show interactive searchable menu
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

function printBanner() {
  console.log(
    chalk.bold(`
  ${chalk.green("╭─")} ${chalk.cyan.bold("DeepSeek Code")} ${chalk.green("─".repeat(45))}${chalk.green("╮")}
  ${chalk.green("│")}  ${chalk.dim("Claude Code-style agent powered by DeepSeek")}   ${chalk.green("│")}
  ${chalk.green("╰")}${chalk.green("─".repeat(60))}${chalk.green("╯")}
  `),
  );
}

function printHelp() {
  console.log(`
${chalk.bold("Usage")}
  ${chalk.cyan("deepseek-code")}                          ${chalk.dim("Start interactive REPL")}
  ${chalk.cyan("deepseek-code")} ${chalk.yellow('"your prompt"')}           ${chalk.dim("Run a single prompt")}
  ${chalk.cyan("deepseek-code")} ${chalk.yellow("--help")}                ${chalk.dim("Show this help")}

${chalk.bold("Environment")}
  ${chalk.cyan("DEEPSEEK_API_KEY")}      ${chalk.dim("Your DeepSeek API key (required)")}
  ${chalk.cyan("DEEPSEEK_MODEL")}        ${chalk.dim("Model name (default: deepseek-v4-pro)")}
  ${chalk.cyan("DEEPSEEK_MAX_TOKENS")}   ${chalk.dim("Max tokens (default: 8192)")}
  ${chalk.cyan("DEEPSEEK_AUTO_APPROVE")} ${chalk.dim("Auto-approve mode (true/1/yes)")}

${chalk.bold("Commands")}
  ${chalk.yellow("/exit")}    Exit the program
  ${chalk.yellow("/help")}    Show this help
  ${chalk.yellow("/clear")}   Clear conversation history
  ${chalk.yellow("/auto")}    Toggle auto-approve mode
  ${chalk.yellow("/model")}   Show or set model name
  ${chalk.yellow("/key")}     Show or set API key

${chalk.bold("Examples")}
  ${chalk.dim("# Start interactive session")}
  ${chalk.green("deepseek-code")}

  ${chalk.dim("# Run a single prompt")}
  ${chalk.green('deepseek-code "Refactor the main config in flake.nix"')}

  ${chalk.dim("# Inside REPL")}
  ${chalk.green("> Refactor flake.nix to use a newer nixpkgs")}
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

// ─── Anthropic tool format ──────────────────────────────────────────────────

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

// ─── Process tool calls ─────────────────────────────────────────────────────

async function handleToolCalls(contentBlocks) {
  const results = [];

  // Separate tool calls by type for cleaner output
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

  // Group for display
  const allCalls = [...readCalls, ...writeCalls, ...bashCalls, ...otherCalls];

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

    // Pretty print the tool call
    const isReading = [
      "read_file",
      "read_file_range",
      "list_directory",
      "get_file_info",
      "grep",
      "find_path",
      "glob",
    ].includes(name);
    const isWriting = [
      "write_file",
      "edit_file",
      "create_directory",
      "move_path",
      "delete_path",
    ].includes(name);

    let icon = UI.icon.tool;
    if (isReading) icon = UI.icon.search;
    if (isWriting) icon = UI.icon.edit;
    if (name === "bash") icon = UI.icon.bash;
    if (name === "delete_path") icon = UI.icon.trash;
    if (name === "move_path") icon = UI.icon.move;

    const label = name.replace(/_/g, " ");
    const argsStr = input
      ? Object.entries(input)
          .map(([k, v]) => `${k}=${JSON.stringify(truncateArg(k, v))}`)
          .join(", ")
      : "";

    // Show the tool call being executed
    if (isReading) {
      console.log(UI.muted(`  ${icon} ${label}`) + UI.dim(`  ${argsStr}`));
    } else if (name === "bash") {
      const cmd = input?.command || "";
      console.log(UI.warn(`  ${icon} ${cmd.substring(0, 120)}`));
    } else {
      console.log(UI.warn(`  ${icon} ${label}`) + UI.dim(`  ${argsStr}`));
    }

    try {
      const result = await toolDef.handler(input);
      if (result.success) {
        // Show result briefly for reads
        if (isReading && result.result && result.result.length < 200) {
          console.log(UI.muted(`    ${UI.icon.arrow} ${result.result}`));
        } else if (isReading) {
          console.log(
            UI.success(
              `    ${UI.icon.check} Done (${result.result.length} chars)`,
            ),
          );
        } else {
          const msg = result.result ? ` ${UI.dim("— " + result.result)}` : "";
          console.log(UI.success(`    ${UI.icon.check} Succeeded${msg}`));
        }
        results.push({
          type: "tool_result",
          tool_use_id: id,
          content: result.result || "(completed)",
        });
      } else {
        console.log(UI.error(`    ${UI.icon.cross} ${result.error}`));
        results.push({
          type: "tool_result",
          tool_use_id: id,
          content: `Error: ${result.error}`,
          is_error: true,
        });
      }
    } catch (err) {
      console.log(UI.error(`    ${UI.icon.cross} ${err.message}`));
      results.push({
        type: "tool_result",
        tool_use_id: id,
        content: `Error: ${err.message}`,
        is_error: true,
      });
    }
  }

  return results;
}

// ─── Main agent loop ────────────────────────────────────────────────────────

const MIN_ITERATIONS_BEFORE_FINAL = 2;

async function agentLoop(client, conversation, maxIterations = 50) {
  let iteration = 0;

  while (iteration < maxIterations) {
    iteration++;
    if (iteration > 1) printSeparator();

    // --- Step 1: Call API with spinner ---
    let response;
    let responseError = null;
    try {
      response = await withSpinner(
        iteration === 1
          ? "Thinking..."
          : `Thinking (${iteration}/${maxIterations})...`,
        async () => {
          return await client.messages.create({
            model: getModel(),
            max_tokens: getMaxTokens(),
            system: conversation.systemPrompt,
            messages: conversation.getApiMessages(),
            tools: buildAnthropicTools(),
          });
        },
      );
    } catch (err) {
      responseError = err;
      console.log(UI.error(`\n  ${UI.icon.cross} API Error: ${err.message}`));
      if (err.status === 401) {
        console.log(
          UI.warn("  ℹ Check your API key. Use /key to set a new one."),
        );
      } else if (err.status === 429) {
        console.log(UI.warn("  ℹ Rate limited. Waiting a moment..."));
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      } else if (
        err.message?.includes("ECONNREFUSED") ||
        err.message?.includes("ENOTFOUND")
      ) {
        console.log(UI.warn("  ℹ Connection error. Check your internet."));
        break;
      } else {
        console.log(UI.warn("  ℹ Try again or use /clear to reset."));
        break;
      }
    }

    if (!response) break;

    const responseContent = response.content;

    // Display assistant text response
    for (const block of responseContent) {
      if (block.type === "text") {
        const text = block.text.trim();
        if (text) {
          // Print with nice indentation
          const lines = text.split("\n");
          for (const line of lines) {
            console.log(`  ${chalk.white(line)}`);
          }
          console.log();
        }
        conversation.addMessage("assistant", text);
      }
    }

    // Check for tool calls
    const toolBlocks = responseContent.filter((b) => b.type === "tool_use");
    if (toolBlocks.length === 0) {
      // No more tool calls — conversation is done
      break;
    }

    // Add assistant's full response to conversation
    conversation.addMessage("assistant", responseContent);

    // Execute tools with grouped display
    console.log();
    await handleToolCalls(toolBlocks);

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

  if (iteration >= maxIterations) {
    console.log(
      UI.warn(
        `\n  ${UI.icon.warn} Reached max iterations (${maxIterations}). Use /clear to start fresh.`,
      ),
    );
  }

  // If auto-approve is off and we did work, show summary
  if (iteration > 1 && !isAutoApprove()) {
    console.log(
      UI.muted(
        `  ${UI.icon.think} Tip: Use /auto to skip confirmations next time.`,
      ),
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

  console.log(
    UI.muted(
      `  ${UI.icon.star} Interactive mode. Type your request or / for commands.\n`,
    ),
  );

  while (true) {
    createRlInterface();
    const input = await rlQuestion(chalk.cyan("  > "));

    if (!input) continue;

    // Handle meta-commands
    if (input.startsWith("/")) {
      const [cmd, ...args] = input.slice(1).split(" ");
      switch (cmd) {
        case "exit":
        case "quit":
          console.log(UI.success("\n  Goodbye!"));
          process.exit(0);

        case "help":
          printHelp();
          break;

        case "clear":
          conversation.messages = [];
          console.log(UI.info("  Conversation cleared."));
          break;

        case "auto": {
          const newVal = !isAutoApprove();
          setAutoApprove(newVal);
          setConfigAutoApprove(newVal);
          console.log(
            newVal
              ? UI.success(`  ${UI.icon.check} Auto-approve: ON`)
              : UI.info(`  Auto-approve: OFF`),
          );
          break;
        }

        case "model":
          if (args.length > 0) {
            setModel(args[0]);
            console.log(
              UI.success(
                `  ${UI.icon.check} Model set to: ${chalk.cyan(args[0])}`,
              ),
            );
          } else {
            console.log(UI.info(`  Current model: ${chalk.cyan(getModel())}`));
          }
          break;

        case "key":
          if (args.length > 0) {
            setApiKey(args[0]);
            console.log(UI.success(`  ${UI.icon.check} API key saved.`));
          } else {
            const key = getApiKey();
            console.log(
              UI.info(
                `  API key: ${key ? chalk.cyan(key.substring(0, 8) + "...") : chalk.yellow("(not set)")}`,
              ),
            );
          }
          break;

        default:
          console.log(
            UI.error(
              `  Unknown command: /${cmd}. Type / or /help for commands.`,
            ),
          );
      }
      continue;
    }

    // Send user message to agent
    conversation.addMessage("user", input);
    await agentLoop(client, conversation);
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

  await agentLoop(client, conversation);
}

// ─── Entry point ────────────────────────────────────────────────────────────

async function main() {
  printBanner();

  // Check for --help and --version flags first
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }
  if (args.includes("--version") || args.includes("-v")) {
    console.log(UI.info("deepseek-code v1.0.0"));
    process.exit(0);
  }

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

  // Show status
  console.log(`  ${UI.muted("Model")}: ${UI.code(getModel())}`);
  console.log(
    `  ${UI.muted("Max tokens")}: ${UI.code(String(getMaxTokens()))}`,
  );
  console.log(
    `  ${UI.muted("Auto-approve")}: ${isAutoApprove() ? UI.success("ON") : UI.info("OFF")}`,
  );
  console.log(`  ${UI.muted("Work dir")}: ${UI.dim(process.cwd())}\n`);

  // Route to single prompt or REPL
  const filteredArgs = args.filter((a) => !a.startsWith("-"));
  if (filteredArgs.length > 0) {
    await singlePromptMode(client, filteredArgs.join(" "));
  } else {
    await replMode(client);
  }
}

main().catch(async (err) => {
  console.error(UI.error(`\n  ${UI.icon.cross} Fatal error:`), err);
  process.exit(1);
});
