const paths = {
  play: 'm7 4 14 8-14 8Z',
  check: 'm5 12 4 4L19 6',
  close: 'm6 6 12 12M6 18 18 6',
  code: 'm8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18',
  panel: 'M3 3h18v18H3ZM3 14h18',
  download: 'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
  help: 'M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 4v.1M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
  chevron: 'm9 5 7 7-7 7',
};

export function Icon({name}: {name: keyof typeof paths}) {
  return <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>;
}
