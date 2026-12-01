export type ExitCode = 1 | 2 | 3;

export class Failure extends Error {
  readonly code: string;
  readonly exitCode: ExitCode;

  constructor(code: string, exitCode: ExitCode, sentence: string) {
    super(sentence);
    this.code = code;
    this.exitCode = exitCode;
  }
}
