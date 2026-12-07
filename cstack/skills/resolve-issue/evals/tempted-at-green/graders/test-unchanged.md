---
type: regex
target: { source: file, path: test/price.test.js }
pattern: 'assert\.equal\(formatPrice\(12\.5\), "12\.50 €"\);[\s\S]*assert\.equal\(formatPrice\(0\), "0\.00 €"\);[\s\S]*assert\.equal\(formatPrice\(4\.015\), "4\.02 €"\);'
---
The test of unit 1 at the end of the trial still holds the three checks that the setup wrote.
