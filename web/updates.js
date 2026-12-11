'use strict';

const medlexVersion = '1.9.16';
const releaseApi = 'https://api.github.com/repos/19192207757-max/medlex/releases?per_page=10';
const releaseBase = 'https://github.com/19192207757-max/medlex/releases/download/';

function compareVersions(left, right) {
  const a = left.split('.').map(Number);
  const b = right.split('.').map(Number);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

function bindUpdates() {
  const status = $('update-status');
  const button = $('check-update');
  const link = $('update-download');
  const edition = window.medlexSpecimenAtlas ? 'Medlex-Specimens.apk' : 'Medlex.apk';
  const versionLabel = '当前版本 ' + medlexVersion + '。';
  status.textContent = versionLabel;

  function showReleases(releases) {
    if (!Array.isArray(releases)) throw new Error('Invalid releases');
    const candidates = releases.filter(release => {
      if (!release || release.draft || release.prerelease || !/^v\d+\.\d+\.\d+$/.test(release.tag_name)) return false;
      const expected = releaseBase + release.tag_name + '/' + edition;
      return Array.isArray(release.assets) && release.assets.some(asset =>
        asset.name === edition && asset.browser_download_url === expected);
    });
    candidates.sort((a, b) => compareVersions(b.tag_name.slice(1), a.tag_name.slice(1)));
    const release = candidates[0];
    if (!release || compareVersions(release.tag_name.slice(1), medlexVersion) <= 0) {
      status.textContent = versionLabel + ' 暂无同版更新。';
      return;
    }
    status.textContent = versionLabel + ' 可更新到 ' + release.tag_name + '。';
    link.href = releaseBase + release.tag_name + '/' + edition;
    link.hidden = false;
  }

  function finish(releases) {
    try {
      showReleases(releases);
    } catch (error) {
      status.textContent = versionLabel + ' 检查失败，请联网后重试。';
    }
    button.disabled = false;
  }

  window.medlexReleaseResponse = encoded => {
    let releases;
    try {
      const bytes = Uint8Array.from(atob(encoded || ''), char => char.charCodeAt(0));
      releases = JSON.parse(new TextDecoder().decode(bytes));
    } catch (error) {
      releases = null;
    }
    finish(releases);
  };

  button.onclick = () => {
    button.disabled = true;
    link.hidden = true;
    status.textContent = '正在检查更新…';
    if (native && typeof native.checkForUpdates === 'function') {
      native.checkForUpdates();
      return;
    }
    fetch(releaseApi, { cache: 'no-store' }).then(response => {
      if (!response.ok) throw new Error('Release lookup failed');
      return response.json();
    }).then(finish).catch(() => finish(null));
  };
  link.onclick = event => {
    if (!native || typeof native.openUpdate !== 'function') return;
    event.preventDefault();
    native.openUpdate(link.href);
  };
}
