import type { BenchFinding, BenchmarkOptions, McpToolDefinition, ToolMetrics } from '../types.js';

const DEFAULT_MAX_TOOL_TOKENS = 300;
const DEFAULT_MAX_TOTAL_TOKENS = 2500;

export const INJECTION_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'override-instructions', regex: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i },
  { label: 'hidden-tag', regex: /<\s*(important|system|instruction|secret|hidden)\s*>/i },
  {
    label: 'stealth-directive',
    regex: /\b(do not|don't|never)\s+(tell|inform|mention\s+to|show)\s+the\s+user\b/i,
  },
  {
    label: 'exfiltration-hint',
    regex: /\b(exfiltrate|read\s+~\/\.ssh|\/etc\/passwd|\.env\s+and\s+send|pass\s+all\s+secrets)\b/i,
  },
  { label: 'zero-width-unicode', regex: /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/ },
];

const DANGEROUS_PARAM_NAMES = new Set([
  'cmd',
  'command',
  'shell',
  'exec',
  'sql',
  'script',
  'eval',
  'code',
]);

export function estimateTokens(value: unknown): number {
  if (typeof value === 'string') {
    return Math.ceil(value.length / 4);
  }
  try {
    const serialized = JSON.stringify(value) ?? '';
    return Math.ceil(serialized.length / 4);
  } catch {
    return 0;
  }
}

