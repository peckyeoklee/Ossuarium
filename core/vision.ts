// Read: the injected reader. Core holds no model SDK and no key; the app supplies the function.
import { CONFIRM_BELOW, assertPart, type Part } from "./types";

export interface Reading {
  parts: Part[];
  /** "replayed" for a fixture or recorded answer, so demos and tests are labelled. */
  label?: "replayed";
  /** the default reader sets this: every part waits for the user. */
  confirmAll?: boolean;
}
export type Reader = (picture: unknown) => Promise<Reading>;

export const READ_TIMEOUT_MS = 15_000;

export class ReadError extends Error {
  constructor(
    readonly kind: "timeout" | "failed",
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "ReadError";
  }
}

export const needsConfirm = (confidence: number): boolean => confidence < CONFIRM_BELOW;

/** Default reader: the picture is a list of parts the user typed (or nothing); every part needs confirming. */
export const confirmAllReader: Reader = async (picture) => ({
  parts: Array.isArray(picture) ? (picture as Part[]) : [],
  confirmAll: true,
});

/** Always answers with the same parts, labelled "replayed". */
export const replayReader =
  (parts: Part[]): Reader =>
  async () => ({ parts, label: "replayed" });

/** Calls the reader with a timeout and checks what came back. Throws ReadError ("try again or use a sample"). */
export async function read(reader: Reader, picture: unknown, timeoutMs = READ_TIMEOUT_MS): Promise<Reading> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ReadError("timeout", `reader took longer than ${timeoutMs} ms; try again or use a sample`)), timeoutMs);
  });
  let reading: Reading;
  try {
    reading = await Promise.race([Promise.resolve().then(() => reader(picture)), timeout]);
  } catch (cause) {
    if (cause instanceof ReadError) throw cause;
    throw new ReadError("failed", "reader failed; try again or use a sample", { cause });
  } finally {
    clearTimeout(timer);
  }
  if (!reading || !Array.isArray(reading.parts)) throw new ReadError("failed", "reader returned no parts list; try again or use a sample");
  for (const p of reading.parts) assertPart(p);
  return { ...reading, parts: reading.parts.map((p) => ({ ...p, needsConfirm: reading.confirmAll === true || needsConfirm(p.confidence) })) };
}
