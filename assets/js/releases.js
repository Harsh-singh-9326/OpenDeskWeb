// OpenDesk Official Website — Live GitHub Releases Integration (Single Source of Truth)
// Retrieves published releases & installer assets directly from Harsh-singh-9326/opendesk.
// Never invents versions, sizes, or checksums, and never links source code ZIPs as installers.
(function () {
  const REPO_OWNER = 'Harsh-singh-9326';
  const REPO_NAME = 'opendesk';
  const API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases?per_page=10`;
  const RELEASES_PAGE = `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases`;
  const CACHE_KEY = 'opendesk_gh_releases_v1';
  const CACHE_TTL_MS = 5 * 60 * 1000;

  function fmtBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(2)} MB`;
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return iso.slice(0, 10);
    }
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function findWindowsInstaller(assets) {
    if (!Array.isArray(assets)) return null;
    // Prefer the official Windows Setup installer (.exe containing "setup")
    const setup = assets.find((a) => /opendesk.*setup.*\.exe$/i.test(a.name))
      || assets.find((a) => /setup.*\.exe$/i.test(a.name))
      || assets.find((a) => /\.msix$/i.test(a.name))
      || assets.find((a) => /\.exe$/i.test(a.name));
    return setup || null;
  }

  function classifyAsset(name) {
    const n = name.toLowerCase();
    if (n.includes('setup') && n.endsWith('.exe')) return { label: 'Windows 10/11 Installer (Recommended)', arch: 'x64 (64-bit)', os: 'Windows' };
    if (n.endsWith('.msix')) return { label: 'Windows MSIX Package', arch: 'x64 (64-bit)', os: 'Windows' };
    if (n.includes('portable') && n.endsWith('.zip')) return { label: 'Windows Portable Archive', arch: 'x64 (64-bit)', os: 'Windows' };
    if (n.endsWith('.exe')) return { label: 'Standalone Windows Executable', arch: 'x64 (64-bit)', os: 'Windows' };
    if (n.endsWith('.deb')) return { label: 'Debian / Ubuntu Package (.deb)', arch: 'amd64', os: 'Linux' };
    if (n.endsWith('.apk')) return { label: 'Android Package (.apk)', arch: 'ARM64 / Universal', os: 'Android' };
    if (n.includes('sha256')) return { label: 'SHA-256 Checksums File', arch: 'All', os: 'Verification' };
    return { label: 'Release Asset', arch: 'x64', os: 'Other' };
  }

  function parseSha256Sums(text) {
    const map = {};
    if (!text) return map;
    for (const line of text.split(/\r?\n/)) {
      const m = line.trim().match(/^([a-fA-F0-9]{64})\s+\*?(.+)$/);
      if (m) map[m[2].trim()] = m[1].toLowerCase();
    }
    return map;
  }

  async function fetchReleases() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.ts < CACHE_TTL_MS && Array.isArray(cached.data)) {
        return cached.data;
      }
    } catch {}

    const res = await fetch(API_URL, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) {
      throw new Error(`GitHub API responded with status ${res.status}`);
    }
    const data = await res.json();
    const published = Array.isArray(data) ? data.filter((r) => !r.draft) : [];
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: published }));
    } catch {}
    return published;
  }

  function extractChecksums(release) {
    const sumAsset = (release.assets || []).find((a) => /sha256/i.test(a.name) && a.name.endsWith('.txt'));
    const bodyHashes = parseSha256Sums(release.body || '');
    return { asset: sumAsset || null, hashes: bodyHashes };
  }

  function updateHomeDownloadSlots(latest, installer) {
    const heroBtn = document.getElementById('hero-download-btn');
    const heroMeta = document.getElementById('hero-release-meta');
    const bandBtn = document.getElementById('band-download-btn');
    const bandVersion = document.getElementById('band-release-version');
    const bandSize = document.getElementById('band-release-size');
    const bandDate = document.getElementById('band-release-date');

    if (latest && installer) {
      if (heroBtn) {
        heroBtn.href = installer.browser_download_url;
        heroBtn.setAttribute('download', installer.name);
        heroBtn.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Download for Windows (${esc(latest.tag_name)})`;
      }
      if (heroMeta) {
        heroMeta.innerHTML = `<span>Latest release: <strong>${esc(latest.tag_name)}</strong></span><span class="meta-sep">·</span><span>${esc(installer.name)} (${fmtBytes(installer.size)})</span><span class="meta-sep">·</span><span>Windows 10/11 64-bit</span><span class="meta-sep">·</span><span>Apache-2.0 Open Source</span>`;
      }
      if (bandBtn) {
        bandBtn.href = installer.browser_download_url;
        bandBtn.setAttribute('download', installer.name);
        bandBtn.textContent = `Download ${installer.name} (${fmtBytes(installer.size)})`;
      }
      if (bandVersion) bandVersion.textContent = latest.tag_name;
      if (bandSize) bandSize.textContent = fmtBytes(installer.size);
      if (bandDate) bandDate.textContent = fmtDate(latest.published_at);
    } else if (heroMeta) {
      heroMeta.innerHTML = `<span>Official Windows builds are published on <a href="${RELEASES_PAGE}" target="_blank" rel="noopener">GitHub Releases</a></span><span class="meta-sep">·</span><span>Apache-2.0 Open Source</span>`;
    }
  }

  function renderDownloadPage(releases, latest, installer, sumInfo) {
    const root = document.getElementById('download-center-root');
    if (!root) return;

    if (!latest) {
      root.innerHTML = `
        <div class="panel">
          <span class="badge-pill badge-neutral">No Published Release Yet</span>
          <h2 style="margin-top:12px;">Official Windows Installer Builds Coming Soon</h2>
          <p style="margin-bottom:16px;">No stable release installer is currently published in GitHub Releases. You can inspect active development progress or build from source in the official repository.</p>
          <a class="btn btn-primary" href="${RELEASES_PAGE}" target="_blank" rel="noopener">View GitHub Releases</a>
        </div>`;
      return;
    }

    const INTERNAL_ASSETS = new Set([
      'word.zip', 'grid.zip', 'deck.zip', 'pdf.zip',
      'version.json', 'webview2loader.dll', 'index.html', 'opendesk-logo.png', 'favicon.ico'
    ]);
    const installerHash = installer ? sumInfo.hashes[installer.name] : null;
    const otherAssets = (latest.assets || []).filter((a) => (!installer || a.name !== installer.name) && !INTERNAL_ASSETS.has(a.name.toLowerCase()));
    const prevReleases = releases.filter((r) => r.id !== latest.id);

    root.innerHTML = `
      <div class="dl-hero-box">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <span class="badge-pill">${latest.prerelease ? 'Pre-release' : 'Latest Stable Release'}</span>
            <span class="badge-pill badge-neutral">${esc(latest.tag_name)}</span>
          </div>
          <h2 style="margin:0 0 10px;">Download OpenDesk for Windows</h2>
          <p style="margin:0 0 20px;color:var(--text-2);font-size:15px;">
            Official 64-bit Windows installer retrieved directly from GitHub Releases. Includes the native Win32 + WebView2 desktop host and SHA-256 verified offline Rust office engines.
          </p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            ${installer ? `
              <a class="btn btn-primary btn-lg" href="${esc(installer.browser_download_url)}" download="${esc(installer.name)}">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Download ${esc(installer.name)}
              </a>
            ` : `
              <div class="notice-box notice-warn">
                No Windows installer asset is attached to <strong>${esc(latest.tag_name)}</strong> yet. Check GitHub Releases for build status.
              </div>
            `}
            <a class="btn btn-lg" href="${esc(latest.html_url)}" target="_blank" rel="noopener">Release on GitHub</a>
          </div>
        </div>

        <div class="dl-specs">
          <div><div class="spec-lbl">Version</div><div class="spec-val">${esc(latest.tag_name)}</div></div>
          <div><div class="spec-lbl">Published</div><div class="spec-val">${fmtDate(latest.published_at)}</div></div>
          <div><div class="spec-lbl">Installer File</div><div class="spec-val">${installer ? esc(installer.name) : 'Unavailable'}</div></div>
          <div><div class="spec-lbl">File Size</div><div class="spec-val">${installer ? fmtBytes(installer.size) : '—'}</div></div>
          <div><div class="spec-lbl">Architecture</div><div class="spec-val">Windows x64 (64-bit)</div></div>
          <div><div class="spec-lbl">License</div><div class="spec-val">Apache-2.0 (Open Source)</div></div>
        </div>
      </div>

      <!-- SHA-256 Verification -->
      <div class="panel" style="margin-top:24px;">
        <h3 style="margin-bottom:6px;">SHA-256 Integrity Verification</h3>
        <p style="margin-bottom:14px;">Always verify the downloaded installer against the release checksum before running it on enterprise or personal workstations.</p>
        ${installerHash ? `
          <div class="spec-lbl" style="margin-bottom:6px;">SHA-256 (${esc(installer.name)})</div>
          <div class="code-block" style="margin-bottom:12px;">
            <code id="primary-sha256">${esc(installerHash)}</code>
            <button class="btn btn-sm" type="button" data-copy-target="primary-sha256">Copy</button>
          </div>
        ` : sumInfo.asset ? `
          <div class="notice-box" style="margin-bottom:12px;">
            Published checksums for <strong>${esc(latest.tag_name)}</strong> are included in
            <a href="${esc(sumInfo.asset.browser_download_url)}" download="${esc(sumInfo.asset.name)}"><strong>${esc(sumInfo.asset.name)}</strong></a>
            (${fmtBytes(sumInfo.asset.size)}). Download it alongside the installer to verify hashes locally.
          </div>
        ` : `
          <div class="notice-box" style="margin-bottom:12px;">
            Checksums file not attached to this release. Inspect <a href="${esc(latest.html_url)}" target="_blank" rel="noopener">release details on GitHub</a>.
          </div>
        `}
        <div class="spec-lbl" style="margin-bottom:6px;">Verify in Windows PowerShell</div>
        <div class="code-block">
          <code id="ps-verify-cmd">Get-FileHash "$env:USERPROFILE\\Downloads\\${esc(installer ? installer.name : 'OpenDesk-Setup.exe')}" -Algorithm SHA256</code>
          <button class="btn btn-sm" type="button" data-copy-target="ps-verify-cmd">Copy</button>
        </div>
      </div>

      <!-- Additional Packages for This Release -->
      ${otherAssets.length ? `
        <div style="margin-top:28px;">
          <h3 style="margin-bottom:12px;">All Release Packages (${esc(latest.tag_name)})</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Package</th><th>Format / Platform</th><th>Architecture</th><th>Size</th><th>Download</th></tr></thead>
              <tbody>
                ${otherAssets.map((a) => {
                  const info = classifyAsset(a.name);
                  return `<tr>
                    <td><code>${esc(a.name)}</code></td>
                    <td>${esc(info.label)}</td>
                    <td>${esc(info.arch)}</td>
                    <td>${fmtBytes(a.size)}</td>
                    <td><a class="btn btn-sm" href="${esc(a.browser_download_url)}" download="${esc(a.name)}">Download</a></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}

      <!-- Release Notes -->
      <div class="panel" style="margin-top:28px;">
        <h3 style="margin-bottom:10px;">Release Notes — ${esc(latest.name || latest.tag_name)}</h3>
        <div class="release-notes-body">${esc((latest.body || '').trim() || 'See full commit history and changelog on GitHub Releases.')}</div>
      </div>

      <!-- Previous Releases -->
      ${prevReleases.length ? `
        <div style="margin-top:28px;">
          <h3 style="margin-bottom:12px;">Previous Releases</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Version</th><th>Published</th><th>Windows Installer</th><th>Size</th><th>Notes</th></tr></thead>
              <tbody>
                ${prevReleases.map((r) => {
                  const inst = findWindowsInstaller(r.assets);
                  return `<tr>
                    <td><strong>${esc(r.tag_name)}</strong></td>
                    <td>${fmtDate(r.published_at)}</td>
                    <td>${inst ? `<a href="${esc(inst.browser_download_url)}" download="${esc(inst.name)}">${esc(inst.name)}</a>` : '<span style="color:var(--muted);">No Windows installer</span>'}</td>
                    <td>${inst ? fmtBytes(inst.size) : '—'}</td>
                    <td><a href="${esc(r.html_url)}" target="_blank" rel="noopener">View release</a></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}
    `;
  }

  function renderDownloadError(err) {
    const root = document.getElementById('download-center-root');
    if (root) {
      root.innerHTML = `
        <div class="panel">
          <span class="badge-pill badge-neutral">GitHub Releases Temporarily Unreachable</span>
          <h2 style="margin-top:12px;">Unable to Load Release Metadata Automatically</h2>
          <p style="margin-bottom:16px;">Could not retrieve live release data from GitHub (${esc(err.message)}). You can download the official signed installer directly from the GitHub Releases page, or retry below.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <a class="btn btn-primary" href="${RELEASES_PAGE}" target="_blank" rel="noopener">Open Official GitHub Releases</a>
            <button class="btn" type="button" id="btn-retry-releases">Retry Loading</button>
          </div>
        </div>`;
      document.getElementById('btn-retry-releases')?.addEventListener('click', init);
    }
    const heroMeta = document.getElementById('hero-release-meta');
    if (heroMeta) {
      heroMeta.innerHTML = `<span>Official Windows releases available on <a href="${RELEASES_PAGE}" target="_blank" rel="noopener">GitHub Releases</a></span><span class="meta-sep">·</span><span>Apache-2.0 Open Source</span>`;
    }
  }

  async function init() {
    try {
      const releases = await fetchReleases();
      const latest = releases.find((r) => !r.prerelease && findWindowsInstaller(r.assets))
        || releases.find((r) => !r.prerelease)
        || releases[0]
        || null;
      const installer = latest ? findWindowsInstaller(latest.assets) : null;
      updateHomeDownloadSlots(latest, installer);
      if (document.getElementById('download-center-root')) {
        const sumInfo = latest ? extractChecksums(latest) : { asset: null, hashes: {} };
        renderDownloadPage(releases, latest, installer, sumInfo);
      }
    } catch (err) {
      renderDownloadError(err);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
