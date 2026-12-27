import type { Command, CommandAction } from "@cmdkey/react/store";
import {
  Bell,
  BookOpen,
  CircleDot,
  Clipboard,
  Copy,
  FolderGit2,
  GitPullRequestArrow,
  GitPullRequestCreateArrow,
  type LucideIcon,
  MessageCircle,
  Moon,
  Power,
  Smile,
  Trash,
} from "lucide-react";

import { registerActionIcon, registerCommandAccessory, registerCommandIcon } from "./icons";
import { createPullRequestView, pullRequestListView } from "./views";

interface ExampleCommand {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly section: string;
  readonly kind?: "application" | "command" | "quicklink";
  readonly icon?: LucideIcon;
  readonly run: Command["run"];
  readonly actions?: readonly CommandAction[];
  readonly destructive?: boolean;
}

function copyUrl(id: string): CommandAction {
  registerActionIcon("copy-url", Copy);
  return {
    type: "run",
    id: "copy-url",
    title: "Copy URL",
    shortcut: "shift+c",
    run: async () => {
      if (!navigator.clipboard) throw new Error("Clipboard access is unavailable.");
      await navigator.clipboard.writeText(`https://github.com/cmdkey/${id}`);
      return { type: "pop" };
    },
  };
}

function createRelated(): CommandAction {
  registerActionIcon("create-related", GitPullRequestCreateArrow);
  return {
    type: "view",
    id: "create-related",
    title: "Create Related Pull Request",
    page: createPullRequestView,
  };
}

function removeAction(): CommandAction {
  registerActionIcon("remove", Trash);
  return {
    type: "run",
    id: "remove",
    title: "Remove",
    destructive: true,
    run: () => ({ type: "pop" }),
  };
}

function exampleCommand({
  id,
  title,
  subtitle,
  section,
  kind = "command",
  icon,
  run,
  actions,
  destructive,
}: ExampleCommand): Command {
  if (icon) registerCommandIcon(id, icon);
  registerCommandAccessory(id, kind === "quicklink" ? "Quicklink" : kind);
  return {
    id,
    title,
    subtitle,
    section,
    keywords: [section.toLowerCase(), kind],
    aliases: [title],
    personalize: false,
    destructive,
    run,
    actions,
  };
}

export const githubCommands = [
  exampleCommand({
    id: "paste-screenshot",
    title: "Paste Recent Screenshot",
    subtitle: "Screenshots",
    section: "Favorites",
    icon: Clipboard,
    run: () => ({ type: "close" }),
  }),
  exampleCommand({
    id: "toggle-appearance",
    title: "Toggle System Appearance",
    subtitle: "System",
    section: "Favorites",
    icon: Moon,
    run: () => ({ type: "close" }),
  }),
  exampleCommand({
    id: "shut-down",
    title: "Shut Down",
    subtitle: "System",
    section: "Suggestions",
    icon: Power,
    destructive: true,
    run: () => ({ type: "close" }),
  }),
  exampleCommand({
    id: "whatsapp",
    title: "WhatsApp",
    subtitle: "Messaging",
    section: "Suggestions",
    kind: "application",
    icon: MessageCircle,
    run: () => ({ type: "close" }),
  }),
  exampleCommand({
    id: "emoji",
    title: "Search Emoji & Symbols",
    subtitle: "Raycast",
    section: "Suggestions",
    icon: Smile,
    run: () => ({ type: "close" }),
  }),
  exampleCommand({
    id: "create",
    title: "Create Pull Request",
    subtitle: "GitHub",
    section: "Suggestions",
    icon: GitPullRequestCreateArrow,
    run: () => ({ type: "push", target: "main", page: createPullRequestView }),
  }),
  exampleCommand({
    id: "pulls",
    title: "My Pull Requests",
    subtitle: "Browse Pull Requests",
    section: "GitHub",
    icon: GitPullRequestArrow,
    run: () => ({ type: "push", target: "main", page: pullRequestListView }),
    actions: [copyUrl("pulls"), createRelated()],
  }),
  exampleCommand({
    id: "issues",
    title: "My Issues",
    subtitle: "Assigned to You",
    section: "GitHub",
    icon: CircleDot,
    run: () => ({ type: "close" }),
    actions: [copyUrl("issues"), removeAction()],
  }),
  exampleCommand({
    id: "notifications",
    title: "Notifications",
    subtitle: "Recent Activity",
    section: "GitHub",
    icon: Bell,
    run: () => ({ type: "close" }),
    actions: [copyUrl("notifications")],
  }),
  exampleCommand({
    id: "docs",
    title: "Open CmdKey Documentation",
    subtitle: "cmdkey.dev",
    section: "Quicklinks",
    kind: "quicklink",
    icon: BookOpen,
    run: () => ({ type: "close" }),
    actions: [copyUrl("docs")],
  }),
  exampleCommand({
    id: "repos",
    title: "Browse Repositories",
    subtitle: "Recently Visited",
    section: "Quicklinks",
    kind: "quicklink",
    icon: FolderGit2,
    run: () => ({ type: "close" }),
    actions: [copyUrl("repos"), removeAction()],
  }),
] satisfies readonly Command[];
