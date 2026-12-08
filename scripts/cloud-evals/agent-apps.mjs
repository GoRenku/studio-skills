// How each AI app runs one cloud eval headless, with the Renku plugin's
// skills and, when the case has Renku Cloud, two MCP servers: Renku Cloud (the
// launcher's local Worker) and the fictional acme provider's own server.
// Nothing is installed into the person's own Claude Code or Codex settings.
// Each app's shell commands run in its own sandbox: they may write only in the
// eval workspace and the folders the case adds, such as the eval's Project
// Library on the computer, and Claude Code's may reach only loopback, where
// the launcher listens. Each app also says how to read its final answer.
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** The name the provider's MCP server has in both apps; requests refer to it. */
export const PROVIDER_MCP_NAME = 'acme-media';

/** Where `codex exec` writes the agent's last message in the run folder. */
const CODEX_LAST_MESSAGE_FILE = 'codex-last-message.txt';

/**
 * Claude Code's session settings: Bash runs in Claude Code's sandbox, which
 * keeps writes in the workspace and lets the network reach loopback only.
 */
export const CLAUDE_CODE_SETTINGS = {
  sandbox: {
    enabled: true,
    autoAllowBashIfSandboxed: true,
    network: { allowedDomains: ['127.0.0.1', 'localhost'], allowLocalBinding: true },
  },
};

/**
 * Claude Code loads the plugin folder for this session (`--plugin-dir`). Its
 * MCP servers come only from the eval's config (`--strict-mcp-config`), so
 * neither the person's own servers nor a local Renku join in; the strict
 * config also leaves out the plugin's own server, so Renku Cloud is named
 * there with the same address the plugin copy carries. The plugin folder is
 * also a working folder, so its reference files can be read without asking;
 * so is each of `writableFolders`, where the sandbox also lets Bash write.
 * User settings are not read (`--setting-sources project`). Edits inside the
 * workspace and the two MCP servers' tools are allowed; anything that would
 * ask is refused, as nobody is there to answer.
 */
export function claudeCodeArguments({ prompt, pluginFolder, mcpConfigFile, writableFolders = [], model, budgetUsd }) {
  return [
    '-p', prompt,
    '--output-format', 'stream-json', '--verbose',
    '--plugin-dir', pluginFolder, '--add-dir', pluginFolder, ...writableFolders,
    '--mcp-config', mcpConfigFile, '--strict-mcp-config',
    '--setting-sources', 'project',
    '--settings', JSON.stringify(CLAUDE_CODE_SETTINGS),
    '--permission-mode', 'acceptEdits',
    '--permission-prompts', 'none',
    '--allowed-tools', 'mcp__renku-cloud', `mcp__${PROVIDER_MCP_NAME}`,
    '--no-session-persistence',
    ...(model ? ['--model', model] : []),
    ...(budgetUsd ? ['--max-budget-usd', String(budgetUsd)] : []),
  ];
}

/**
 * `codex exec` cannot load a plugin folder for one run without installing it
 * into the person's Codex home, so the plugin's skills are given as the
 * workspace's own skills (`.agents/skills/`) and its MCP servers through `-c`.
 * The person's config.toml is not read, so their plugins and servers stay out.
 * Commands run in Codex's workspace-write sandbox with network on, so curl
 * reaches the launcher; `writableFolders` are writable too. Without Renku
 * Cloud (`mcpUrl` null) no MCP server is given. Each MCP server's tools run
 * without approval (`default_tools_approval_mode`), as Codex refuses an MCP
 * tool call that needs approval under `approval_policy="never"`. The last
 * message goes to `lastMessageFile`; nothing asks, as nobody is there to
 * answer.
 */
export function codexArguments({ prompt, workspace, mcpUrl, providerMcpUrl, writableFolders = [], lastMessageFile, model }) {
  return [
    'exec', '--json',
    '--skip-git-repo-check', '--ignore-user-config',
    '--sandbox', 'workspace-write',
    '-c', 'sandbox_workspace_write.network_access=true',
    '-c', 'approval_policy="never"',
    '--cd', workspace,
    ...writableFolders.flatMap((folder) => ['--add-dir', folder]),
    ...(mcpUrl ? [
      '-c', `mcp_servers.renku-cloud.url=${JSON.stringify(mcpUrl)}`,
      '-c', 'mcp_servers.renku-cloud.default_tools_approval_mode="approve"',
      '-c', `mcp_servers.${PROVIDER_MCP_NAME}.url=${JSON.stringify(providerMcpUrl)}`,
      '-c', `mcp_servers.${PROVIDER_MCP_NAME}.default_tools_approval_mode="approve"`,
    ] : []),
    ...(lastMessageFile ? ['--output-last-message', lastMessageFile] : []),
    ...(model ? ['--model', model] : []),
    prompt,
  ];
}

/** The `result` of the last result event in Claude Code's stream-json output, or null. */
export function claudeCodeFinalAnswer(transcript) {
  const results = transcript.split('\n').map(parseEvent).filter((event) => event?.type === 'result');
  return typeof results.at(-1)?.result === 'string' ? results.at(-1).result : null;
}

/** One stream-json line as an event; a line cut short when a run timed out is none. */
function parseEvent(line) {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

/**
 * Each app: the program it runs, the files and command line one eval needs
 * (`addresses` is null without Renku Cloud), and its final answer once it has
 * run, or null when it gave none.
 */
export const AGENT_APPS = {
  'claude-code': {
    program: 'claude',
    async prepare({ runFolder, workspace, pluginFolder, addresses, writableFolders, prompt, options }) {
      const mcpConfigFile = path.join(runFolder, 'claude-mcp.json');
      const mcpServers = addresses ? {
        'renku-cloud': { type: 'http', url: addresses.mcpUrl },
        [PROVIDER_MCP_NAME]: { type: 'http', url: addresses.providerMcpUrl },
      } : {};
      await writeFile(mcpConfigFile, `${JSON.stringify({ mcpServers }, null, 2)}\n`);
      return { cwd: workspace, args: claudeCodeArguments({ prompt, pluginFolder, mcpConfigFile, writableFolders, model: options.claudeModel, budgetUsd: options.claudeBudgetUsd }) };
    },
    async finalAnswer({ runFolder }) {
      return claudeCodeFinalAnswer(await readFile(path.join(runFolder, 'transcript.jsonl'), 'utf8'));
    },
  },
  codex: {
    program: 'codex',
    async prepare({ runFolder, workspace, pluginFolder, addresses, writableFolders, prompt, options }) {
      const skills = path.join(workspace, '.agents', 'skills');
      await mkdir(path.dirname(skills), { recursive: true });
      await cp(path.join(pluginFolder, 'skills'), skills, { recursive: true });
      return {
        cwd: workspace,
        args: codexArguments({
          prompt,
          workspace,
          mcpUrl: addresses?.mcpUrl ?? null,
          providerMcpUrl: addresses?.providerMcpUrl ?? null,
          writableFolders,
          lastMessageFile: path.join(runFolder, CODEX_LAST_MESSAGE_FILE),
          model: options.codexModel,
        }),
      };
    },
    async finalAnswer({ runFolder }) {
      return await readFile(path.join(runFolder, CODEX_LAST_MESSAGE_FILE), 'utf8').catch((error) => {
        if (error.code === 'ENOENT') return null;
        throw error;
      });
    },
  },
};
