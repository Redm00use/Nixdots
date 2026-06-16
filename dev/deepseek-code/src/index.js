#!/usr/bin/env node

/**
 * deepseek-code — Claude Code-style agent using DeepSeek via Anthropic API
 *
 * Features:
 * - Full agentic loop with tool calls
 * - Asks user before making changes
 * - Interactive REPL for prompts
 * - Works with any Anthropic-compatible API
 */

import Anthropic from "@anthropic-ai/sdk";
import chalk from "chalk";
import { createInterface } from "readline";
import { readFile, writeFile } from "fs/promises";
import { existsSync } from "fs";
import { resolve } from "path";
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

// ─── CLI helpers ─────────────────────────────────────────────────────────────

function rlQuestion(prompt) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function printBanner() {
  console.log(
    chalk.cyan.bold(`
  ╔══════════════════════════════════════════╗
  ║         DeepSeek Code Agent              ║
  ║  Claude Code-style agent via DeepSeek    ║
  ╚══════════════════════════════════════════╝
  `),
  );
}

function printHelp() {
  console.log(
    chalk.yellow(`
Usage:
  deepseek-code                          Start interactive REPL
  deepseek-code "your prompt"            Run a single prompt
  deepseek-code --help                   Show this help

Environment:
  DEEPSEEK_API_KEY   Your DeepSeek API key (required)
  DEEPSEEK_MODEL     Model name (default: deepseek-v4-pro)
  DEEPSEEK_MAX_TOKENS  Max tokens (default: 8192)

Commands (in REPL):
  /exit        Exit the program
  /help        Show this help
  /clear       Clear conversation history
  /auto        Toggle auto-approve mode
  /model       Show current model
  /model <m>   Set model name
  /key         Show current API key (masked)
  /key <k>     Set API key

Examples:
  deepseek-code "Refactor the main config in flake.nix"
  deepseek-code
  > Add a new module for neovim configuration
  `),
  );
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

// ─── Process tool calls ──────────────────────────────────────────────────────

async function handleToolCalls(contentBlocks) {
  const results = [];

  for (const block of contentBlocks) {
    if (block.type === "tool_use") {
      const { name, id, input } = block;
      const toolDef = toolMap[name];

      if (!toolDef) {
        console.log(chalk.red(`  ✗ Unknown tool: ${name}`));
        results.push({
          type: "tool_result",
          tool_use_id: id,
          content: `Error: Unknown tool "${name}"`,
        });
        continue;
      }

      console.log(chalk.blue(`  🔧 Using tool: ${name}`));
      if (input) {
        for (const [k, v] of Object.entries(input)) {
          const val =
            typeof v === "string" && v.length > 100
              ? v.substring(0, 100) + "..."
              : v;
          console.log(chalk.gray(`    ${k}: ${JSON.stringify(val)}`));
        }
      }

      try {
        const result = await toolDef.handler(input);
        if (result.success) {
          console.log(chalk.green(`  ✓ ${name} succeeded`));
          if (result.result && result.result.length < 500) {
            console.log(chalk.gray(`    ${result.result}`));
          }
          results.push({
            type: "tool_result",
            tool_use_id: id,
            content: result.result || "(completed)",
          });
        } else {
          console.log(chalk.red(`  ✗ ${name} failed: ${result.error}`));
          results.push({
            type: "tool_result",
            tool_use_id: id,
            content: `Error: ${result.error}`,
            is_error: true,
          });
        }
      } catch (err) {
        console.log(chalk.red(`  ✗ ${name} threw: ${err.message}`));
        results.push({
          type: "tool_result",
          tool_use_id: id,
          content: `Error: ${err.message}`,
          is_error: true,
        });
      }
    }
  }

  return results;
}

// ─── Main agent loop ─────────────────────────────────────────────────────────

async function agentLoop(client, conversation, maxIterations = 50) {
  let iteration = 0;

  while (iteration < maxIterations) {
    iteration++;
    console.log(
      chalk.gray(`\n  ─── iteration ${iteration}/${maxIterations} ───`),
    );

    const response = await client.messages.create({
      model: getModel(),
      max_tokens: getMaxTokens(),
      system: conversation.systemPrompt,
      messages: conversation.getApiMessages(),
      tools: buildAnthropicTools(),
    });

    const responseContent = response.content;

    // Display assistant text response
    for (const block of responseContent) {
      if (block.type === "text") {
        console.log(chalk.white(`\n${block.text}`));
        conversation.addMessage("assistant", block.text);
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

    // Execute tools
    const toolResults = await handleToolCalls(toolBlocks);

    // Add tool results to conversation
    conversation.addMessage(
      "user",
      toolResults.map((r) => ({
        type: "tool_result",
        tool_use_id: r.tool_use_id,
        content: r.content,
        is_error: r.is_error,
      })),
    );
  }

  if (iteration >= maxIterations) {
    console.log(
      chalk.yellow("\n  ⚠ Reached max iterations. Use /clear to start fresh."),
    );
  }
}

// ─── REPL mode ───────────────────────────────────────────────────────────────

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
    chalk.green(
      "  Interactive mode. Type your requests or /help for commands.\n",
    ),
  );

  while (true) {
    const input = await rlQuestion(chalk.cyan("> "));

    if (!input) continue;

    // Handle meta-commands
    if (input.startsWith("/")) {
      const [cmd, ...args] = input.slice(1).split(" ");
      switch (cmd) {
        case "exit":
        case "quit":
          console.log(chalk.green("Goodbye!"));
          process.exit(0);

        case "help":
          printHelp();
          break;

        case "clear":
          conversation.messages = [];
          console.log(chalk.green("Conversation cleared."));
          break;

        case "auto":
          setAutoApprove(!isAutoApprove());
          setConfigAutoApprove(isAutoApprove());
          console.log(
            chalk.green(`Auto-approve: ${isAutoApprove() ? "ON" : "OFF"}`),
          );
          break;

        case "model":
          if (args.length > 0) {
            setModel(args[0]);
            console.log(chalk.green(`Model set to: ${args[0]}`));
          } else {
            console.log(chalk.green(`Current model: ${getModel()}`));
          }
          break;

        case "key":
          if (args.length > 0) {
            setApiKey(args[0]);
            console.log(chalk.green("API key saved."));
          } else {
            const key = getApiKey();
            console.log(
              chalk.green(
                `API key: ${key ? key.substring(0, 8) + "..." : "(not set)"}`,
              ),
            );
          }
          break;

        default:
          console.log(
            chalk.red(`Unknown command: /${cmd}. Type /help for commands.`),
          );
      }
      continue;
    }

    // Send user message to agent
    conversation.addMessage("user", input);
    await agentLoop(client, conversation);
  }
}

// ─── Single prompt mode ──────────────────────────────────────────────────────

async function singlePromptMode(client, prompt) {
  const systemPrompt = `You are an expert software engineer acting as a coding agent.
You have access to tools to read, write, and edit files, run bash commands, search code, etc.
Before making changes, explain what you plan to do. Write clean, idiomatic code.

Work directory: ${process.cwd()}`;

  const conversation = new Conversation(systemPrompt);
  conversation.addMessage("user", prompt);

  await agentLoop(client, conversation);
}

// ─── Entry point ─────────────────────────────────────────────────────────────

async function main() {
  printBanner();

  // Check for --help and --version flags first
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }
  if (args.includes("--version") || args.includes("-v")) {
    console.log(chalk.green("deepseek-code v1.0.0"));
    process.exit(0);
  }

  // Resolve API key
  let apiKey = getApiKey();
  if (!apiKey) {
    apiKey = await rlQuestion(chalk.yellow("Enter your DeepSeek API key: "));
    if (!apiKey) {
      console.log(
        chalk.red(
          "API key is required. Set DEEPSEEK_API_KEY env var or run again.",
        ),
      );
      process.exit(1);
    }
    const save = await rlQuestion(
      chalk.yellow("Save API key for future use? (y/N): "),
    );
    if (save.toLowerCase() === "y" || save.toLowerCase() === "yes") {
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

  console.log(chalk.gray(`  Model: ${getModel()}`));
  console.log(chalk.gray(`  Max tokens: ${getMaxTokens()}`));
  console.log(chalk.gray(`  Auto-approve: ${isAutoApprove() ? "ON" : "OFF"}`));
  console.log(chalk.gray(`  Work dir: ${process.cwd()}\n`));

  // Route to single prompt or REPL
  const filteredArgs = args.filter((a) => !a.startsWith("-"));
  if (filteredArgs.length > 0) {
    await singlePromptMode(client, filteredArgs.join(" "));
  } else {
    await replMode(client);
  }
}

main().catch((err) => {
  console.error(chalk.red("Fatal error:"), err);
  process.exit(1);
});
