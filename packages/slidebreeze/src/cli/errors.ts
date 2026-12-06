/**
 * A problem the person running the command can fix: the CLI prints the message alone, without a
 * stack trace, and exits with code 1. Other errors (a broken manifest, a slide that does not
 * compile) are printed the same way; this class only marks errors raised by the CLI itself.
 */
export class CliError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CliError";
  }
}
