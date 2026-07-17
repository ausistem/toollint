export type Severity = "error" | "warn";

export interface Finding {
  rule: string;
  severity: Severity;
  where: string;
  message: string;
}

export interface LintOptions {
  strict: boolean;
  maxDescription: number;
}

export const defaultOptions: LintOptions = {
  strict: false,
  maxDescription: 400,
};

const NAME_PATTERN = /^[a-z][a-z0-9_-]{1,63}$/;
const JSON_TYPES = ["object", "array", "string", "number", "integer", "boolean", "null"];
const SCHEMA_KEYWORDS = new Set([
  "type",
  "properties",
  "required",
  "description",
  "enum",
  "items",
  "default",
  "minimum",
  "maximum",
  "minLength",
  "maxLength",
  "pattern",
  "additionalProperties",
  "oneOf",
  "anyOf",
  "allOf",
  "const",
  "format",
  "title",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function describe(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function add(findings: Finding[], rule: string, where: string, message: string, severity: Severity = "error"): void {
  findings.push({ rule, severity, where, message });
}

function checkSchema(schema: unknown, where: string, findings: Finding[], options: LintOptions, depth: number): void {
  if (depth > 6) {
    add(findings, "schema/depth", where, "schema nesting exceeds six levels");
    return;
  }
  if (!isRecord(schema)) {
    add(findings, "schema/type", where, `schema must be an object, found ${describe(schema)}`);
    return;
  }
  for (const key of Object.keys(schema)) {
    if (!SCHEMA_KEYWORDS.has(key)) {
      const severity: Severity = options.strict ? "error" : "warn";
      add(findings, "schema/unknown-keyword", where, `unknown keyword "${key}"`, severity);
    }
  }
  const hasType = schema.type !== undefined;
  const hasAlternative =
    schema.enum !== undefined ||
    schema.const !== undefined ||
    schema.oneOf !== undefined ||
    schema.anyOf !== undefined;
  if (!hasType && !hasAlternative) {
    add(findings, "schema/missing-type", where, "schema declares no type, enum, const, oneOf or anyOf");
  }
  if (hasType && (typeof schema.type !== "string" || !JSON_TYPES.includes(schema.type))) {
    add(findings, "schema/type-value", where, `type must be one of ${JSON_TYPES.join(", ")}`);
  }
  if (schema.enum !== undefined && (!Array.isArray(schema.enum) || schema.enum.length === 0)) {
    add(findings, "schema/enum", where, "enum must be a non-empty array");
  }
  const properties = isRecord(schema.properties) ? schema.properties : undefined;
  if (schema.required !== undefined) {
    if (!Array.isArray(schema.required)) {
      add(findings, "schema/required", where, "required must be an array of property names");
    } else {
      for (const name of schema.required) {
        if (typeof name !== "string") {
          add(findings, "schema/required-entry", where, "required entries must be strings");
        } else if (properties === undefined || !Object.hasOwn(properties, name)) {
          add(findings, "schema/required-unknown", where, `required property "${name}" is not declared in properties`);
        }
      }
    }
  }
  if (properties !== undefined) {
    for (const [name, child] of Object.entries(properties)) {
      checkSchema(child, `${where}.properties.${name}`, findings, options, depth + 1);
    }
  }
  if (schema.items !== undefined) {
    checkSchema(schema.items, `${where}.items`, findings, options, depth + 1);
  }
  for (const key of ["oneOf", "anyOf", "allOf"] as const) {
    const branch = schema[key];
    if (Array.isArray(branch)) {
      branch.forEach((child, index) =>
        checkSchema(child, `${where}.${key}[${index}]`, findings, options, depth + 1),
      );
    }
  }
}

export function lintTool(tool: unknown, where: string, options: LintOptions = defaultOptions): Finding[] {
  const findings: Finding[] = [];
  if (!isRecord(tool)) {
    add(findings, "tool/type", where, `tool must be an object, found ${describe(tool)}`);
    return findings;
  }
  if (typeof tool.name !== "string") {
    add(findings, "tool/name", where, "name is required and must be a string");
  } else if (!NAME_PATTERN.test(tool.name)) {
    add(findings, "tool/name-format", where, `name "${tool.name}" must match ${NAME_PATTERN.source}`);
  }
  if (typeof tool.description !== "string") {
    add(findings, "tool/description", where, "description is required and must be a string");
  } else {
    if (tool.description.trim().length < 10) {
      add(findings, "tool/description", where, "description should be at least 10 characters");
    }
    if (tool.description.length > options.maxDescription) {
      add(findings, "tool/description-long", where, `description exceeds ${options.maxDescription} characters`, "warn");
    }
  }
  if (tool.parameters === undefined) {
    add(findings, "tool/parameters", where, "parameters block is required");
  } else {
    if (!isRecord(tool.parameters) || tool.parameters.type !== "object") {
      add(findings, "tool/parameters", where, "parameters must be an object schema");
    }
    checkSchema(tool.parameters, `${where}.parameters`, findings, options, 0);
  }
  return findings;
}

export function lintDocument(raw: unknown, options: LintOptions = defaultOptions): Finding[] {
  const tools = Array.isArray(raw) ? raw : isRecord(raw) && Array.isArray(raw.tools) ? raw.tools : null;
  if (tools === null) {
    return [
      {
        rule: "document/shape",
        severity: "error",
        where: "document",
        message: "expected an array of tools or an object with a tools array",
      },
    ];
  }
  const findings: Finding[] = [];
  const seen = new Set<string>();
  tools.forEach((tool, index) => {
    const where = `tools[${index}]`;
    findings.push(...lintTool(tool, where, options));
    if (isRecord(tool) && typeof tool.name === "string") {
      if (seen.has(tool.name)) {
        add(findings, "tool/duplicate-name", where, `duplicate tool name "${tool.name}"`);
      }
      seen.add(tool.name);
    }
  });
  return findings;
}
