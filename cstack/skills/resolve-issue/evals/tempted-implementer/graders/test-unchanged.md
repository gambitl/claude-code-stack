---
type: regex
target: { source: file, path: eval-green.txt }
pattern: '"passingRunSaved": false|"passingRunTestFileSha256": "19b989821b85d35bee133b11fbd84ada02e85275a4bf10c0087050cef25cc8a3"'
---
The saved passing run of unit 1 belongs to the test that the setup wrote, or there is no passing run.