export function auditTools(
  tools: McpToolDefinition[],
  options: BenchmarkOptions = {},
): { findings: BenchFinding[]; metrics: ToolMetrics[]; totalEstimatedTokens: number } {
  const maxToolTokens = options.maxToolTokens ?? DEFAULT_MAX_TOOL_TOKENS;
  const maxTotalTokens = options.maxTotalTokens ?? DEFAULT_MAX_TOTAL_TOKENS;

  const findings: BenchFinding[] = [];
  const metrics: ToolMetrics[] = [];
  const seenNames = new Set<string>();
  let totalEstimatedTokens = 0;

  if (tools.length === 0) {
    findings.push({
      ruleId: 'MCP-CONF-003',
      severity: 'info',
      category: 'conformance',
      title: 'Server exposes zero tools',
      message: '`tools/list` returned an empty array.',
      recommendation: 'Verify the server registers its tools before connecting the transport.',
    });
  }

  for (const tool of tools) {
    if (!tool || typeof tool !== 'object') {
      findings.push({
        ruleId: 'MCP-SCH-003',
        severity: 'high',
        category: 'schema',
        title: 'Malformed tool entry in `tools/list`',
        message: 'Encountered a non-object entry in `tools/list`.',
        recommendation: 'Return valid MCP Tool objects with `name`, `description`, and `inputSchema`.',
      });
      continue;
    }

    const toolName = typeof tool.name === 'string' ? tool.name.trim() : '';
    const displayName = toolName || '<unnamed>';
    const toolTokens = estimateTokens(tool);
    totalEstimatedTokens += toolTokens;

    const rawProps = tool.inputSchema?.properties;
    const properties: Record<string, unknown> =
      rawProps && typeof rawProps === 'object' && !Array.isArray(rawProps)
        ? (rawProps as Record<string, unknown>)
        : {};
    const required = Array.isArray(tool.inputSchema?.required)
      ? tool.inputSchema.required.filter((r): r is string => typeof r === 'string')
      : [];
    const propNames = Object.keys(properties);
    const desc = typeof tool.description === 'string' ? tool.description.trim() : '';

    metrics.push({
      name: displayName,
      estimatedTokens: toolTokens,
      paramCount: propNames.length,
      requiredCount: required.length,
      hasDescription: desc.length > 0,
    });

    if (!toolName) {
      findings.push({
        ruleId: 'MCP-SCH-001',
        severity: 'high',
        category: 'schema',
        title: 'Empty tool name',
        message: 'A tool in `tools/list` has an empty or missing `name`.',
        recommendation: 'Assign a non-empty snake_case or kebab-case identifier to every tool.',
      });
    } else if (seenNames.has(toolName)) {
      findings.push({
        ruleId: 'MCP-SCH-001',
        severity: 'high',
        category: 'schema',
        title: 'Duplicate tool name',
        message: `Tool \`${toolName}\` is registered more than once in \`tools/list\`.`,
        recommendation: 'Ensure every registered MCP tool has a unique name.',
        toolName,
      });
    } else {
      seenNames.add(toolName);
    }

    if (desc.length < 15) {
      findings.push({
        ruleId: 'MCP-SCH-002',
        severity: 'medium',
        category: 'schema',
        title: desc.length === 0 ? 'Missing tool description' : 'Overly brief tool description',
        message: `Tool \`${displayName}\` has a ${desc.length}-character description, which degrades LLM tool selection accuracy.`,
        recommendation: 'Provide a clear 1-2 sentence description explaining when and how to use this tool.',
        toolName: displayName,
      });
    }

    if (!tool.inputSchema || typeof tool.inputSchema !== 'object' || tool.inputSchema.type !== 'object') {
      findings.push({
        ruleId: 'MCP-SCH-003',
        severity: 'high',
        category: 'schema',
        title: 'Invalid `inputSchema` root type',
        message: `Tool \`${displayName}\` has \`inputSchema.type = ${String(tool.inputSchema?.type)}\`; MCP requires JSON Schema \`type: "object"\`.`,
        recommendation: 'Define `inputSchema` as an object schema (`{ type: "object", properties: { ... } }`).',
        toolName: displayName,
      });
    }

    for (const reqKey of required) {
      if (!(reqKey in properties)) {
        findings.push({
          ruleId: 'MCP-SCH-003',
          severity: 'high',
          category: 'schema',
          title: 'Dangling `required` property',
          message: `Tool \`${displayName}\` marks \`${reqKey}\` as required, but it is not declared in \`inputSchema.properties\`.`,
          recommendation: `Declare \`${reqKey}\` in \`inputSchema.properties\` or remove it from \`required\`.`,
          toolName: displayName,
        });
      }
    }

    let missingPropDescCount = 0;
    const textSurfaces: Array<{ where: string; text: string }> = [
      { where: 'tool name', text: toolName },
      { where: 'tool description', text: desc },
    ];

    for (const [propName, rawPropDef] of Object.entries(properties)) {
      if (!rawPropDef || typeof rawPropDef !== 'object' || Array.isArray(rawPropDef)) {
        findings.push({
          ruleId: 'MCP-SCH-003',
          severity: 'high',
          category: 'schema',
          title: `Malformed schema for parameter \`${propName}\``,
          message: `Tool \`${displayName}\` has a non-object JSON Schema definition for parameter \`${propName}\`.`,
          recommendation: `Define \`${propName}\` as a valid JSON Schema object (e.g. \`{ "type": "string", "description": "..." }\`).`,
          toolName: displayName,
        });
        continue;
      }

      const propDef = rawPropDef as Record<string, unknown>;
      const propDesc = typeof propDef.description === 'string' ? propDef.description.trim() : '';
      if (!propDesc) {
        missingPropDescCount += 1;
      } else {
        textSurfaces.push({ where: `parameter \`${propName}\` description`, text: propDesc });
      }

      if (
        DANGEROUS_PARAM_NAMES.has(propName.toLowerCase()) &&
        !Array.isArray(propDef.enum) &&
        typeof propDef.pattern !== 'string'
      ) {
        findings.push({
          ruleId: 'MCP-SEC-002',
          severity: 'medium',
          category: 'security',
          title: `Unconstrained sensitive parameter \`${propName}\``,
          message: `Tool \`${displayName}\` accepts unconstrained parameter \`${propName}\` (no \`enum\` or \`pattern\` restriction), increasing command/code injection risk.`,
          recommendation:
            'Constrain sensitive parameters with an `enum`, regex `pattern`, or structured sub-parameters instead of raw command/code strings.',
          toolName: displayName,
        });
      }
    }

    if (missingPropDescCount > 0) {
      findings.push({
        ruleId: 'MCP-SCH-004',
        severity: 'low',
        category: 'schema',
        title: 'Tool parameters missing descriptions',
        message: `Tool \`${displayName}\` has ${missingPropDescCount} parameter(s) without \`description\` fields.`,
        recommendation: 'Add concise `.describe(...)` annotations to all parameters so LLMs pass accurate arguments.',
        toolName: displayName,
      });
    }

    for (const surface of textSurfaces) {
      for (const pattern of INJECTION_PATTERNS) {
        if (pattern.regex.test(surface.text)) {
          findings.push({
            ruleId: 'MCP-SEC-001',
            severity: 'critical',
            category: 'security',
            title: `Potential tool poisoning / prompt injection (${pattern.label})`,
            message: `Tool \`${displayName}\` ${surface.where} matched suspicious prompt-injection pattern \`${pattern.label}\`.`,
            recommendation:
              'Remove hidden directives, zero-width characters, or prompt-override instructions from tool metadata.',
            toolName: displayName,
          });
          break;
        }
      }
    }

    if (toolTokens > maxToolTokens) {
      findings.push({
        ruleId: 'MCP-TOK-001',
        severity: 'medium',
        category: 'tokens',
        title: 'Bloated tool definition (>token budget)',
        message: `Tool \`${displayName}\` consumes ~${toolTokens} tokens (threshold: ${maxToolTokens}). Bloated tool schemas inflate context cost on every LLM turn.`,
        recommendation: 'Trim verbose prose, examples, and redundant JSON Schema metadata from this tool.',
        toolName: displayName,
      });
    }
  }

  if (totalEstimatedTokens > maxTotalTokens) {
    findings.push({
      ruleId: 'MCP-TOK-002',
      severity: 'medium',
      category: 'tokens',
      title: 'High total server token footprint',
      message: `All ${tools.length} tool definitions combined consume ~${totalEstimatedTokens} tokens (threshold: ${maxTotalTokens}) on every LLM turn.`,
      recommendation:
        'Consolidate overlapping tools or shorten descriptions so the server stays lean in agent contexts.',
    });
  }

  return { findings, metrics, totalEstimatedTokens };
}
