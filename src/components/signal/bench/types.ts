export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type BenchCategory = 'security' | 'schema' | 'tokens' | 'conformance' | 'performance';

export interface BenchFinding {
  ruleId: string;
  severity: Severity;
  category: BenchCategory;
  title: string;
  message: string;
  recommendation: string;
  toolName?: string;
}

export interface SeverityCounts {
  critical: number;
  high: number;
  medium: number;
  low: number;
  info: number;
}

export interface BenchSummary {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  total: number;
  counts: SeverityCounts;
}

export interface ToolMetrics {
  name: string;
  estimatedTokens: number;
  paramCount: number;
  requiredCount: number;
  hasDescription: boolean;
}

export interface BenchMetrics {
  connectMs: number;
  listToolsMs: number;
  toolCount: number;
  totalEstimatedTokens: number;
  tools: ToolMetrics[];
}

export interface BenchReport {
  server: {
    command?: string;
    name?: string;
    version?: string;
  };
  metrics: BenchMetrics;
  summary: BenchSummary;
  findings: BenchFinding[];
}

export interface McpToolDefinition {
  name: string;
  description?: string;
  inputSchema?: {
    type?: string;
    properties?: Record<string, Record<string, unknown>>;
    required?: string[];
    [key: string]: unknown;
  };
}

export interface BenchmarkOptions {
  fuzz?: boolean;
  maxStartupMs?: number;
  maxToolTokens?: number;
  maxTotalTokens?: number;
  timeoutMs?: number;
}
