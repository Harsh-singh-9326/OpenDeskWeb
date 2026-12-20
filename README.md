# OpenDesk Official Website (`OpenDeskWeb`)

Official enterprise product website for **OpenDesk**, the open-source desktop office suite ([Harsh-singh-9326/opendesk](https://github.com/Harsh-singh-9326/opendesk)).

## Pages & Features
- **Home (`index.html`)** — Product overview, real high-DPI desktop application screenshots (Light & Dark UI switcher), verified module showcases (Word, Excel, Presentation, PDF Studio, Browse PC & Extensions), live GitHub Release download CTA, and community links.
- **Features (`features.html`)** — Detailed breakdown of all verified desktop modules, Extensions Marketplace & Developer SDK, desktop integration, and supported file formats table.
- **Download Center (`download.html`)** — Live GitHub Releases API integration retrieving the latest stable release, direct Windows installer asset (`OpenDesk-Setup.exe`), file sizes, alternative packages, release notes, SHA-256 checksums, PowerShell verification commands, system requirements, and previous releases.
- **Community & Contribute (`community.html`)** — Development setup, real GitHub Issue links for bug reports and feature requests, pull request guidelines, and Code of Conduct.
- **Security & Trust (`security.html`)** — Local-first security architecture, transparent code-signing disclosure, SHA-256 verification steps, and direct links to `LICENSE`, `SECURITY.md`, `PRIVACY.md`, `CODE_SIGNING_POLICY.md`, and `THIRD_PARTY_LICENSES.md`.
- **About (`about.html`)** — Mission, native Win32 + WebView2 + Rust architecture, and transparent roadmap.

## Local Preview
```bash
python3 -m http.server 8090
```
Then open `http://127.0.0.1:8090/`.

## Deployment
Includes `.github/workflows/pages.yml` for automatic deployment to **GitHub Pages** on pushes to `main`.

## License
Apache License 2.0
