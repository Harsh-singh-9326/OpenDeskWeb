// OpenDesk Official Website — Live GitHub Releases & OS-Aware Download Engine
// Retrieves published releases & installer assets directly from Harsh-singh-9326/opendesk.
// Automatically suggests the right build for Windows, Android, or Linux visitors.
// Never invents versions, sizes, or checksums, and never links source code ZIPs as installers.
(function () {
  const REPO_OWNER = 'Harsh-singh-9326';
  const REPO_NAME = 'opendesk';
  const API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases?per_page=10`;
  const RELEASES_PAGE = `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases`;
  const CACHE_KEY = 'opendesk_gh_releases_v2';
  const CACHE_TTL_MS = 5 * 60 * 1000;

  const INTERNAL_ASSETS = new Set([
    'word.zip', 'grid.zip', 'deck.zip', 'pdf.zip',
    'version.json', 'webview2loader.dll', 'index.html', 'opendesk-logo.png', 'favicon.ico'
  ]);

  const PLATFORM_META = {
    windows: {
      id: 'windows',
      name: 'Windows',
      heading: 'Download OpenDesk for Windows',
      ctaPrefix: 'Download for Windows',
      arch: 'Windows x64 (64-bit)',
      requirements: 'Windows 10/11 64-bit',
      description: 'Official 64-bit Windows installer retrieved directly from GitHub Releases. Supports All-Users (shared ProgramData engines) and Just-For-Me installs, native Win32 + WebView2 windowing, and SHA-256 verified offline Rust engines.',
      verifyTitle: 'Verify in Windows PowerShell',
      verifyCmd: (name) => `Get-FileHash "$env:USERPROFILE\\Downloads\\${name}" -Algorithm SHA256`,
      installSteps: (name) => [
        `Download <code>${esc(name)}</code> above and optionally verify its SHA-256 checksum in PowerShell.`,
        'Run the installer and choose <strong>Install for all users</strong> (Program Files + shared <code>C:\\ProgramData\\OpenDesk\\modules</code>) or <strong>Install just for me</strong> (no Administrator required).',
        'Launch OpenDesk — on first startup, OpenDesk downloads and SHA-256 verifies its offline Rust office engines over HTTPS from GitHub Releases.'
      ]
    },
    android: {
      id: 'android',
      name: 'Android',
      heading: 'Download OpenDesk for Android',
      ctaPrefix: 'Download for Android',
      arch: 'Android ARM64 (aarch64)',
      requirements: 'Android 8.0+ (ARM64)',
      description: 'Official Android APK built with Tauri v2 and bundled offline office engines (Word, Excel, Presentation, and PDF) so you can view and edit documents directly on your phone or tablet without mandatory cloud sign-in.',
      verifyTitle: 'Verify SHA-256 Checksum (Termux / Linux / macOS)',
      verifyCmd: (name) => `sha256sum ~/Downloads/${name}`,
      installSteps: (name) => [
        `Tap <strong>Download ${esc(name)}</strong> above to save the APK to your Android device.`,
        'Open the downloaded APK from your browser Downloads or Files app.',
        'If prompted, allow <strong>Install unknown apps</strong> for your browser/Files app, then tap <strong>Install</strong>.'
      ]
    },
    linux: {
      id: 'linux',
      name: 'Linux',
      heading: 'Download OpenDesk for Linux',
      ctaPrefix: 'Download for Linux',
      arch: 'Linux amd64 (Debian / Ubuntu)',
      requirements: 'Ubuntu 22.04+ / Debian 12+ (amd64)',
      description: 'Official Debian/Ubuntu .deb package retrieved directly from GitHub Releases for local-first Linux desktop productivity.',
      verifyTitle: 'Verify in Linux Terminal',
      verifyCmd: (name) => `sha256sum ~/Downloads/${name}`,
      installSteps: (name) => [
        `Download <code>${esc(name)}</code> above and verify its SHA-256 checksum.`,
        `Install via terminal: <code>sudo apt install ./${esc(name)}</code>.`,
        'Launch OpenDesk from your desktop application menu or terminal.'
      ]
    }
  };

  function detectVisitorOS() {
    try {
      const qs = new URLSearchParams(window.location.search).get('os');
      if (qs && ['windows', 'android', 'linux'].includes(qs.toLowerCase())) {
        return { detected: qs.toLowerCase(), raw: qs.toLowerCase(), overridden: true };
      }
    } catch {}

    const ua = (navigator.userAgent || '').toLowerCase();
    const plat = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '').toLowerCase();

    if (/android/.test(ua) || /android/.test(plat)) return { detected: 'android', raw: 'android', overridden: false };
    if (/iphone|ipad|ipod/.test(ua)) return { detected: 'windows', raw: 'ios', overridden: false };
    if (/macintosh|mac os x|darwin/.test(ua) || /mac/.test(plat)) return { detected: 'windows', raw: 'macos', overridden: false };
    if (/win/.test(ua) || /win/.test(plat)) return { detected: 'windows', raw: 'windows', overridden: false };
    if (/linux|x11/.test(ua) || /linux/.test(plat)) return { detected: 'linux', raw: 'linux', overridden: false };
    return { detected: 'windows', raw: 'unknown', overridden: false };
  }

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
    return assets.find((a) => /opendesk.*setup.*\.exe$/i.test(a.name))
      || assets.find((a) => /setup.*\.exe$/i.test(a.name))
      || assets.find((a) => /\.msix$/i.test(a.name))
      || assets.find((a) => /\.exe$/i.test(a.name))
      || null;
  }

  function findAndroidInstaller(assets) {
    if (!Array.isArray(assets)) return null;
    return assets.find((a) => /opendesk.*\.apk$/i.test(a.name))
      || assets.find((a) => /\.apk$/i.test(a.name))
      || null;
  }

  function findLinuxInstaller(assets) {
    if (!Array.isArray(assets)) return null;
    return assets.find((a) => /\.deb$/i.test(a.name))
      || assets.find((a) => /\.appimage$/i.test(a.name))
      || null;
  }

  function findAssetForPlatform(assets, platform) {
    if (platform === 'android') return findAndroidInstaller(assets);
    if (platform === 'linux') return findLinuxInstaller(assets);
    return findWindowsInstaller(assets);
  }

  function classifyAsset(name) {
    const n = name.toLowerCase();
    if (n.includes('setup') && n.endsWith('.exe')) return { label: 'Windows 10/11 Installer (Recommended)', arch: 'x64 (64-bit)', os: 'Windows' };
    if (n.endsWith('.msix')) return { label: 'Windows MSIX Package', arch: 'x64 (64-bit)', os: 'Windows' };
    if (n.includes('portable') && n.endsWith('.zip')) return { label: 'Windows Portable Archive', arch: 'x64 (64-bit)', os: 'Windows' };
    if (n.endsWith('.exe')) return { label: 'Standalone Windows Executable', arch: 'x64 (64-bit)', os: 'Windows' };
    if (n.endsWith('.deb')) return { label: 'Debian / Ubuntu Package (.deb)', arch: 'amd64', os: 'Linux' };
    if (n.endsWith('.apk')) return { label: 'Android Package (.apk)', arch: 'ARM64 (aarch64)', os: 'Android' };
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

  function dlIconSvg() {
    return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
  }

  function updateHomeDownloadSlots(latest, osInfo) {
    const heroBtn = document.getElementById('hero-download-btn');
    const heroMeta = document.getElementById('hero-release-meta');
    const bandBtn = document.getElementById('band-download-btn');
    const bandVersion = document.getElementById('band-release-version');
    const bandSize = document.getElementById('band-release-size');
    const bandDate = document.getElementById('band-release-date');

    if (!latest) {
      if (heroMeta) {
        heroMeta.innerHTML = `<span>Official builds are published on <a href="${RELEASES_PAGE}" target="_blank" rel="noopener">GitHub Releases</a></span><span class="meta-sep">·</span><span>Apache-2.0 Open Source</span>`;
      }
      return;
    }

    const preferredPlatform = osInfo.detected;
    let activePlatform = preferredPlatform;
    let asset = findAssetForPlatform(latest.assets, preferredPlatform);
    if (!asset) {
      activePlatform = 'windows';
      asset = findWindowsInstaller(latest.assets);
    }
    const meta = PLATFORM_META[activePlatform] || PLATFORM_META.windows;

    if (asset) {
      if (heroBtn) {
        heroBtn.href = asset.browser_download_url;
        heroBtn.setAttribute('download', asset.name);
        heroBtn.innerHTML = `${dlIconSvg()} ${esc(meta.ctaPrefix)} (${esc(latest.tag_name)})`;
      }
      if (heroMeta) {
        const otherLinks = ['windows', 'android', 'linux']
          .filter((p) => p !== activePlatform)
          .map((p) => `<a href="download.html?os=${p}">${PLATFORM_META[p].name}</a>`)
          .join(' · ');
        const osNote = (osInfo.raw === 'macos' || osInfo.raw === 'ios')
          ? `<span>Showing Windows build · Other platforms: ${otherLinks}</span>`
          : `<span>Other platforms: ${otherLinks}</span>`;
        heroMeta.innerHTML = `<span>Latest release: <strong>${esc(latest.tag_name)}</strong></span><span class="meta-sep">·</span><span>${esc(asset.name)} (${fmtBytes(asset.size)})</span><span class="meta-sep">·</span><span>${esc(meta.requirements)}</span><span class="meta-sep">·</span>${osNote}`;
      }
      if (bandBtn) {
        bandBtn.href = asset.browser_download_url;
        bandBtn.setAttribute('download', asset.name);
        bandBtn.textContent = `Download ${asset.name} (${fmtBytes(asset.size)})`;
      }
      if (bandVersion) bandVersion.textContent = latest.tag_name;
      if (bandSize) bandSize.textContent = fmtBytes(asset.size);
      if (bandDate) bandDate.textContent = fmtDate(latest.published_at);
    }
  }

  function renderDownloadPage(releases, latest, sumInfo, osInfo, selectedPlatform) {
    const root = document.getElementById('download-center-root');
    if (!root) return;

    if (!latest) {
      root.innerHTML = `
        <div class="panel">
          <span class="badge-pill badge-neutral">No Published Release Yet</span>
          <h2 style="margin-top:12px;">Official Installer Builds Coming Soon</h2>
          <p style="margin-bottom:16px;">No stable release installer is currently published in GitHub Releases. You can inspect active development progress or build from source in the official repository.</p>
          <a class="btn btn-primary" href="${RELEASES_PAGE}" target="_blank" rel="noopener">View GitHub Releases</a>
        </div>`;
      return;
    }

    const platform = PLATFORM_META[selectedPlatform] ? selectedPlatform : osInfo.detected;
    const meta = PLATFORM_META[platform];
    const asset = findAssetForPlatform(latest.assets, platform);
    const assetHash = asset ? sumInfo.hashes[asset.name] : null;
    const otherAssets = (latest.assets || []).filter((a) => (!asset || a.name !== asset.name) && !INTERNAL_ASSETS.has(a.name.toLowerCase()));
    const prevReleases = releases.filter((r) => r.id !== latest.id);

    const tabsHtml = ['windows', 'android', 'linux'].map((pid) => {
      const pm = PLATFORM_META[pid];
      const hasAsset = Boolean(findAssetForPlatform(latest.assets, pid));
      const isDetected = osInfo.detected === pid && osInfo.raw !== 'macos' && osInfo.raw !== 'ios';
      return `<button type="button" class="platform-tab${pid === platform ? ' active' : ''}" data-select-os="${pid}" aria-pressed="${pid === platform}">
        <span>${esc(pm.name)}</span>
        ${isDetected ? '<span class="platform-detected-tag">Detected</span>' : (!hasAsset ? '<span class="platform-detected-tag">Building</span>' : '')}
      </button>`;
    }).join('');

    const unsupportedNotice = (osInfo.raw === 'macos' || osInfo.raw === 'ios')
      ? `<div class="notice-box" style="margin-bottom:16px;">You appear to be visiting from <strong>${osInfo.raw === 'macos' ? 'macOS' : 'iOS'}</strong>. Native Windows, Android, and Linux builds are currently published below — select any platform to download.</div>`
      : '';

    root.innerHTML = `
      ${unsupportedNotice}
      <div class="platform-tabs" role="tablist" aria-label="Select operating system">
        ${tabsHtml}
      </div>

      <div class="dl-hero-box">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <span class="badge-pill">${latest.prerelease ? 'Pre-release' : 'Latest Stable Release'}</span>
            <span class="badge-pill badge-neutral">${esc(latest.tag_name)}</span>
            ${osInfo.detected === platform && osInfo.raw !== 'macos' && osInfo.raw !== 'ios' ? '<span class="badge-pill badge-neutral">Recommended for your device</span>' : ''}
          </div>
          <h2 style="margin:0 0 10px;">${esc(meta.heading)}</h2>
          <p style="margin:0 0 20px;color:var(--text-2);font-size:15px;">${esc(meta.description)}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            ${asset ? `
              <a class="btn btn-primary btn-lg" id="dl-primary-link" href="${esc(asset.browser_download_url)}" download="${esc(asset.name)}">
                ${dlIconSvg()}
                Download ${esc(asset.name)}
              </a>
            ` : `
              <div class="notice-box notice-warn">
                The <strong>${esc(meta.name)}</strong> package is not attached to <strong>${esc(latest.tag_name)}</strong> yet (it may currently be building on GitHub Actions). Check <a href="${esc(latest.html_url)}" target="_blank" rel="noopener">GitHub Releases</a> or choose another platform above.
              </div>
            `}
            <a class="btn btn-lg" href="${esc(latest.html_url)}" target="_blank" rel="noopener">Release on GitHub</a>
          </div>
        </div>

        <div class="dl-specs">
          <div><div class="spec-lbl">Version</div><div class="spec-val">${esc(latest.tag_name)}</div></div>
          <div><div class="spec-lbl">Published</div><div class="spec-val">${fmtDate(latest.published_at)}</div></div>
          <div><div class="spec-lbl">Package File</div><div class="spec-val">${asset ? esc(asset.name) : 'Pending'}</div></div>
          <div><div class="spec-lbl">File Size</div><div class="spec-val">${asset ? fmtBytes(asset.size) : '—'}</div></div>
          <div><div class="spec-lbl">Architecture</div><div class="spec-val">${esc(meta.arch)}</div></div>
          <div><div class="spec-lbl">License</div><div class="spec-val">Apache-2.0 (Open Source)</div></div>
        </div>
      </div>

      <!-- Platform-Specific Quick Install & SHA-256 Verification -->
      <div class="grid-2" style="margin-top:24px;">
        <div class="panel">
          <h3 style="margin-bottom:6px;">SHA-256 Integrity Verification</h3>
          <p style="margin-bottom:14px;">Always verify the downloaded package against the release checksum before installing.</p>
          ${assetHash ? `
            <div class="spec-lbl" style="margin-bottom:6px;">SHA-256 (${esc(asset.name)})</div>
            <div class="code-block" style="margin-bottom:12px;">
              <code id="primary-sha256">${esc(assetHash)}</code>
              <button class="btn btn-sm" type="button" data-copy-target="primary-sha256">Copy</button>
            </div>
          ` : sumInfo.asset ? `
            <div class="notice-box" style="margin-bottom:12px;">
              Published checksums for <strong>${esc(latest.tag_name)}</strong> are included in
              <a href="${esc(sumInfo.asset.browser_download_url)}" download="${esc(sumInfo.asset.name)}"><strong>${esc(sumInfo.asset.name)}</strong></a>
              (${fmtBytes(sumInfo.asset.size)}).
            </div>
          ` : ''}
          <div class="spec-lbl" style="margin-bottom:6px;">${esc(meta.verifyTitle)}</div>
          <div class="code-block">
            <code id="ps-verify-cmd">${esc(meta.verifyCmd(asset ? asset.name : (platform === 'android' ? 'OpenDesk-Android.apk' : platform === 'linux' ? 'opendesk_4.0.1_amd64.deb' : 'OpenDesk-Setup.exe')))}</code>
            <button class="btn btn-sm" type="button" data-copy-target="ps-verify-cmd">Copy</button>
          </div>
        </div>

        <div class="panel">
          <h3 style="margin-bottom:6px;">How to Install on ${esc(meta.name)}</h3>
          <ol style="margin:12px 0 0;padding-left:20px;color:var(--text-2);font-size:14.5px;display:flex;flex-direction:column;gap:8px;">
            ${meta.installSteps(asset ? asset.name : (platform === 'android' ? 'OpenDesk-Android.apk' : platform === 'linux' ? 'opendesk_4.0.1_amd64.deb' : 'OpenDesk-Setup.exe')).map((s) => `<li>${s}</li>`).join('')}
          </ol>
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
              <thead><tr><th>Version</th><th>Published</th><th>Windows Installer</th><th>Android APK</th><th>Notes</th></tr></thead>
              <tbody>
                ${prevReleases.map((r) => {
                  const winInst = findWindowsInstaller(r.assets);
                  const apkInst = findAndroidInstaller(r.assets);
                  return `<tr>
                    <td><strong>${esc(r.tag_name)}</strong></td>
                    <td>${fmtDate(r.published_at)}</td>
                    <td>${winInst ? `<a href="${esc(winInst.browser_download_url)}" download="${esc(winInst.name)}">${esc(winInst.name)}</a> <span style="color:var(--muted);">(${fmtBytes(winInst.size)})</span>` : '<span style="color:var(--muted);">—</span>'}</td>
                    <td>${apkInst ? `<a href="${esc(apkInst.browser_download_url)}" download="${esc(apkInst.name)}">${esc(apkInst.name)}</a> <span style="color:var(--muted);">(${fmtBytes(apkInst.size)})</span>` : '<span style="color:var(--muted);">—</span>'}</td>
                    <td><a href="${esc(r.html_url)}" target="_blank" rel="noopener">View release</a></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}
    `;

    root.querySelectorAll('[data-select-os]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextOs = btn.getAttribute('data-select-os');
        renderDownloadPage(releases, latest, sumInfo, osInfo, nextOs);
      });
    });
  }

  function renderDownloadError(err) {
    const root = document.getElementById('download-center-root');
    if (root) {
      root.innerHTML = `
        <div class="panel">
          <span class="badge-pill badge-neutral">GitHub Releases Temporarily Unreachable</span>
          <h2 style="margin-top:12px;">Unable to Load Release Metadata Automatically</h2>
          <p style="margin-bottom:16px;">Could not retrieve live release data from GitHub (${esc(err.message)}). You can download official installers directly from the GitHub Releases page, or retry below.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <a class="btn btn-primary" href="${RELEASES_PAGE}" target="_blank" rel="noopener">Open Official GitHub Releases</a>
            <button class="btn" type="button" id="btn-retry-releases">Retry Loading</button>
          </div>
        </div>`;
      document.getElementById('btn-retry-releases')?.addEventListener('click', init);
    }
    const heroMeta = document.getElementById('hero-release-meta');
    if (heroMeta) {
      heroMeta.innerHTML = `<span>Official releases available on <a href="${RELEASES_PAGE}" target="_blank" rel="noopener">GitHub Releases</a></span><span class="meta-sep">·</span><span>Apache-2.0 Open Source</span>`;
    }
  }

  async function init() {
    const osInfo = detectVisitorOS();
    try {
      const releases = await fetchReleases();
      const latest = releases.find((r) => !r.prerelease && findWindowsInstaller(r.assets))
        || releases.find((r) => !r.prerelease)
        || releases[0]
        || null;
      updateHomeDownloadSlots(latest, osInfo);
      if (document.getElementById('download-center-root')) {
        const sumInfo = latest ? extractChecksums(latest) : { asset: null, hashes: {} };
        renderDownloadPage(releases, latest, sumInfo, osInfo, osInfo.detected);
      }
    } catch (err) {
      renderDownloadError(err);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
