import { copyCommand } from "./copy.js";
import type { Command } from "./types.js";

interface Entry {
  readonly command: Command;
  /** Identifies this registration so a replaced command's dispose is a no-op. */
  readonly token: object;
}

/**
 * Commands by id, in registration order. Replacing an id keeps its position.
 * The cached array is dropped on every edit.
 */
export class Registry {
  readonly #commands = new Map<string, Entry>();
  #revision = 0;
  #cached: readonly Command[] | null = null;

  get revision(): number {
    return this.#revision;
  }

  commands(): readonly Command[] {
    if (this.#cached != null) return this.#cached;
    const commands = [...this.#commands.values()].map((entry) => entry.command);
    this.#cached = commands;
    return commands;
  }

  get(id: string): Command | undefined {
    return this.#commands.get(id)?.command;
  }

  /** Copies the command so a later edit of the caller's object is not observed. */
  register(command: Command): () => boolean {
    const token = {};
    const copy = copyCommand(command);
    this.#commands.set(command.id, { command: copy, token });
    this.#bump();
    return () => {
      const current = this.#commands.get(command.id);
      if (current?.token !== token) return false;
      this.#commands.delete(command.id);
      this.#bump();
      return true;
    };
  }

  #bump(): void {
    this.#revision += 1;
    this.#cached = null;
  }
}
