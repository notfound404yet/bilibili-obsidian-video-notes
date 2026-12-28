import { cpSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const skillName = 'bilibili-obsidian-video-notes';
const skillDir = join(homedir(), '.agents', 'skills', skillName);
const engineDir = join(root, 'vendor', 'bilibili-video');
const checkOnly = process.argv.includes('--check');
const bundledPlugins = [
  { name: 'study-notes-enhanced', version: '0.7.1' },
  { name: 'study-ai-assistant', version: '0.7.1' },
];
const pluginFiles = ['manifest.json', 'main.js', 'styles.css'];

function runNode(script, label) {
  const result = spawnSync(process.execPath, [script], { cwd: root, stdio: 'inherit', windowsHide: true });
  if (result.error || result.status !== 0) {
    throw new Error(`${label}失败：${result.error?.message || `退出码 ${result.status}`}`);
  }
}

function copySkillFiles() {
  if (resolve(root) === resolve(skillDir)) return;
  cpSync(root, skillDir, {
    recursive: true,
    filter(source) {
      return !source.split(/[\\/]/).some(part => ['node_modules', '.venv', 'tools', '.git', '__pycache__'].includes(part));
    },
  });
}

function verifyBundledPlugin(baseDir, { name, version }) {
  const dir = join(baseDir, 'assets', name);
  for (const file of pluginFiles) {
    if (!existsSync(join(dir, file))) throw new Error(`插件 ${name} 资产缺失：${join(dir, file)}`);
  }
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  } catch (error) {
    throw new Error(`插件 ${name} manifest.json 解析失败：${error.message}`);
  }
  if (manifest.id !== name) throw new Error(`插件 ${name} manifest.id=${JSON.stringify(manifest.id)}，应为 ${name}`);
  if (manifest.version !== version) throw new Error(`插件 ${name} manifest.version=${JSON.stringify(manifest.version)}，应为 ${version}`);
  if (manifest.isDesktopOnly !== false) throw new Error(`插件 ${name} manifest.isDesktopOnly 必须为 false`);
  if (typeof manifest.minAppVersion !== 'string' || !manifest.minAppVersion.trim()) throw new Error(`插件 ${name} manifest.minAppVersion 不能为空`);
  return { name, version: manifest.version, minAppVersion: manifest.minAppVersion };
}

try {
  if (!checkOnly) {
    copySkillFiles();
    runNode(join(engineDir, 'scripts', 'install-kimi.mjs'), '注册 bilibili-video 子代理');
  }
  const agent = join(process.env.KIMI_CODE_HOME || join(homedir(), '.kimi-code'), 'agents', 'bilibili-video.md');
  if (!existsSync(join(skillDir, 'SKILL.md'))) throw new Error(`Skill 未正确安装：${join(skillDir, 'SKILL.md')}`);
  if (!existsSync(agent)) throw new Error(`子代理未正确注册：${agent}`);
  const plugins = bundledPlugins.map(plugin => verifyBundledPlugin(checkOnly ? root : skillDir, plugin));
  const aiPlugin = plugins.find(plugin => plugin.name === 'study-ai-assistant');
  runNode(join(engineDir, 'kimi', 'video-index.mjs'), '检查视频运行环境');
  console.log(JSON.stringify({
    ok: true,
    skill: skillName,
    skillDir,
    agent,
    aiPlugin: { name: aiPlugin.name, version: aiPlugin.version, minAppVersion: aiPlugin.minAppVersion },
    next: '用 bilibili-obsidian-video-notes 把 BVxxxxxxxxx 做成 Obsidian 学习笔记',
  }, null, 2));
} catch (error) {
  console.error(`安装失败：${error.message}`);
  process.exitCode = 1;
}
