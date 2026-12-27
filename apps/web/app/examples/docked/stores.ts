import {
  type Command,
  type CommandAction,
  CommandStore,
  type PageInput,
} from "@cmdkey/react/store";

import { logActivity } from "./activity";

/**
 * Two independent stores for the page. Each is created once per mount and opened
 * immediately: a docked palette has no closed state.
 */

function pick(label: string, actions: readonly string[] = []): readonly CommandAction[] {
  return actions.map((title) => ({
    type: "run" as const,
    id: `${label}:${title.toLowerCase().replaceAll(" ", "-")}`,
    title,
    run: () => {
      logActivity(label, `${title}`);
    },
  }));
}

function inviteForm(): PageInput {
  return {
    id: "invite-form",
    kind: "form",
    title: "Invite a teammate",
    description: "They get an email with a link to join this workspace.",
    fields: [
      {
        id: "email",
        label: "Email",
        type: "email",
        required: true,
        validate: (value) =>
          typeof value === "string" && /^\S+@\S+\.\S+$/.test(value)
            ? undefined
            : "Enter a valid email address.",
      },
      {
        id: "role",
        label: "Role",
        type: "select",
        defaultValue: "member",
        options: [
          { value: "admin", label: "Admin" },
          { value: "member", label: "Member" },
          { value: "guest", label: "Guest" },
        ],
      },
      { id: "note", label: "Note", type: "textarea" },
      { id: "welcome", label: "Send a welcome email", type: "checkbox", defaultValue: true },
    ],
    submit: {
      type: "run",
      id: "invite-form:send",
      title: "Send invite",
      run: (values) => {
        logActivity("Invite", `Invited ${String(values?.email)} as ${String(values?.role)}`);
        return { type: "pop" };
      },
    },
  };
}

export interface Workspace {
  readonly store: CommandStore;
  /** The commands as registered, before any section is collapsed. */
  readonly commands: readonly Command[];
}

export function createWorkspace(): Workspace {
  const store = new CommandStore({ id: "docked-workspace", title: "Workspace" });
  const commands: Command[] = [
    {
      id: "go-inbox",
      title: "Inbox",
      subtitle: "12 unread messages",
      section: "Navigate",
      shortcut: "mod+shift+i",
      run: () => void logActivity("Navigate", "Went to Inbox"),
    },
    {
      id: "go-projects",
      title: "Projects",
      subtitle: "6 active, 2 archived",
      section: "Navigate",
      shortcut: "mod+shift+p",
      run: () => void logActivity("Navigate", "Went to Projects"),
    },
    {
      id: "go-calendar",
      title: "Calendar",
      subtitle: "Next: design review at 3pm",
      section: "Navigate",
      shortcut: "mod+shift+c",
      run: () => void logActivity("Navigate", "Went to Calendar"),
    },
    {
      id: "go-settings",
      title: "Settings",
      subtitle: "Workspace and account",
      section: "Navigate",
      shortcut: "mod+,",
      run: () => void logActivity("Navigate", "Went to Settings"),
    },
    {
      id: "new-document",
      title: "New document",
      subtitle: "Start from a blank page",
      section: "Create",
      shortcut: "mod+shift+d",
      keywords: ["page", "write"],
      run: () => void logActivity("Create", "Created a document"),
    },
    {
      id: "new-project",
      title: "New project",
      subtitle: "With a board and a timeline",
      section: "Create",
      keywords: ["board"],
      run: () => void logActivity("Create", "Created a project"),
    },
    {
      id: "invite",
      title: "Invite a teammate",
      subtitle: "Opens a form in this panel",
      section: "Create",
      keywords: ["member", "people", "add"],
      run: () => {
        store.push(inviteForm());
      },
    },
    {
      id: "recent-roadmap",
      title: "Quarterly roadmap",
      subtitle: "Edited 2 minutes ago",
      section: "Recent",
      keywords: ["plan"],
      run: () => void logActivity("Recent", "Opened Quarterly roadmap"),
      actions: [...pick("Quarterly roadmap", ["Open", "Rename", "Copy link", "Move to folder"])],
    },
    {
      id: "recent-review",
      title: "Design review notes",
      subtitle: "Edited yesterday",
      section: "Recent",
      run: () => void logActivity("Recent", "Opened Design review notes"),
      actions: [...pick("Design review notes", ["Open", "Rename", "Copy link", "Archive"])],
    },
    {
      id: "recent-board",
      title: "Board deck Q3",
      subtitle: "Edited last week",
      section: "Recent",
      run: () => void logActivity("Recent", "Opened Board deck Q3"),
      actions: [...pick("Board deck Q3", ["Open", "Duplicate", "Copy link"])],
    },
    {
      id: "recent-onboarding",
      title: "Onboarding checklist",
      subtitle: "Edited last month",
      section: "Recent",
      run: () => void logActivity("Recent", "Opened Onboarding checklist"),
    },
  ];
  store.registerAll(commands);
  store.open();
  return { store, commands };
}

export function createQuickSwitcher(): CommandStore {
  const store = new CommandStore({ id: "docked-quick-switcher", title: "Quick switch" });
  store.registerAll([
    {
      id: "qs-roadmap",
      title: "Quarterly roadmap",
      subtitle: "Document",
      section: "Pinned",
      run: () => void logActivity("Quick switch", "Jumped to Quarterly roadmap"),
      actions: pick("Quick switch", ["Open in split", "Unpin"]),
    },
    {
      id: "qs-standup",
      title: "Daily standup",
      subtitle: "Calendar",
      section: "Pinned",
      run: () => void logActivity("Quick switch", "Jumped to Daily standup"),
      actions: pick("Quick switch", ["Join call", "Unpin"]),
    },
    {
      id: "qs-billing",
      title: "Billing",
      subtitle: "Settings",
      section: "Today",
      run: () => void logActivity("Quick switch", "Jumped to Billing"),
    },
    {
      id: "qs-api",
      title: "API tokens",
      subtitle: "Settings",
      section: "Today",
      run: () => void logActivity("Quick switch", "Jumped to API tokens"),
    },
  ]);
  store.open();
  return store;
}
