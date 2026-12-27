import { useAtomValue } from "@effect/atom-react";
import { AuthProvidersManageScope } from "@t3tools/contracts/auth";
import { CustomEditors } from "@t3tools/contracts/editor";
import * as Schema from "effect/Schema";
import { T, useGT } from "gt-react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { useRemoteOpenResolution } from "../../remoteOpen";
import { localEnvironmentIdAtom } from "../../state/primaryEnvironment";
import { serverEnvironment } from "../../state/server";
import { useEnvironmentScope } from "../../state/session";
import { useAtomCommand } from "../../state/use-atom-command";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { SettingsRow } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

const validEditors = Schema.is(CustomEditors);

export function CustomEditorsRow() {
  const environmentId = useAtomValue(localEnvironmentIdAtom);
  const remote = useRemoteOpenResolution(environmentId);
  const config = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const canManage = useEnvironmentScope(environmentId, AuthProvidersManageScope);
  const update = useAtomCommand(serverEnvironment.updateSettings, "save custom editors");
  const setting = useSearchableSetting();
  const gt = useGT();
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [path, setPath] = useState("");
  if (
    !environmentId ||
    !remote.isResolved ||
    remote.state.mode !== "local-exec" ||
    !config?.environment.capabilities.customEditors ||
    !canManage
  )
    return null;

  const editors = config.settings.customEditors;
  const executable = path.trim().replace(/^"(.*)"$/, "$1");
  const next = [...editors, { name: name.trim(), executable }];
  const valid =
    validEditors(next) &&
    (config.environment.platform.os === "windows"
      ? !executable.startsWith("/")
      : executable.startsWith("/"));
  const close = () => {
    setAdding(false);
    setName("");
    setPath("");
  };
  const save = async (customEditors: CustomEditors) => {
    setSaving(true);
    try {
      const result = await update({ environmentId, input: { patch: { customEditors } } });
      if (result._tag === "Success") close();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsRow
      {...setting("custom-editors")}
      description={gt`Add applications to Open in for files and projects on this computer.`}
      control={
        <Button
          size="sm"
          variant="outline"
          disabled={adding || saving}
          onClick={() => setAdding(true)}
        >
          <PlusIcon />
          <T>Add editor</T>
        </Button>
      }
    >
      {editors.length || adding ? (
        <fieldset disabled={saving} className="mt-2 min-w-0 space-y-2 pb-2">
          {editors.map((editor) => (
            <div key={editor.name} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm">{editor.name}</div>
                <div dir="ltr" className="break-all font-mono text-xs text-muted-foreground">
                  {editor.executable}
                </div>
              </div>
              <Button
                size="icon-xs"
                variant="ghost-destructive"
                disabled={adding}
                aria-label={gt`Remove ${{ name: editor.name }}`}
                onClick={() => void save(editors.filter((entry) => entry !== editor))}
              >
                <Trash2Icon />
              </Button>
            </div>
          ))}
          {adding && (
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (valid && !saving) void save(next);
              }}
            >
              <div className="grid gap-2 @min-[32rem]/settings-row:grid-cols-[1fr_2fr]">
                <Input
                  aria-label={gt`Name`}
                  placeholder={gt`Name`}
                  value={name}
                  maxLength={64}
                  onChange={(event) => setName(event.target.value)}
                />
                <Input
                  aria-label={gt`Executable path`}
                  placeholder={gt`Executable path`}
                  dir="ltr"
                  spellCheck={false}
                  value={path}
                  onChange={(event) => setPath(event.target.value)}
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                {name && path && !valid && (
                  <p role="alert" className="me-auto text-xs text-destructive">
                    <T>Use a unique name and the full path to an executable.</T>
                  </p>
                )}
                <Button type="button" variant="ghost" size="sm" onClick={close}>
                  <T>Cancel</T>
                </Button>
                <Button type="submit" size="sm" disabled={!valid}>
                  <T>Save</T>
                </Button>
              </div>
            </form>
          )}
        </fieldset>
      ) : null}
    </SettingsRow>
  );
}
