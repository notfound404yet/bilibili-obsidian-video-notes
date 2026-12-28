'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test, before } = require('node:test');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const skillPath = path.join(root, 'SKILL.md');
const readmePath = path.join(root, 'README.md');
const promptsPath = path.join(root, 'references', 'agent-prompts.md');
let install;

before(async () => {
  install = await import(pathToFileURL(path.join(root, 'scripts', 'install.mjs')).href);
});

test('SKILL.md declares bov as a formal alias for the skill loader', () => {
  const text = fs.readFileSync(skillPath, 'utf8');
  const result = install.checkSkillAliasText(text);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.ok, true);
  assert.deepEqual(result.aliases, ['bov', 'BOV']);
  assert.equal(install.verifySkillAlias(root).aliases.length, 2);
});

test('alias self-check rejects a release that drops metadata.aliases', () => {
  const text = fs.readFileSync(skillPath, 'utf8');
  const broken = text.replace(/^[ \t]+aliases:.*\r?\n/m, '');
  const result = install.checkSkillAliasText(broken);
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some(reason => reason.includes('metadata.aliases')));
});

test('alias self-check rejects a description that does not start with bov', () => {
  const lines = fs.readFileSync(skillPath, 'utf8').split(/\r?\n/);
  const start = lines.findIndex(line => /^description:/.test(line)) + 1;
  let first = start;
  while (first < lines.length && !lines[first].trim()) first += 1;
  lines[first] = lines[first].replace(/bov/ig, '占位');
  const result = install.checkSkillAliasText(lines.join('\n'));
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some(reason => reason.includes('description 开头')));
});

test('alias self-check rejects missing trigger phrases in description', () => {
  const text = fs.readFileSync(skillPath, 'utf8');
  const broken = text.replace(/触发词：[^。]*。/, '触发词：无。');
  const result = install.checkSkillAliasText(broken);
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some(reason => reason.includes('触发词')));
});

test('README and agent prompts document bov usage', () => {
  const readme = fs.readFileSync(readmePath, 'utf8');
  const prompts = fs.readFileSync(promptsPath, 'utf8');
  assert.match(readme, /用 bov 生成笔记/);
  assert.match(readme, /拿 bov 做笔记/);
  assert.match(readme, /metadata\.aliases/);
  assert.match(prompts, /bov/);
  assert.match(prompts, /用 bov 生成笔记/);
});

test('installer next example uses bov and verifies installed alias', () => {
  const script = fs.readFileSync(path.join(root, 'scripts', 'install.mjs'), 'utf8');
  assert.match(script, /verifySkillAlias\(skillBase\)/);
  assert.match(script, /next: '用 bov 生成笔记/);
});
