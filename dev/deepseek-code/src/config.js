import Conf from "conf";

const config = new Conf({
  projectName: "deepseek-code",
  schema: {
    apiKey: {
      type: "string",
      default: "",
    },
    model: {
      type: "string",
      default: "deepseek-v4-pro",
    },
    maxTokens: {
      type: "number",
      default: 65536,
    },
    autoApprove: {
      type: "boolean",
      default: false,
    },
    projectRoot: {
      type: "string",
      default: process.cwd(),
    },
  },
});

export function getApiKey() {
  return (
    process.env.DEEPSEEK_API_KEY ||
    process.env.ANTHROPIC_API_KEY ||
    process.env.DEEP_SEEK_API_KEY ||
    config.get("apiKey")
  );
}

export function setApiKey(key) {
  config.set("apiKey", key);
}

export function getModel() {
  return process.env.DEEPSEEK_MODEL || config.get("model");
}

export function setModel(model) {
  config.set("model", model);
}

export function getMaxTokens() {
  return parseInt(
    process.env.DEEPSEEK_MAX_TOKENS || config.get("maxTokens"),
    10,
  );
}

export function isAutoApprove() {
  const envVal = process.env.DEEPSEEK_AUTO_APPROVE;
  if (envVal === "true" || envVal === "1" || envVal === "yes") return true;
  return config.get("autoApprove");
}

export function setAutoApprove(val) {
  config.set("autoApprove", val);
}

export function setMaxTokens(val) {
  config.set("maxTokens", val);
}

export function getProjectRoot() {
  return config.get("projectRoot");
}
