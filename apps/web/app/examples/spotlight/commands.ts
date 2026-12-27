import type { Command, CommandAction } from "@cmdkey/react/store";

/** What the preview pane shows for a command. Everything here is made up. */
export interface Detail {
  readonly icon: string;
  /** Tailwind classes for the icon tile. Literal strings so the scanner finds them. */
  readonly tint: string;
  readonly blurb: string;
  readonly lines: readonly (readonly [label: string, value: string])[];
}

export interface RunEvent {
  readonly id: string;
  readonly title: string;
  readonly at: number;
}

export type OnRun = (event: Omit<RunEvent, "at">) => void;

const SKY = "bg-sky-100 text-sky-700";
const VIOLET = "bg-violet-100 text-violet-700";
const AMBER = "bg-amber-100 text-amber-700";
const ROSE = "bg-rose-100 text-rose-700";
const EMERALD = "bg-emerald-100 text-emerald-700";
const SLATE = "bg-slate-100 text-slate-700";

export const DETAILS: Record<string, Detail> = {
  calendar: {
    icon: "📅",
    tint: ROSE,
    blurb: "See what is next today, drag events between days and join calls in one click.",
    lines: [
      ["Version", "17.2 (build 5421)"],
      ["Next event", "Design review, 14:30"],
      ["Calendars", "Work, Personal, Birthdays"],
      ["Last opened", "12 minutes ago"],
    ],
  },
  notes: {
    icon: "📝",
    tint: AMBER,
    blurb: "Quick notes that sync everywhere, with checklists, tables and sketches.",
    lines: [
      ["Version", "4.11"],
      ["Notes", "218 across 9 folders"],
      ["Pinned", "Launch checklist"],
      ["Last opened", "Yesterday"],
    ],
  },
  music: {
    icon: "🎧",
    tint: VIOLET,
    blurb: "Your library, playlists and radio. Resumes the last song where you left off.",
    lines: [
      ["Version", "1.5.3"],
      ["Now playing", "Nothing"],
      ["Library", "4,812 songs"],
      ["Last opened", "3 days ago"],
    ],
  },
  terminal: {
    icon: "⌨️",
    tint: SLATE,
    blurb: "A fast shell with tabs, splits and a scrollback you can actually search.",
    lines: [
      ["Version", "2.14"],
      ["Shell", "/bin/zsh"],
      ["Profile", "Paper"],
      ["Last opened", "Just now"],
    ],
  },
  photos: {
    icon: "🌅",
    tint: SKY,
    blurb: "Browse years of photos by moment, place or person, and edit without leaving.",
    lines: [
      ["Version", "9.0"],
      ["Library", "12,406 items"],
      ["Newest", "Sunset at the harbour"],
      ["Last opened", "Last week"],
    ],
  },
  "new-note": {
    icon: "✏️",
    tint: AMBER,
    blurb: "Starts an empty note in your default folder and puts the cursor in the title.",
    lines: [
      ["Folder", "Notes"],
      ["Template", "Blank"],
      ["Sync", "iCloud"],
    ],
  },
  "new-event": {
    icon: "🗓️",
    tint: ROSE,
    blurb: "Creates an event in your default calendar. Natural language works in the title.",
    lines: [
      ["Calendar", "Work"],
      ["Default length", "30 minutes"],
      ["Alert", "10 minutes before"],
    ],
  },
  focus: {
    icon: "🎯",
    tint: EMERALD,
    blurb: "Silences notifications and starts a 25 minute timer. Breaks are scheduled for you.",
    lines: [
      ["Length", "25 minutes"],
      ["Break", "5 minutes"],
      ["Allowed", "Phone, Messages"],
    ],
  },
  screenshot: {
    icon: "📸",
    tint: SKY,
    blurb: "Capture the screen, a window or a region and drop it where you were typing.",
    lines: [
      ["Saves to", "Desktop"],
      ["Format", "PNG"],
      ["Timer", "Off"],
    ],
  },
  web: {
    icon: "🔎",
    tint: VIOLET,
    blurb: "Sends what you typed to your default search engine in a new tab.",
    lines: [
      ["Engine", "DuckDuckGo"],
      ["Opens in", "Default browser"],
      ["Suggestions", "On"],
    ],
  },
  "dark-mode": {
    icon: "🌗",
    tint: SLATE,
    blurb: "Flips the system appearance between light and dark. Apps follow right away.",
    lines: [
      ["Now", "Light"],
      ["Auto", "Sunset to sunrise"],
      ["Accent", "Violet"],
    ],
  },
  lock: {
    icon: "🔒",
    tint: EMERALD,
    blurb: "Locks the screen immediately. Touch ID or your password brings it back.",
    lines: [
      ["Requires", "Touch ID"],
      ["Sleeps", "Display only"],
      ["Last locked", "This morning"],
    ],
  },
  trash: {
    icon: "🗑️",
    tint: ROSE,
    blurb: "Permanently deletes everything in the Trash. This cannot be undone.",
    lines: [
      ["Items", "63"],
      ["Size", "2.4 GB"],
      ["Oldest", "41 days ago"],
    ],
  },
  server: {
    icon: "🖧",
    tint: AMBER,
    blurb: "Connects to a file server on your network. This one is unreachable on purpose.",
    lines: [
      ["Address", "smb://server.local"],
      ["Protocol", "SMB"],
      ["Status", "Offline"],
    ],
  },
};

