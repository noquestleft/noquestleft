"use strict";
// Guest keys remain independent. Only unacknowledged edits need a local outbox.
async function accountSync(game, home, copy) {
  const node = (id) => document.getElementById(id);
  const api = async (action, body) => {
    const response = await fetch("/api/" + action, {
      method: body ? "POST" : "GET",
      headers: { "X-NQL": "1", "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 404) throw Error("disabled");
    const result = await response.json();
    if (
      (!response.ok && response.status !== 409) ||
      (response.status === 409 && result.error !== "conflict")
    )
      throw Error(result.error || "offline");
    return result;
  };
  let user;
  try {
    user = await api("session");
  } catch (err) {
    if (err.message === "disabled") return null;
    return {
      translate() {
        node("syncLine").hidden = false;
        node("syncLine").textContent = copy().guestOffline;
      },
    };
  }
  const { account, username } = user;
  const dialog = node("profile");
  const outbox = (id) => "nql.pending." + account + "." + id;
  const guestKey = "questlyn:" + game;
  const read = (id) => localStorage.getItem(outbox(id));
  const pending = (id) => JSON.parse(read(id) || "null");
  const source = (id) => pending(id)?.data || user.saves[id]?.data;
  let local, remote, report, apply, validate, getLocal;
  let sending = false,
    conflict = null,
    revision = user.saves?.[game]?.revision || 0;
  let notice = "",
    authMessage = "",
    register = false,
    paused = false;
  function show(code) {
    notice = code;
    node("syncLine").hidden = !code;
    node("syncLine").textContent = copy()[code] || "";
  }
  function error(code) {
    authMessage = code;
    node("authAlert").textContent = copy()[code] || copy().offline;
  }
  function translate() {
    const t = copy();
    node("accountButton").hidden = false;
    node("accountButton").textContent = account ? t.myAccount : t.signIn;
    node("accountName").textContent = account
      ? username
      : register
        ? t.signUp
        : t.signIn;
    node("authForm").hidden = !!account;
    node("member").hidden = !account;
    node("authSubmit").textContent = register ? t.signUp : t.signIn;
    node("authSwitch").textContent = register ? t.existing : t.signUp;
    node("pass").autocomplete = register ? "new-password" : "current-password";
    node("profileClose").setAttribute("aria-label", t.closeMapDialog);
    for (const id of [
      "userLabel",
      "passLabel",
      "authHelp",
      "signOut",
      "deleteTitle",
      "deleteAccount",
      "deleteHint",
      "cloudAction",
      "localAction",
      "backupAction",
      "backupCloud",
      "importGuest",
      "cloudHelp",
      "deletePassLabel",
    ])
      node(id).textContent = t[id];
    if (authMessage) error(authMessage);
    if (notice) show(notice);
    if (conflict) describe();
    if (account) node("private").textContent = t.accountProgress;
  }
  function announce() {
    localStorage.setItem("nql.identityChange", String(Date.now()));
  }
  function reloadAll() {
    try {
      announce();
    } catch {}
    location.reload();
  }
  window.addEventListener("storage", (e) => {
    if (e.key === "nql.identityChange") location.reload();
  });
  node("accountButton").onclick = () => {
    node("authAlert").textContent = "";
    authMessage = "";
    dialog.showModal();
  };
  node("profileClose").onclick = () => dialog.close();
  dialog.onclose = () => {
    node("pass").value = "";
    node("deletePass").value = "";
  };
  node("authSwitch").onclick = () => {
    register = !register;
    node("pass").value = "";
    authMessage = "";
    node("authAlert").textContent = "";
    translate();
  };
  async function action(name, body) {
    const controls = dialog.querySelectorAll("button");
    controls.forEach((b) => (b.disabled = true));
    try {
      await api(name, body);
      if (name === "delete")
        try {
          for (const id of [
            "vale",
            "leonida",
            "leonida-ultimate",
            "mar-de-vidro-v1",
          ])
            localStorage.removeItem(outbox(id));
        } catch {}
      reloadAll();
    } catch (e) {
      error(e.message);
      controls.forEach((b) => (b.disabled = false));
    }
  }
  node("authForm").onsubmit = (e) => {
    e.preventDefault();
    action(register ? "register" : "login", {
      username: node("user").value.trim(),
      password: node("pass").value,
    });
  };
  node("signOut").onclick = () => {
    let unsent = true;
    try {
      unsent =
        sending ||
        ["vale", "leonida", "leonida-ultimate", "mar-de-vidro-v1"].some((id) =>
          read(id),
        );
    } catch {}
    if (unsent) {
      if (!confirm(copy().unsent)) return;
    }
    action("logout", { account });
  };
  node("deleteForm").onsubmit = (e) => {
    e.preventDefault();
    if (confirm(copy().deleteHint))
      action("delete", { account, password: node("deletePass").value });
  };
  translate();
  if (!account) return { translate };
  function setStatus(key) {
    report?.(key);
    show(["synced", "accountProgress", "uploading"].includes(key) ? "" : key);
  }
  function fail(e) {
    if (e.message === "session") {
      paused = true;
      setStatus("session");
      return;
    }
    setStatus(
      ["limited", "invalidSave", "error"].includes(e.message)
        ? e.message
        : "offline",
    );
  }
  function describe() {
    const t = copy();
    node("versions").textContent =
      t.conflict +
      " · " +
      t.thisDevice +
      " " +
      getLocal().cursor +
      " / " +
      t.cloud +
      " " +
      remote.data.cursor +
      " · " +
      t.compare;
  }
  function resolve(useDevice) {
    if (
      !conflict ||
      !confirm(useDevice ? copy().overwriteCloud : copy().overwriteDevice)
    )
      return;
    try {
      if (read(game) !== local) throw Error("error");
      const chosen = validate(useDevice ? getLocal() : remote.data);
      revision = remote.revision;
      if (useDevice) {
        const json = JSON.stringify({ revision, data: chosen });
        localStorage.setItem(outbox(game), json);
        local = json;
      } else {
        localStorage.removeItem(outbox(game));
        local = null;
        apply(chosen);
      }
      conflict = null;
      node("conflictBox").hidden = true;
      if (useDevice) flush();
      else setStatus("synced");
    } catch (e) {
      fail(e);
    }
  }
  async function flush() {
    if (sending || paused || conflict || !local) return;
    sending = true;
    try {
      while (local && !paused && !conflict) {
        if (read(game) !== local) throw Error("error");
        const attempt = local,
          queued = JSON.parse(attempt);
        setStatus("uploading");
        const result = await api("save", {
          account,
          game,
          revision: queued.revision,
          data: queued.data,
        });
        if (read(game) !== local) throw Error("error");
        if (result.error === "conflict") {
          remote = result;
          conflict = true;
          describe();
          node("conflictBox").hidden = false;
          setStatus("conflict");
          break;
        }
        revision = result.revision;
        if (local === attempt) {
          localStorage.removeItem(outbox(game));
          local = null;
          setStatus("synced");
        } else {
          const updated = JSON.stringify({
            revision,
            data: JSON.parse(local).data,
          });
          localStorage.setItem(outbox(game), updated);
          local = updated;
        }
      }
    } catch (e) {
      fail(e);
    } finally {
      sending = false;
    }
  }
  function save(data) {
    if (read(game) !== local) throw Error("error");
    const next = JSON.stringify({
      revision: local ? JSON.parse(local).revision : revision,
      data,
    });
    localStorage.setItem(outbox(game), next);
    local = next;
    if (conflict) describe();
    else if (!paused) flush();
  }
  let polling = false;
  async function refresh() {
    if (document.hidden || sending || polling || paused || conflict) return;
    if (local) {
      flush();
      return;
    }
    polling = true;
    try {
      const fresh = await api("session");
      if (local || sending || conflict) return;
      if (fresh.account !== account) {
        location.reload();
        return;
      }
      if (home) {
        user.saves = fresh.saves;
        apiClient.update?.();
        return;
      }
      if (read(game)) return;
      const item = fresh.saves[game];
      if (item && item.revision > revision) {
        const checked = validate(item.data);
        apply(checked);
        revision = item.revision;
      }
      setStatus("synced");
    } catch (e) {
      fail(e);
    } finally {
      polling = false;
    }
  }
  const apiClient = {
    account,
    source,
    translate,
    save,
    attach(handlers) {
      ({ report, apply, validate, getLocal } = handlers);
      local = read(game);
      node("cloudAction").onclick = () => resolve(false);
      node("localAction").onclick = () => resolve(true);
      node("backupAction").onclick = () => download(getLocal(), "device");
      node("backupCloud").onclick = () => download(remote.data, "account");
      function download(data, label) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([JSON.stringify(data)], {
            type: "application/json",
          }),
        );
        link.download = game + "-" + label + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }
      const guest = localStorage.getItem(guestKey);
      if (guest) {
        node("importGuest").hidden = false;
        node("importGuest").onclick = () => {
          try {
            const data = validate(JSON.parse(localStorage.getItem(guestKey)));
            if (
              !confirm(
                copy().importGuest +
                  " · " +
                  data.cursor +
                  "\n" +
                  copy().overwriteCloud,
              )
            )
              return;
            save(data);
            apply(data);
            dialog.close();
          } catch {
            error("invalid");
          }
        };
      }
      if (local) flush();
      else setStatus("synced");
    },
  };
  window.addEventListener("online", refresh);
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) refresh();
  });
  setInterval(refresh, 30000);
  return apiClient;
}
