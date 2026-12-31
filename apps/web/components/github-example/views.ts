import type { PageInput } from "@cmdkey/react/store";

export const pullRequestListView = {
  id: "pull-requests",
  kind: "list",
  title: "Pull Requests",
  description: "Local async results",
  renderKey: "pull-requests",
  sourceIds: ["pull-requests"],
} satisfies PageInput;

export const createPullRequestView = {
  id: "create-pr",
  kind: "form",
  title: "Create Pull Request",
  description: "Complete the pull request details.",
  fields: [
    {
      id: "title",
      type: "text",
      label: "Title",
      required: true,
      validate: (value) =>
        typeof value === "string" && value.trim().length < 5
          ? "Use at least five characters."
          : undefined,
    },
    { id: "body", label: "Description", type: "textarea", defaultValue: "" },
    {
      id: "base",
      label: "Base Branch",
      type: "select",
      defaultValue: "main",
      options: [
        { value: "main", label: "main" },
        { value: "develop", label: "develop" },
      ],
    },
    { id: "draft", label: "Create as Draft", type: "checkbox", defaultValue: true },
  ],
  submit: {
    type: "run",
    id: "create",
    title: "Create Pull Request",
    run: (values) => {
      const title = values?.title;
      if (typeof title !== "string" || title.trim().length === 0) return { type: "stay" };
      return { type: "pop" };
    },
  },
} satisfies PageInput;

export function createPullRequestDetailView(title: string, number: number): PageInput {
  return {
    id: `pull-request-${number}`,
    kind: "detail",
    title,
    description: `cmdkey/cmdkey · #${number}`,
  };
}
