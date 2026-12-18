export function jobElement(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

const jobNameSegmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('ja',{granularity:'word'}) : null;

export function jobNameElement(tag, name) {
  const element = jobElement(tag,undefined,'job-name');
  if (!jobNameSegmenter) {
    element.textContent = name;
    return element;
  }
  for (const {index,segment} of jobNameSegmenter.segment(name)) {
    if (index && !/^[・)）]/.test(segment) && !/^[の者士師員工]$/.test(segment) && !/[(（]/.test(name[index-1])) {
      element.append(document.createElement('wbr'));
    }
    element.append(segment);
  }
  return element;
}

export const jobNumber = job => `蔵書 No.${String(job.no).padStart(3,'0')}`;
export function jobStars(job) {
  const stars = jobElement('span','★'.repeat(job.rarity),'job-stars');
  stars.setAttribute('aria-label',`星${job.rarity}`);
  return stars;
}

function svgElement(tag, attributes) {
  const element = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attributes)) element.setAttribute(key,value);
  return element;
}

function jobRadar(job, {AXES,AVG,avgLabel}) {
  const svg = svgElement('svg',{viewBox:'0 0 300 218',class:'job-radar',role:'img',
    'aria-label':`${job.name}と${avgLabel}の比較。${AXES.map(axis=>`${axis.label} ${job.v[axis.key]}${axis.unit}`).join('、')}。`});
  const point = (i,r) => {
    const angle = i / AXES.length * Math.PI * 2 - Math.PI / 2;
    return [150 + Math.cos(angle)*r, 109 + Math.sin(angle)*r];
  };
  const points = radius => AXES.map((axis,i) => point(i,radius(axis)).join(',')).join(' ');
  for (const radius of [18,36,54,72]) svg.append(svgElement('polygon',{points:points(()=>radius),class:'job-radar-grid'}));
  AXES.forEach((axis,i) => {
    const [x,y] = point(i,72);
    svg.append(svgElement('line',{x1:150,y1:109,x2:x,y2:y,class:'job-radar-grid'}));
  });
  function plot(values,className) {
    const radius = axis => 72 * (axis.sqrt ? Math.sqrt(values[axis.key] / axis.max) : values[axis.key] / axis.max);
    svg.append(svgElement('polygon',{points:points(radius),class:className}));
  }
  plot(AVG,'job-radar-average');
  plot(job.v,'job-radar-values');
  AXES.forEach((axis,i) => {
    const [x,y] = point(i,i === 0 ? 98 : 105);
    const label = svgElement('text',{x,y,'text-anchor':'middle'});
    label.textContent = axis.label;
    const value = svgElement('tspan',{x,dy:14,class:'job-radar-label-value'});
    value.textContent = `${job.v[axis.key]}${axis.unit}`;
    label.append(value);
    svg.append(label);
  });
  const figure = jobElement('figure',undefined,'job-figure');
  const legend = jobElement('figcaption');
  legend.append(jobElement('span','この職業'),jobElement('span',avgLabel));
  figure.append(svg,legend);
  return figure;
}

function comparison(job, {AXES,AVG,avgLabel}) {
  const table = jobElement('table');
  const head = table.createTHead().insertRow();
  for (const label of ['項目','この職業',avgLabel]) {
    const th = jobElement('th',label); th.scope = 'col'; head.append(th);
  }
  const rows = table.createTBody();
  for (const axis of AXES) {
    const row = rows.insertRow();
    const th = jobElement('th',axis.label); th.scope = 'row'; row.append(th);
    row.insertCell().textContent = `${job.v[axis.key]}${axis.unit}`;
    row.insertCell().textContent = `${AVG[axis.key]}${axis.unit}`;
  }
  return table;
}

export function renderJobCard(job, copies, data, {back, related}) {
  const face = jobElement('article',undefined,'job-face');
  const meta = jobElement('div',undefined,'job-face-meta');
  meta.append(jobElement('span',jobNumber(job)),jobStars(job),jobElement('strong',`所持 ${copies}枚`));
  face.append(meta,jobNameElement('h3',job.name));
  if (!back) {
    const tags = jobElement('div',undefined,'job-tags');
    tags.append(jobElement('span',job.nature),jobElement('span',job.tag));
    face.append(jobElement('p',`(${job.officialName})`,'job-official-name'),tags,jobRadar(job,data),jobElement('p',job.one,'job-one'));
    return face;
  }
  const links = jobElement('div',undefined,'job-related');
  links.append(...job.related.map(related));
  face.append(jobElement('h4','特色'),jobElement('p',job.summary),comparison(job,data),
    jobElement('h4',data.workLabel),jobElement('p',job.work),jobElement('h4','関連する職業'),links);
  return face;
}

export function renderJobSources(data) {
  const {source,scope,methods,JOBS} = data;
  const links = jobElement('p',undefined,'job-source-links');
  for (const [label,href] of [['原表（e-Stat）',source.url],['原表（Excel）',source.xlsx],['利用規約',source.terms]]) {
    const link = jobElement('a',label); link.href = href; links.append(link);
  }
  const notes = jobElement('dl');
  for (const [key,label] of [['salary','推計年収'],['hours','月実労働時間'],['workers','一般労働者数'],['AVG',data.avgLabel],['work','仕事の紹介']]) {
    notes.append(jobElement('dt',label),jobElement('dd',methods[key]));
  }
  const probabilities = jobElement('ul',undefined,'job-probabilities');
  for (const job of JOBS) probabilities.append(jobElement('li',`${job.name}　★${job.rarity}　${job.drawPercent.toFixed(2)}%`));
  return [jobElement('p',`${data.edition}年版（2025年調査）。${source.credit}`),links,jobElement('p',scope),notes,
    jobElement('p','星は調査対象の人数の少なさを示します。収入・仕事の価値・難易度とは無関係です。カードの出現率は実社会の職業構成比とは異なります。レーダーは各項目を比較するもので、面積は評価を表しません。'),
    jobElement('h3','通常の拾い物の出現率'),probabilities];
}
