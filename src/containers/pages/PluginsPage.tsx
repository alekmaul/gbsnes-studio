import React, { FC, useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import settings from "electron-settings";
import styled from "styled-components";
import { RootState } from "../../store/configureStore";
import projectActions from "../../store/features/project/projectActions";
import { Button } from "../../components/ui/buttons/Button";
import { OFFICIAL_REPOSITORY_URL } from "../../lib/plugins/pluginRepository";
import {
  PluginRow,
  rowsFor,
  loadRepository,
  installFromRepository,
  removePlugin,
} from "../../lib/plugins/pluginManagerService";

declare const VERSION: string;

const Page = styled.div`
  padding: 20px;
  height: calc(100vh - 38px);
  overflow-y: auto;
  box-sizing: border-box;
`;
const Row = styled.div`
  display: flex;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid ${(props) => props.theme.colors.card.divider};
  > div:first-child {
    flex-grow: 1;
    margin-right: 10px;
  }
`;
const Small = styled.div`
  opacity: 0.7;
  font-size: 11px;
`;

const REPOSITORIES_KEY = "plugins:repositories";

const PluginsPage: FC = () => {
  const dispatch = useDispatch();
  const projectRoot = useSelector((state: RootState) => state.document.root);
  const [repoUrl, setRepoUrl] = useState<string>(
    String(settings.get(REPOSITORIES_KEY + ".0") || OFFICIAL_REPOSITORY_URL)
  );
  const [rows, setRows] = useState<PluginRow[]>([]);
  const [busy, setBusy] = useState<string>("");
  const [message, setMessage] = useState<string>("");

  const refresh = useCallback(async () => {
    setMessage("");
    setBusy("*");
    try {
      const repository = await loadRepository(repoUrl);
      setRows(rowsFor(repository, projectRoot, VERSION));
    } catch (e) {
      setRows([]);
      setMessage(String((e as Error).message));
    }
    setBusy("");
  }, [repoUrl, projectRoot]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const run = async (id: string, action: () => Promise<unknown> | void) => {
    setBusy(id);
    setMessage("");
    try {
      await action();
      dispatch(projectActions.reloadAssets());
    } catch (e) {
      setMessage(String((e as Error).message));
    }
    setBusy("");
    try {
      const repository = await loadRepository(repoUrl);
      setRows(rowsFor(repository, projectRoot, VERSION));
    } catch (e) {
      // keep the message of the action
    }
  };

  const onInstall = (row: PluginRow) => {
    let allow = false;
    if (!row.compatible) {
      allow = window.confirm(
        `"${row.plugin.name}" is made for GB2SNES Studio ${row.plugin.gbsVersion}. Install it anyway?`
      );
      if (!allow) {
        return;
      }
    }
    run(row.plugin.id, () =>
      installFromRepository(repoUrl, projectRoot, row.plugin, VERSION, allow)
    );
  };

  const onRemove = (row: PluginRow) => {
    if (window.confirm(`Remove "${row.plugin.name}" from this project?`)) {
      run(row.plugin.id, () => removePlugin(projectRoot, row.plugin.id));
    }
  };

  const onChangeUrl = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRepoUrl(e.currentTarget.value);
    settings.set(REPOSITORIES_KEY + ".0", e.currentTarget.value);
  };

  return (
    <Page>
      <h2>Plugins</h2>
      <p>
        <input
          style={{ width: "70%" }}
          value={repoUrl}
          onChange={onChangeUrl}
          aria-label="Repository address"
        />{" "}
        <Button onClick={refresh} disabled={busy !== ""}>
          Refresh
        </Button>
      </p>
      {message && <p style={{ color: "#c33" }}>{message}</p>}
      {busy === "*" && <p>Loading...</p>}
      {rows.map((row) => (
        <Row key={row.plugin.id}>
          <div>
            <strong>{row.plugin.name}</strong> {row.plugin.version}
            {row.installedVersion && row.status === "update" && (
              <> (installed: {row.installedVersion})</>
            )}
            <Small>
              {row.plugin.author} - {row.plugin.description}
              {!row.compatible && <> - made for {row.plugin.gbsVersion}</>}
            </Small>
          </div>
          {row.status === "available" && (
            <Button
              variant="primary"
              disabled={busy !== ""}
              onClick={() => onInstall(row)}
            >
              Install
            </Button>
          )}
          {row.status === "update" && (
            <Button
              variant="primary"
              disabled={busy !== ""}
              onClick={() => onInstall(row)}
            >
              Update
            </Button>
          )}
          {row.status !== "available" && (
            <Button disabled={busy !== ""} onClick={() => onRemove(row)}>
              Remove
            </Button>
          )}
        </Row>
      ))}
    </Page>
  );
};

export default PluginsPage;
