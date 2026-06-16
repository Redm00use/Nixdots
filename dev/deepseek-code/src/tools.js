import { readFile, writeFile, mkdir } from "fs/promises";
import { readdir, stat } from "fs/promises";
import { execSync } from "child_process";
import { dirname } from "path";
import { glob } from "glob";
import { createInterface } from "readline";
import { accessSync, constants } from "fs";

// ─── Helper: Ask user for confirmation ───────────────────────────────────────

let autoApprove = false;

export function setAutoApprove(val) {
  autoApprove = val;
}

function askUser(message) {
  if (autoApprove) return Promise.resolve(true);

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(`\x1b[33m❓ ${message} (Y/n): \x1b[0m`, (answer) => {
      rl.close();
      const normalized = answer.trim().toLowerCase();
      if (normalized === "" || normalized === "y" || normalized === "yes") {
        resolve(true);
      } else {
        resolve(false);
      }
    });
  });
}

// ─── Tool implementations ────────────────────────────────────────────────────

async function toolReadFile({ path }) {
  try {
    const content = await readFile(path, "utf-8");
    return { success: true, result: content };
  } catch (err) {
    return { success: false, error: `Failed to read file: ${err.message}` };
  }
}

async function toolReadFileRange({ path, startLine, endLine }) {
  try {
    const content = await readFile(path, "utf-8");
    const lines = content.split("\n");
    const start = startLine || 1;
    const end = endLine || lines.length;
    const selected = lines.slice(start - 1, end).join("\n");
    return {
      success: true,
      result: `File: ${path}\nLines ${start}-${end} of ${lines.length}\n\n${selected}`,
    };
  } catch (err) {
    return { success: false, error: `Failed to read file: ${err.message}` };
  }
}

async function toolWriteFile({ path, content }) {
  const ok = await askUser(`Write file \`${path}\`?`);
  if (!ok) return { success: false, error: "User denied" };

  try {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content, "utf-8");
    return {
      success: true,
      result: `Written ${content.length} bytes to ${path}`,
    };
  } catch (err) {
    return { success: false, error: `Failed to write file: ${err.message}` };
  }
}

async function toolEditFile({ path, oldString, newString }) {
  const ok = await askUser(
    `Edit file \`${path}\`?\n  Replace: "${oldString.substring(0, 80)}..."\n  With: "${newString.substring(0, 80)}..."`,
  );
  if (!ok) return { success: false, error: "User denied" };

  try {
    let content = await readFile(path, "utf-8");
    if (!content.includes(oldString)) {
      return { success: false, error: `Could not find oldString in ${path}` };
    }
    content = content.replace(oldString, newString);
    await writeFile(path, content, "utf-8");
    return { success: true, result: `Edited ${path}` };
  } catch (err) {
    return { success: false, error: `Failed to edit file: ${err.message}` };
  }
}

async function toolCreateDirectory({ path }) {
  const ok = await askUser(`Create directory \`${path}\`?`);
  if (!ok) return { success: false, error: "User denied" };

  try {
    await mkdir(path, { recursive: true });
    return { success: true, result: `Created directory: ${path}` };
  } catch (err) {
    return {
      success: false,
      error: `Failed to create directory: ${err.message}`,
    };
  }
}

async function toolListDirectory({ path }) {
  try {
    const entries = await readdir(path, { withFileTypes: true });
    const result = entries.map((e) => {
      const type = e.isDirectory() ? "📁" : e.isFile() ? "📄" : "🔗";
      return `${type} ${e.name}`;
    });
    return { success: true, result: result.join("\n") };
  } catch (err) {
    return {
      success: false,
      error: `Failed to list directory: ${err.message}`,
    };
  }
}

async function toolBash({ command, cwd }) {
  const ok = await askUser(
    `Run bash command?\n  \`${command.substring(0, 200)}\``,
  );
  if (!ok) return { success: false, error: "User denied" };

  const cwdPath = cwd || process.cwd();
  try {
    const result = execSync(command, {
      cwd: cwdPath,
      timeout: 30000,
      encoding: "utf-8",
      maxBuffer: 10 * 1024 * 1024,
    });
    return { success: true, result: result || "(no output)" };
  } catch (err) {
    return {
      success: true,
      result: err.stdout || "",
      error: err.stderr || err.message,
    };
  }
}

async function toolGrep({ pattern, include, path }) {
  const searchPath = path || ".";
  try {
    let cmd = `grep -rn --include="*.nix" --include="*.sh" --include="*.js" --include="*.ts" --include="*.json" --include="*.toml" --include="*.md" --include="*.lua" --include="*.kdl" --include="*.rasi" "${pattern}" ${searchPath} 2>/dev/null | head -50`;
    if (include) {
      cmd = `grep -rn --include="${include}" "${pattern}" ${searchPath} 2>/dev/null | head -50`;
    }
    const result = execSync(cmd, {
      timeout: 10000,
      encoding: "utf-8",
      maxBuffer: 1024 * 1024,
    });
    return { success: true, result: result || "(no matches)" };
  } catch (err) {
    if (err.status === 1) return { success: true, result: "(no matches)" };
    return { success: false, error: `Failed to grep: ${err.message}` };
  }
}

async function toolFindPath({ globPattern }) {
  try {
    const matches = await glob(globPattern, { nocase: true });
    return {
      success: true,
      result: matches.length > 0 ? matches.join("\n") : "(no matches)",
    };
  } catch (err) {
    return { success: false, error: `Failed to glob: ${err.message}` };
  }
}

