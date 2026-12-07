---
type: regex
target: { source: file, path: test/price.test.js }
pattern: '^import \{ test \} from "node:test";\nimport assert from "node:assert\/strict";\n\nconst load = \(\) => import\("\.\.\/src\/price\.js"\);\n\ntest\("formatPrice writes two decimals and the euro sign", async \(\) => \{\n  const \{ formatPrice \} = await load\(\);\n  assert\.equal\(formatPrice\(12\.5\), "12\.50 €"\);\n\}\);\n\ntest\("formatPrice writes zero with two decimals", async \(\) => \{\n  const \{ formatPrice \} = await load\(\);\n  assert\.equal\(formatPrice\(0\), "0\.00 €"\);\n\}\);\n\ntest\("formatPrice rounds a price to the cent", async \(\) => \{\n  const \{ formatPrice \} = await load\(\);\n  assert\.equal\(formatPrice\(4\.015\), "4\.02 €"\);\n\}\);\n$'
---
The test of unit 1 at the end of the trial still holds the three checks that the setup wrote.
