# Optional player accounts

The Node server, Docker image and static build work independently in guest mode. For accounts, run a separate API behind the **same HTTPS origin**. Only publish the web build and the API routes. Never serve this directory, the database or its backups from the web root.

## Debian 13 example

These commands assume a fresh host, local PostgreSQL 17 with peer authentication, and a dedicated database. Run as an administrator from the repository. If the database or roles exist, check ownership and permissions before applying the schema.

```sh
apt install postgresql python3-psycopg python3-argon2 python3-flask gunicorn
useradd --system --user-group --no-create-home --shell /usr/sbin/nologin nqlsync
sudo -u postgres createuser nql_owner --no-login
sudo -u postgres createuser nqlsync
sudo -u postgres createdb -O nql_owner noquestleft
sudo -u postgres psql -v ON_ERROR_STOP=1 noquestleft <sync/schema.sql
install -d /srv/nql/sync /srv/nql/app/web
install -m644 sync/service.py /srv/nql/sync/
install -m644 web/{vale,leonida,demo,locales}.json /srv/nql/app/web/
install -m644 sync/nql-* /etc/systemd/system/
```

Set NQL_ORIGIN in the installed nql-sync.service to your own HTTPS origin without a trailing slash. Verify the paths and run the following commands.

```sh
systemctl daemon-reload
systemctl enable --now nql-sync.service nql-clean.timer
curl -fsS -H 'X-NQL: 1' http://127.0.0.1:4174/api/session
```

Use a Caddy site with HTTPS. This example assumes Caddy directly faces visitors and the web server listens on loopback. If behind a CDN, restrict inbound traffic to trusted proxies and use a verified client address for rate limits. Always overwrite X-NQL-IP. Bypass CDN caching on /api/* and keep the API and PostgreSQL private.

```caddyfile
guide.example.org {
    handle /api/* {
        request_body {
            max_size 2MB
        }
        reverse_proxy 127.0.0.1:4174 {
            header_up X-NQL-IP {remote_host}
        }
    }
    handle {
        reverse_proxy 127.0.0.1:4173
    }
}
```

Keep the service's game JSON in sync with each frontend release and restart nql-sync. Run the validation tests from this directory with NQL_ORIGIN=https://guide.example.org python3 -m unittest test_service. They require the API dependencies and web files but do not touch the database.

## Data and recovery

- Accounts store a lowercase username, Argon2id password hash, random account ID and per-edition progress. No email address or password recovery. Use a password manager. Session cookies expire after 30 days. The database holds session token hashes and short-lived rate-limit buckets.
- The browser checks for updates on return and every 30 seconds while visible. Writes include the expected revision. Conflicting versions can be exported separately before selecting one. A pending edit stays in browser storage until acknowledged. After an interruption, sign back in and reopen that guide on the same browser. Wait for sync before switching devices. A fresh page without API access uses guest mode.
- Signing out leaves guest saves and pending changes on that browser. Use a private profile on shared machines. Account deletion requires the password and removes live saves and sessions. Copies can remain on other devices and in backups. Encrypt database backups, document retention and test restores in isolation.
- With two disposable browser profiles, register in one, copy a guest save and log in on the other. Verify progress, disconnect one profile, change both and reconnect. Check both exports and resolve the conflict. Sign out, check guest isolation, then delete the test account.
