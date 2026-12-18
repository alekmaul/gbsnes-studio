import React, { FC, useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import settings from "electron-settings";
import { remote } from "electron";
import styled from "styled-components";
import { RootState } from "../../store/configureStore";
import projectActions from "../../store/features/project/projectActions";
import { Button } from "../../components/ui/buttons/Button";
import { OFFICIAL_REPOSITORY_URL } from "../../lib/plugins/pluginRepository";
import { rootForPluginType } from "../../lib/plugins/globalPlugins";
import { isGlobalPluginType } from "../../lib/plugins/pluginManifest";
import {
  PluginRow,
  rowsFor,
  loadRepository,
  installFromRepository,
  removePlugin,
} from "../../lib/plugins/pluginManagerService";

declare const VERSION: string;

const REPOSITORIES_KEY = "plugins:repositories";
const ADD_VALUE = "__add__";

const Page = styled.div`
  display: flex;
  height: calc(100vh - 38px);
  box-sizing: border-box;
`;
const Left = styled.div`
  width: 300px;
  display: flex;
  flex-direction: column;
  border-right: 1px solid ${(props) => props.theme.colors.card.divider};
  > * {
    margin: 10px 10px 0 10px;
  }
`;
const List = styled.div`
  flex-grow: 1;
  overflow-y: auto;
  margin: 10px 0 0 0;
`;
const Item = styled.div<{ selected: boolean }>`
  padding: 8px 12px;
  cursor: pointer;
  border-bottom: 1px solid ${(props) => props.theme.colors.card.divider};
  background: ${(props) =>
    props.selected ? props.theme.colors.list.activeBackground : "transparent"};
`;
const Right = styled.div`
  flex-grow: 1;
  padding: 20px;
  overflow-y: auto;
`;
const Small = styled.div`
  opacity: 0.7;
  font-size: 11px;
`;

const userRepositories = (): string[] => {
  const v = settings.get(REPOSITORIES_KEY);
  return Array.isArray(v) ? (v as string[]).map(String) : [];
};

const PluginsPage: FC = () => {
  const dispatch = useDispatch();
  const projectRoot = useSelector((state: RootState) => state.document.root);
  const globalRoot: string = remote.app.getPath("userData");
  const [repos, setRepos] = useState<string[]>(userRepositories());
  const [repoUrl, setRepoUrl] = useState<string>(OFFICIAL_REPOSITORY_URL);
  const [repoName, setRepoName] = useState<string>("");
  const [rows, setRows] = useState<PluginRow[]>([]);
  const [search, setSearch] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [message, setMessage] = useState<string>("");
  const [adding, setAdding] = useState<boolean>(false);
  const [newUrl, setNewUrl] = useState<string>("");

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const repository = await loadRepository(repoUrl);
      setRepoName(repository.name);
      setRows(rowsFor(repository, projectRoot, VERSION, globalRoot));
      return true;
    } catch (e) {
      setRows([]);
      setMessage(String((e as Error).message));
      return false;
    } finally {
      setBusy(false);
    }
  }, [repoUrl, projectRoot, globalRoot]);

  useEffect(() => {
    setMessage("");
    load();
  }, [load]);

  const onChangeRepo = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.currentTarget.value;
    if (value !== ADD_VALUE) {
      setSelectedId("");
      setRepoUrl(value);
      return;
    }
    setNewUrl("");
    setAdding(true);
  };

  const onConfirmAdd = () => {
    const url = newUrl.trim();
    if (!/^https:\/\//i.test(url)) {
      setMessage("The address must start with https://");
      return;
    }
    setMessage("");
    const next = repos.includes(url) ? repos : [...repos, url];
    settings.set(REPOSITORIES_KEY, next);
    setRepos(next);
    setSelectedId("");
    setRepoUrl(url);
    setAdding(false);
  };

  const onForgetRepo = () => {
    const next = repos.filter((r) => r !== repoUrl);
    settings.set(REPOSITORIES_KEY, next);
    setRepos(next);
    setRepoUrl(OFFICIAL_REPOSITORY_URL);
  };

  const run = async (action: () => Promise<unknown> | void) => {
    setBusy(true);
    setMessage("");
    try {
      await action();
      dispatch(projectActions.reloadAssets());
    } catch (e) {
      setMessage(String((e as Error).message));
    }
    setBusy(false);
    try {
      const repository = await loadRepository(repoUrl);
      setRows(rowsFor(repository, projectRoot, VERSION, globalRoot));
    } catch (e) {
      // keep the message of the action
    }
  };

  const onInstall = (row: PluginRow) => {
    let allow = false;
    if (!row.compatible) {
      allow = window.confirm(
        `"${row.plugin.name}" is made for GB2SNES Studio ${row.plugin.gbsVersion}. Add it anyway?`
      );
      if (!allow) {
        return;
      }
    }
    run(() => installFromRepository(
        repoUrl,
        rootForPluginType(row.plugin.type, projectRoot, globalRoot),
        row.plugin,
        VERSION,
        allow
      ));
  };

  const onRemove = (row: PluginRow) => {
    const global = isGlobalPluginType(row.plugin.type);
    if (
      window.confirm(
        `Remove "${row.plugin.name}" ${global ? "from this computer" : "from this project"}?`
      )
    ) {
      run(() =>
        removePlugin(
          rootForPluginType(row.plugin.type, projectRoot, globalRoot),
          row.plugin.id
        )
      );
    }
  };

  const q = search.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      !q ||
      r.plugin.name.toLowerCase().includes(q) ||
      r.plugin.description.toLowerCase().includes(q) ||
      r.plugin.author.toLowerCase().includes(q)
  );
  const selected = rows.find((r) => r.plugin.id === selectedId) || shown[0];

  return (
    <Page>
      <Left>
        <select value={repoUrl} onChange={onChangeRepo} disabled={busy}>
          <option value={OFFICIAL_REPOSITORY_URL}>Official repository</option>
          {repos.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
          <option value={ADD_VALUE}>Add a repository...</option>
        </select>
        {adding && (
          <div>
            <input
              style={{ width: "100%" }}
              autoFocus
              placeholder="https://.../repository.json"
              value={newUrl}
              onChange={(e) => setNewUrl(e.currentTarget.value)}
              onKeyDown={(e) => e.key === "Enter" && onConfirmAdd()}
            />
            <p>
              <Button variant="primary" onClick={onConfirmAdd}>
                Add
              </Button>{" "}
              <Button onClick={() => setAdding(false)}>Cancel</Button>
            </p>
          </div>
        )}
        <input
          placeholder="Search plugins..."
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
        <List>
          {shown.map((row) => (
            <Item
              key={row.plugin.id}
              selected={!!selected && selected.plugin.id === row.plugin.id}
              onClick={() => setSelectedId(row.plugin.id)}
            >
              <strong>{row.plugin.name}</strong>
              <Small>
                {row.plugin.author}
                {row.status === "installed" && " - added"}
                {row.status === "update" && " - update available"}
              </Small>
            </Item>
          ))}
          {!busy && shown.length === 0 && !message && (
            <div style={{ padding: 12 }}>No plugin found.</div>
          )}
        </List>
      </Left>
      <Right>
        {busy && <p>Loading...</p>}
        {message && <p style={{ color: "#c33" }}>{message}</p>}
        {selected && (
          <>
            <h2>{selected.plugin.name}</h2>
            <Small>
              {repoName} - {selected.plugin.author} - version {selected.plugin.version}
              {selected.installedVersion &&
                ` (${isGlobalPluginType(selected.plugin.type) ? "installed" : "in this project"}: ${selected.installedVersion})`}
              {!selected.compatible && ` - made for ${selected.plugin.gbsVersion}`}
            </Small>
            <p>{selected.plugin.description}</p>
            <p>
              {selected.status === "available" && (
                <Button variant="primary" disabled={busy} onClick={() => onInstall(selected)}>
                  {isGlobalPluginType(selected.plugin.type) ? "Install" : "Add to Project"}
                </Button>
              )}
              {selected.status === "update" && (
                <Button variant="primary" disabled={busy} onClick={() => onInstall(selected)}>
                  Update
                </Button>
              )}{" "}
              {selected.status !== "available" && (
                <Button disabled={busy} onClick={() => onRemove(selected)}>
                  {isGlobalPluginType(selected.plugin.type) ? "Remove" : "Remove from Project"}
                </Button>
              )}
            </p>
          </>
        )}
        {repoUrl !== OFFICIAL_REPOSITORY_URL && (
          <p>
            <Button onClick={onForgetRepo}>Forget this repository</Button>
          </p>
        )}
      </Right>
    </Page>
  );
};

export default PluginsPage;
