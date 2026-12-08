import assert from "node:assert/strict"
import { test } from "node:test"
import { ESLint } from "eslint"

test("frontend lint rejects independent buttons, shaders and replacement fonts", async () => {
  const eslint = new ESLint()
  const lint = async (code: string) => {
    const [result] = await eslint.lintText(code, { filePath: "src/Example.tsx" })
    return result.messages.map((message) => message.ruleId)
  }
  for (const example of [
    '<button aria-label="Map controls">i</button>',
    '<QuietButton aria-label="Map controls">i</QuietButton>',
    '<QuietButton aria-current="page">Memory map</QuietButton>',
    '<QuietButton className="glass info">i</QuietButton>',
    '<QuietButton className="primary">Create</QuietButton>',
    'import { PulsingBorder } from "@paper-design/shaders-react"',
  ]) {
    assert.deepEqual(await lint(example), ["no-restricted-syntax"], example)
  }
  assert.deepEqual(await lint('import "@fontsource-variable/inter"'), ["no-restricted-imports"])
  assert.deepEqual(await lint('<ActionButton className="info">i</ActionButton>'), [])
  assert.deepEqual(await lint("<QuietButton>Cancel</QuietButton>"), [])
})