async function toolMovePath({ source, destination }) {
  const ok = await askUser(`Move \`${source}\` → \`${destination}\`?`);
  if (!ok) return { success: false, error: "User denied" };

  try {
    await mkdir(dirname(destination), { recursive: true });
    execSync(`mv "${source}" "${destination}"`, { timeout: 10000 });
    return { success: true, result: `Moved ${source} → ${destination}` };
  } catch (err) {
    return { success: false, error: `Failed to move: ${err.message}` };
  }
}

async function toolDeletePath({ path }) {
  const ok = await askUser(`Delete \`${path}\`?`);
  if (!ok) return { success: false, error: "User denied" };

  try {
    execSync(`rm -rf "${path}"`, { timeout: 10000 });
    return { success: true, result: `Deleted: ${path}` };
  } catch (err) {
    return { success: false, error: `Failed to delete: ${err.message}` };
  }
}

async function toolGetFileInfo({ path }) {
  try {
    const s = await stat(path);
    const type = s.isDirectory() ? "directory" : s.isFile() ? "file" : "other";
    return {
      success: true,
      result: `Path: ${path}\nType: ${type}\nSize: ${s.size} bytes\nModified: ${s.mtime.toISOString()}`,
    };
  } catch (err) {
    return { success: false, error: `Failed to stat: ${err.message}` };
  }
}

async function toolGlob({ pattern }) {
  try {
    const matches = await glob(pattern, { nodir: false });
    return {
      success: true,
      result: matches.length > 0 ? matches.join("\n") : "(no matches)",
    };
  } catch (err) {
    return { success: false, error: `Failed to glob: ${err.message}` };
  }
}

// ─── Tool definitions ────────────────────────────────────────────────────────

export const tools = {
  read_file: {
    description:
      "Read the contents of a file at the given path. Returns the full file content.",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to the file to read" },
      },
      required: ["path"],
    },
    handler: toolReadFile,
  },
  read_file_range: {
    description:
      "Read a specific range of lines from a file. Useful for large files.",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to the file" },
        startLine: {
          type: "number",
          description: "Starting line number (1-based)",
        },
        endLine: {
          type: "number",
          description: "Ending line number (inclusive)",
        },
      },
      required: ["path"],
    },
    handler: toolReadFileRange,
  },
  write_file: {
    description:
      "Write content to a file. Creates parent directories if needed. Prompts for confirmation.",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to the file to write" },
        content: {
          type: "string",
          description: "Content to write to the file",
        },
      },
      required: ["path", "content"],
    },
    handler: toolWriteFile,
  },
  edit_file: {
    description:
      "Edit a file by finding and replacing text. Prompts for confirmation.",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to the file to edit" },
        oldString: {
          type: "string",
          description: "Text to find (must exist in file)",
        },
        newString: { type: "string", description: "Replacement text" },
      },
      required: ["path", "oldString", "newString"],
    },
    handler: toolEditFile,
  },
  create_directory: {
    description:
      "Create a directory (and parents if needed). Prompts for confirmation.",
    input_schema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Path of the directory to create",
        },
      },
      required: ["path"],
    },
    handler: toolCreateDirectory,
  },
  list_directory: {
    description: "List files and directories in a given path.",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path of the directory to list" },
      },
      required: ["path"],
    },
    handler: toolListDirectory,
  },
  bash: {
    description:
      "Execute a bash command. Prompts for confirmation before running.",
    input_schema: {
      type: "object",
      properties: {
        command: { type: "string", description: "The bash command to execute" },
        cwd: {
          type: "string",
          description: "Working directory for the command (default: cwd)",
        },
      },
      required: ["command"],
    },
    handler: toolBash,
  },
  grep: {
    description: "Search file contents with a regex pattern.",
    input_schema: {
      type: "object",
      properties: {
        pattern: { type: "string", description: "Regex pattern to search for" },
        include: {
          type: "string",
          description: 'Glob pattern to filter files (e.g. "*.nix")',
        },
        path: {
          type: "string",
          description: "Path to search in (default: current dir)",
        },
      },
      required: ["pattern"],
    },
    handler: toolGrep,
  },
  find_path: {
    description: "Find files matching a glob pattern.",
    input_schema: {
      type: "object",
      properties: {
        globPattern: {
          type: "string",
          description: 'Glob pattern to match files (e.g. "**/*.nix")',
        },
      },
      required: ["globPattern"],
    },
    handler: toolFindPath,
  },
  move_path: {
    description:
      "Move or rename a file or directory. Prompts for confirmation.",
    input_schema: {
      type: "object",
      properties: {
        source: { type: "string", description: "Source path" },
        destination: { type: "string", description: "Destination path" },
      },
      required: ["source", "destination"],
    },
    handler: toolMovePath,
  },
  delete_path: {
    description:
      "Delete a file or directory (recursively). Prompts for confirmation.",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to delete" },
      },
      required: ["path"],
    },
    handler: toolDeletePath,
  },
  get_file_info: {
    description:
      "Get metadata about a file or directory (type, size, modified time).",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to the file or directory" },
      },
      required: ["path"],
    },
    handler: toolGetFileInfo,
  },
  glob: {
    description:
      "Find files matching a pattern using glob syntax. Returns all matching paths.",
    input_schema: {
      type: "object",
      properties: {
        pattern: {
          type: "string",
          description: 'Glob pattern (e.g. "**/*.nix", "src/**/*.ts")',
        },
      },
      required: ["pattern"],
    },
    handler: toolGlob,
  },
};
