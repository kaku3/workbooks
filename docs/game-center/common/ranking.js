export function createRanking(townURL, game) {
  let sdk;
  function connect() {
    sdk ??= import(new URL('scripts/cloud-save.js', townURL).href).catch(() => {
      sdk = undefined;
      return null;
    });
    return sdk;
  }

  return {
    async start(mode) {
      const cloud = await connect();
      return cloud?.openScoreRun(game, mode).catch(() => null);
    },
    async finish(run, mode, value, details, result) {
      const cloud = await connect();
      if (!cloud?.cloudEnabled) return;
      const url = new URL(townURL);
      url.searchParams.set('ranking', `${game}:${mode}:1`);
      let link = result.querySelector('[data-ranking-link]');
      if (!link) {
        link = document.createElement('a');
        link.dataset.rankingLink = '';
        link.textContent = 'ランキングを見る';
        result.append(link);
      }
      link.href = url.href;
      const ticket = await run;
      if (ticket) await cloud.finishScoreRun(ticket, value, details).catch(() => {});
    },
  };
}
