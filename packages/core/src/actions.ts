import type { Command, CommandAction } from "./types.js";

/** An action row is a command that, when run, pushes a page or runs the action. */
export function commandFromAction(action: CommandAction): Command {
  if (action.type === "submenu") {
    const children = action.actions.map(commandFromAction);
    return {
      id: action.id,
      title: action.title,
      shortcut: action.shortcut,
      disabled: action.disabled === true,
      run: () => ({
        type: "push",
        target: "actions",
        page: { id: action.id, kind: "list", title: action.title, commands: children },
      }),
    };
  }
  if (action.type === "view") {
    return {
      id: action.id,
      title: action.title,
      shortcut: action.shortcut,
      disabled: action.disabled === true,
      run: () => ({ type: "push", target: "main", page: action.page }),
    };
  }
  return {
    id: action.id,
    title: action.title,
    shortcut: action.shortcut,
    destructive: action.destructive,
    disabled: action.disabled === true,
    run: action.run,
  };
}
