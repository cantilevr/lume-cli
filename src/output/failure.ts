export type ExitCode = 1 | 2 | 3;

export type Problem = {
  status: number | null;
  code: string;
  params: Record<string, unknown>;
  errors: { field: string; code: string; params: Record<string, unknown> }[];
};

export class Failure extends Error {
  readonly code: string;
  readonly exitCode: ExitCode;
  readonly traceId: string | null;
  readonly problem: Problem | null;

  constructor(
    code: string,
    exitCode: ExitCode,
    sentence: string,
    fromApi: { traceId: string | null; problem: Problem } | null = null,
  ) {
    super(sentence);
    this.code = code;
    this.exitCode = exitCode;
    this.traceId = fromApi?.traceId ?? null;
    this.problem = fromApi?.problem ?? null;
  }
}
