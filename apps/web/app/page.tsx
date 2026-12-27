"use client";

import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { CommandPalette } from "../components/command-palette/command-palette";
import {
  renderGithubAccessory,
  renderGithubActionIcon,
  renderGithubAnnotation,
  renderGithubIcon,
} from "../components/github-example/presentation";
import { useGithubStore } from "../components/github-example/use-github-flow";

export default function Home() {
  const store = useGithubStore();

  return (
    <div>
      <section className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 pt-20 pb-14 text-center sm:px-6 sm:pt-24 sm:pb-16">
        <Button variant="outline" type="button" onClick={() => store.open()}>
          Open
          <Kbd>⌘&nbsp;K</Kbd>
        </Button>
        <CommandPalette
          store={store}
          renderListAnnotation={renderGithubAnnotation}
          renderItemIcon={renderGithubIcon}
          renderItemAccessory={renderGithubAccessory}
          renderActionIcon={renderGithubActionIcon}
        />
        <ModeToggle />
      </section>
    </div>
  );
}
