import {useState} from 'react';

export function ExecutionLog({output,onClear}:{output:string;onClear:()=>void}) {
  const [wrap,setWrap]=useState(true);
  return <div className="output-view">
    <div className="output-toolbar"><span>console.log と実行メッセージ</span><div>
      <button aria-pressed={wrap} onClick={()=>setWrap(value=>!value)}>折り返し</button>
      <button onClick={onClear} disabled={!output}>出力を消去</button>
    </div></div>
    {output?<pre className={`execution-log ${wrap?'wrap':''}`} tabIndex={0}>{output}</pre>:<p className="panel-empty">出力はありません。<code>console.log()</code> を使うとここで確認できます。</p>}
  </div>;
}
