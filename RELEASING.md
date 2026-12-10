# Releasing VibeRecap

## 1. One-time clean public push to GitHub

If your local git history contains private/corporate emails, create a clean squashed initial commit before pushing to `Badmoonz/VibeRecap`:

```bash
# Keep your local development history in a private backup branch (never pushed)
git branch backup/local-history

# Set public author identity for this repo
git config user.name "Badmoonz"
git config user.email "<your-github-noreply-email>"

# Create a single clean orphan commit on main
git checkout --orphan public-main
git add -A
git commit -m "Initial public release: VibeRecap v0.1.0"
git branch -M main
git push -u origin main
```

## 2. Configure npm Trusted Publishing (OIDC)

VibeRecap publishes **6 packages** under `@badmoonz`:

1. `@badmoonz/viberecap`
2. `@badmoonz/viberecap-scanner-darwin-arm64`
3. `@badmoonz/viberecap-scanner-darwin-x64`
4. `@badmoonz/viberecap-scanner-linux-x64-gnu`
5. `@badmoonz/viberecap-scanner-linux-arm64-gnu`
6. `@badmoonz/viberecap-scanner-win32-x64-msvc`

In GitHub:
- Create an environment named `npm-release` (Settings → Environments) protected for release tags.

On npmjs.com:
- For **each** of the 6 packages (for brand-new package names, do one initial staged publish with 2FA or configure Trusted Publisher directly once the package exists), bind GitHub repository `Badmoonz/VibeRecap`, workflow `release.yml`, and environment `npm-release`.

## 3. Cut a release

```bash
# Bump version in package.json (and scanner/Cargo.toml if desired), commit, then tag:
git tag v0.1.0
git push origin v0.1.0
```

GitHub Actions (`release.yml`) will:
1. Build all 5 native `viberecap-scanner` binaries across macOS, Linux, and Windows.
2. Verify TypeScript/Node tests and generate `SHA256SUMS.txt`.
3. Stage and publish all 5 `@badmoonz/viberecap-scanner-*` packages first, then `@badmoonz/viberecap` with `--provenance`.
4. Create a GitHub Release with the binaries and `SHA256SUMS.txt`.
