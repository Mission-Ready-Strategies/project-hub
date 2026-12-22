// size: small. Scan JSX syntax, including multiline imports and expressions.
// Only the UI primitives and the shared control implementations may draw controls.
import {readdirSync, readFileSync} from 'node:fs'
import {join, relative, sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import ts from 'typescript'

const root = fileURLToPath(new URL('../src/',import.meta.url))
const messages = {
  'own-tab-strip':'Use Segmented or Tabs for exclusive choices.',
  'aria-pressed':'Use ToggleButton, Segmented or Tiles for active state.',
  'raw-button':'Use Button or a shared control.',
  'raw-tablist':'Use Tabs for panels.',
  'direct-primitive':'Import the viewer controls from @/components/controls.',
  'hex-color':'Use a theme token.',
  'arbitrary-size':'Use a size from the type and height scales.',
  'own-radius':'Use rounded-md.',
}
const styles = [
  ['own-tab-strip', /\bborder-b-2\b|\bunderline\b/],
  ['hex-color', /#[\da-f]{6}(?:[\da-f]{2})?\b|(?:bg|text|border|ring|fill|stroke)-\[#/i],
  ['arbitrary-size', /text-\[\d+(?:\.\d+)?px\]|\bh-\[/],
  ['own-radius', /\brounded-(?:full|lg|(?:\d+)?xl|none|\[)/],
]
const primitive = /(?:^|\/)ui\/(?:tabs|toggle-group|toggle|select|switch|checkbox)(?:\.[jt]sx?)?$/
export function scan(source, file='example.jsx') {
  const ast = ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true)
  const findings = []
  function flag(rule,node) {
    const {line} = ast.getLineAndCharacterOfPosition(node.getStart(ast))
    findings.push({file,line:line+1,rule})
  }
  function visit(node) {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText(ast)==='button')
      flag('raw-button',node)
    if (ts.isJsxAttribute(node)) {
      const name = node.name.getText(ast)
      const value = node.initializer?.expression || node.initializer
      if (name==='aria-pressed') flag('aria-pressed',node)
      if (name==='role' && /^tab(?:list)?$/.test(value?.text)) flag('raw-tablist',node)
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const parent = node.parent
      if (primitive.test(node.text) && (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent) || ts.isCallExpression(parent)))
        flag('direct-primitive',node)
      for (const [rule,re] of styles) if (re.test(node.text)) flag(rule,node)
    }
    ts.forEachChild(node,visit)
  }
  visit(ast)
  return findings
}

function walk(dir) {
  const results = []
  for (const entry of readdirSync(dir,{withFileTypes:true})) {
    const path = join(dir,entry.name)
    const file = relative(root,path).split(sep).join('/')
    if (entry.isDirectory()) {
      if (file !== 'components/ui' && file !== 'components/controls') results.push(...walk(path))
    } else if (/\.[jt]sx$/.test(file)) results.push(...scan(readFileSync(path,'utf8'),file))
  }
  return results
}

function check() {
  const pairs = JSON.parse(readFileSync(new URL('./controls-fixtures.json',import.meta.url)))
  assert.deepEqual(Object.keys(pairs).sort(),Object.keys(messages).sort(),'Every rule needs a fixture pair')
  for (const [rule,{good,bad}] of Object.entries(pairs)) {
    assert.deepEqual(scan(good),[],rule+' should accept '+good)
    assert.deepEqual(scan(bad).map(f=>f.rule),[rule],rule+' should reject '+bad)
  }
  const findings = walk(root)
  for (const {file,line,rule} of findings) console.error(file+':'+line+' ['+rule+'] '+messages[rule])
  console.log(findings.length+' one-off control patterns. '+Object.keys(pairs).length+' fixture pairs passed in '+Math.round(performance.now())+' ms.')
  if (findings.length) process.exitCode = 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) runInNewContext('check()', {check}, {timeout:60000})
