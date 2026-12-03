/** Display values without conflating undefined, null, false, zero or empty strings. */
export function formatValue(value: unknown, pretty = true): string {
  if(value===undefined)return 'undefined';
  if(typeof value==='bigint')return `${value}n`;
  if(typeof value==='number'&&!Number.isFinite(value))return String(value);
  const ancestors: object[]=[];
  try {
    return JSON.stringify(value,function(this:unknown,_key:string,item: unknown){
      if(typeof item==='bigint')return `${item}n`;
      if(item===undefined)return '[undefined]';
      if(typeof item==='object'&&item!==null){
        while(ancestors.length&&ancestors.at(-1)!==this)ancestors.pop();
        if(ancestors.includes(item))return '[Circular]';
        ancestors.push(item);
      }
      return item;
    },pretty?2:undefined)??String(value);
  } catch { return String(value); }
}
