const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('index.html');
const sample = JSON.parse(read('examples/ga34-o17-minutes-links.json'));
const [relationshipId] = Object.keys(sample.entries);

function reader() {
  const context = vm.createContext({ URL, localStorage: new Map(), sample: structuredClone(sample), relationshipId });
  context.localStorage.setItem = context.localStorage.set.bind(context.localStorage);
  vm.runInContext(html.match(/^function esc\(s\).*$/m)[0]
    + html.slice(html.indexOf('const PACK_FORMAT'), html.indexOf('(function restore(){'))
    + html.slice(html.indexOf('function importPack('), html.indexOf('/* curated chapters')), context);
  return expr => vm.runInContext(expr, context);
}

test('the sample augments only the exact existing relationship and removal hides its links', () => {
  const run = reader();
  assert.equal(run('minutesLinksHtml(relationshipId)'), '');
  assert.equal(run('importPack(sample).n'), 1);
  const links = run('minutesLinksHtml(relationshipId)');
  assert.match(links, /printed p\. 207.*printed p\. 197/);
  assert.match(links, /#page=209/);
  assert.match(links, /#page=199/);
  assert.match(links, /GA34 Overture 17 Minutes pinpoints/);
  assert.equal(run('minutesLinksHtml(relationshipId.replace("21-4","21-5"))'), '');
  assert.equal(run('minutesLinksHtml(relationshipId.split("--")[1])'), '');
  run('MINUTES_LINK_PACKS.delete(sample.id); saveMinutesLinkPacks();');
  assert.equal(run('minutesLinksHtml(relationshipId)'), '');
  assert.equal(run('localStorage.get(MINUTES_LINK_STORAGE)'), '[]');
});

test('reimport replaces the same pack, escapes labels, and rejects non-HTTPS or credentialed URLs', () => {
  const run = reader();
  run('importPack(sample); sample.label="<b>Updated</b>"; importPack(sample)');
  assert.equal(run('MINUTES_LINK_PACKS.size'), 1);
  assert.match(run('minutesLinksHtml(relationshipId)'), /&lt;b&gt;Updated&lt;\/b&gt;/);
  for (const url of ['javascript:alert(1)', 'https://user:pass@example.org']) {
    assert.throws(() => run(`sample.entries[relationshipId][0].url=${JSON.stringify(url)}; importPack(sample)`), /HTTPS URL/);
  }
  assert.match(run('minutesLinksHtml(relationshipId)'), /#page=209/);
});
