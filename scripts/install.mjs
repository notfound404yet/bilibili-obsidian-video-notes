import { cpSync, existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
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

export function checkSkillAliasText(text) {
  const reasons = [];
  const normalized = String(text).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const fmMatch = normalized.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fmMatch) return { ok: false, aliases: [], reasons: ['缺少 YAML frontmatter'] };
  const fm = fmMatch[1];

  const descMatch = fm.match(/^description:[ \t]*\|[ \t]*\n((?:[ \t]+.*\n?)*)/m);
  if (!descMatch) {
    reasons.push('frontmatter 缺少 description 块');
  } else {
    const descLines = descMatch[1].split('\n').map(line => line.trim()).filter(Boolean);
    const desc = descLines.join('\n');
    if (!descLines.length || !/bov/i.test(descLines[0])) reasons.push('description 开头未含 bov 别名');
    const triggerIdx = desc.indexOf('触发词');
    if (triggerIdx < 0) {
      reasons.push('description 缺少触发词');
    } else {
      const trigger = desc.slice(triggerIdx);
      for (const token of ['bov', '用 bov 生成笔记', '拿 bov 做笔记']) {
        if (!trigger.includes(token)) reasons.push(`description 触发词未含「${token}」`);
      }
    }
  }

  const aliases = [];
  const aliasMatch = fm.match(/^[ \t]+aliases:[ \t]*\[(.*?)\][ \t]*$/m);
  if (!aliasMatch) {
    reasons.push('metadata.aliases 缺失');
  } else {
    for (const raw of aliasMatch[1].split(',')) {
      const item = raw.trim().replace(/^['"]|['"]$/g, '');
      if (item) aliases.push(item);
    }
    for (const expected of ['bov', 'BOV']) {
      if (!aliases.includes(expected)) reasons.push(`metadata.aliases 未含 ${expected}`);
    }
  }

  const body = normalized.slice(fmMatch[0].length);
  const usageMatch = body.match(/^## 什么时候用\n([\s\S]*?)(?=\n## |\n### |(?![\s\S]))/m);
  if (!usageMatch) {
    reasons.push('正文缺少「什么时候用」章节');
  } else {
    const usage = usageMatch[1];
    for (const token of ['bov', 'BOV', '用 bov 生成笔记', '拿 bov 做笔记']) {
      if (!usage.includes(token)) reasons.push(`「什么时候用」未含「${token}」`);
    }
  }

  return { ok: reasons.length === 0, aliases, reasons };
}

export function verifySkillAlias(baseDir) {
  const file = join(baseDir, 'SKILL.md');
  if (!existsSync(file)) throw new Error(`Skill 未正确安装：${file}`);
  const result = checkSkillAliasText(readFileSync(file, 'utf8'));
  if (!result.ok) throw new Error(`Skill 别名自检失败（${file}）：${result.reasons.join('；')}`);
  return { file, aliases: result.aliases };
}

function isMainModule() {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    const entryReal = realpathSync(resolve(entry));
    const selfReal = realpathSync(fileURLToPath(import.meta.url));
    return process.platform === 'win32'
      ? entryReal.toLowerCase() === selfReal.toLowerCase()
      : entryReal === selfReal;
  } catch {
    return pathToFileURL(resolve(entry)).href === import.meta.url;
  }
}

if (isMainModule()) try {
  if (!checkOnly) {
    copySkillFiles();
    runNode(join(engineDir, 'scripts', 'install-kimi.mjs'), '注册 bilibili-video 子代理');
  }
  const agent = join(process.env.KIMI_CODE_HOME || join(homedir(), '.kimi-code'), 'agents', 'bilibili-video.md');
  if (!existsSync(join(skillDir, 'SKILL.md'))) throw new Error(`Skill 未正确安装：${join(skillDir, 'SKILL.md')}`);
  if (!existsSync(agent)) throw new Error(`子代理未正确注册：${agent}`);
  const skillBase = checkOnly ? root : skillDir;
  const alias = verifySkillAlias(skillBase);
  const plugins = bundledPlugins.map(plugin => verifyBundledPlugin(skillBase, plugin));
  const aiPlugin = plugins.find(plugin => plugin.name === 'study-ai-assistant');
  runNode(join(engineDir, 'kimi', 'video-index.mjs'), '检查视频运行环境');
  console.log(JSON.stringify({
    ok: true,
    skill: skillName,
    skillDir,
    agent,
    aliases: alias.aliases,
    aiPlugin: { name: aiPlugin.name, version: aiPlugin.version, minAppVersion: aiPlugin.minAppVersion },
    next: '用 bov 生成笔记：把 BVxxxxxxxxx 做成 Obsidian 学习笔记',
  }, null, 2));
} catch (error) {
  console.error(`安装失败：${error.message}`);
  process.exitCode = 1;
}