function action(id: string, title: string, onRun: OnRun, shortcut?: string): CommandAction {
  return {
    type: "run",
    id,
    title,
    ...(shortcut ? { shortcut } : {}),
    // Popping the actions stack is how a row dismisses the panel after it runs.
    run: () => {
      onRun({ id, title });
      return { type: "pop" };
    },
  };
}

/** Fourteen commands in three sections. `run` reports to the page instead of leaving it. */
export function createCommands(onRun: OnRun): Command[] {
  const run = (id: string, title: string) => () => onRun({ id, title });
  return [
    {
      id: "calendar",
      title: "Calendar",
      subtitle: "Application",
      section: "Applications",
      keywords: ["schedule", "events", "agenda"],
      run: run("calendar", "Open Calendar"),
      actions: [
        action("calendar-reveal", "Show in Finder", onRun),
        action("calendar-copy", "Copy path", onRun),
        action("calendar-quit", "Quit Calendar", onRun),
      ],
    },
    {
      id: "notes",
      title: "Notes",
      subtitle: "Application",
      section: "Applications",
      keywords: ["write", "memo"],
      run: run("notes", "Open Notes"),
      actions: [
        action("notes-reveal", "Show in Finder", onRun),
        action("notes-new", "New note in Notes", onRun),
      ],
    },
    {
      id: "music",
      title: "Music",
      subtitle: "Application",
      section: "Applications",
      keywords: ["songs", "playlist", "audio"],
      run: run("music", "Open Music"),
    },
    {
      id: "terminal",
      title: "Terminal",
      subtitle: "Application, Utilities",
      section: "Applications",
      keywords: ["shell", "console", "zsh"],
      run: run("terminal", "Open Terminal"),
      actions: [
        action("terminal-window", "New window", onRun),
        action("terminal-here", "Open at current folder", onRun),
      ],
    },
    {
      id: "photos",
      title: "Photos",
      subtitle: "Application",
      section: "Applications",
      keywords: ["pictures", "gallery", "images"],
      run: run("photos", "Open Photos"),
    },
    {
      id: "new-note",
      title: "New Note",
      subtitle: "Create a blank note",
      section: "Quick Actions",
      keywords: ["write", "create"],
      run: run("new-note", "Created a note"),
    },
    {
      id: "new-event",
      title: "New Calendar Event",
      subtitle: "Schedule something",
      section: "Quick Actions",
      keywords: ["meeting", "schedule", "create"],
      run: run("new-event", "Created an event"),
    },
    {
      id: "focus",
      title: "Start Focus Session",
      subtitle: "25 minutes, notifications off",
      section: "Quick Actions",
      keywords: ["pomodoro", "timer", "dnd"],
      run: run("focus", "Started a focus session"),
    },
    {
      id: "screenshot",
      title: "Take Screenshot",
      subtitle: "Capture the screen or a region",
      section: "Quick Actions",
      keywords: ["capture", "snip"],
      run: run("screenshot", "Took a screenshot"),
    },
    {
      id: "web",
      title: "Search the Web",
      subtitle: "Look it up in your browser",
      section: "Quick Actions",
      keywords: ["google", "browse", "lookup"],
      run: run("web", "Searched the web"),
    },
    {
      id: "dark-mode",
      title: "Toggle Dark Mode",
      subtitle: "Switch the system appearance",
      section: "System",
      shortcut: "mod+shift+d",
      keywords: ["theme", "appearance", "night"],
      run: run("dark-mode", "Toggled dark mode"),
    },
    {
      id: "lock",
      title: "Lock Screen",
      subtitle: "Require a password to continue",
      section: "System",
      shortcut: "mod+shift+l",
      keywords: ["security", "sleep"],
      run: run("lock", "Locked the screen"),
    },
    {
      id: "trash",
      title: "Empty Trash",
      subtitle: "Delete 63 items for good",
      section: "System",
      keywords: ["delete", "clean", "remove"],
      destructive: true,
      run: run("trash", "Emptied the Trash"),
    },
    {
      id: "server",
      title: "Connect to Server",
      subtitle: "smb://server.local",
      section: "System",
      keywords: ["network", "share", "smb"],
      run: () => {
        throw new Error("Could not reach server.local. Check the address and try again.");
      },
    },
  ];
}
