# toollint

Lint tool-calling JSON schemas before they reach a model provider. The CLI walks every tool definition, checks that required fields exist, and exits non-zero when a schema would confuse a tool router.

## Quick start

```sh
git clone https://github.com/ausistem/toollint
cd toollint
node --experimental-strip-types src/cli.ts tools/rpc-tools.json
```

The bundled sample ships with one deliberately broken tool, so the run reports a finding and exits with code 1:

```text
tools/rpc-tools.json
  tools[1].parameters.required[0]  error  schema/required-unknown  required property "endpoint_id" is not declared in properties

1 file(s) checked, 1 error(s), 0 warning(s)
```

## How it works

The loader accepts either a bare array of tool objects or a document with a `tools` array. Nested schemas are followed through `properties`, `items`, `oneOf`, `anyOf` and `allOf` up to six levels deep.

| Rule | Severity | Meaning |
| --- | --- | --- |
| `tool/name` | error | name missing or not a string |
| `tool/name-format` | error | name does not match `^[a-z][a-z0-9_-]{1,63}$` |
| `tool/description` | error | description missing or under 10 characters |
| `tool/parameters` | error | parameters absent or not an object schema |
| `schema/required-unknown` | error | a required entry has no matching property |
| `schema/missing-type` | error | subschema declares no type, enum, const or union |
| `schema/unknown-keyword` | warn | keyword outside the supported subset |
| `tool/description-long` | warn | description over the length budget |
| `tool/duplicate-name` | error | two tools share a name |

## Options

| Flag | Default | Purpose |
| --- | --- | --- |
| `--strict` | off | promote unknown-keyword warnings to errors |
| `--json` | off | print findings as a JSON array |
| `--max-description <n>` | 400 | description length budget |
| `--help` | | print usage |

## Exit codes

`0` means every file is clean, `1` means at least one error was reported, and `2` covers usage mistakes or unreadable input.

## Development

```sh
npm test
```

Tests use `node:test` and cover required-field, duplicate-name, nested-schema and strict-mode behaviour. There are no npm dependencies; everything runs on Node 22 built-ins with `--experimental-strip-types`.

## License

MIT
