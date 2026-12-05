import {useState} from 'react';
import type {TestResult,TestCase} from '../types';
import {Icon} from './Icon';
import {ValueField} from './ValueField';
import {formatValue} from '../utils/formatValue';

interface Props { results:TestResult[]; testCases:TestCase[]; error:string; }

export function TestResults({results,testCases,error}:Props) {
  const firstFailure=results.findIndex(result=>!result.passed);
  const [selected,setSelected]=useState(firstFailure<0?0:firstFailure);
  const [onlyFailed,setOnlyFailed]=useState(false);
  const passed=results.filter(result=>result.passed).length;
  const rows=results.map((result,index)=>({result,index})).filter(({result})=>!onlyFailed||!result.passed)
    .sort((a,b)=>Number(a.result.passed)-Number(b.result.passed)||a.index-b.index);
  const active=rows.find(row=>row.index===selected)||rows[0];
  const activeCase=active?testCases[active.index]:undefined;
  const checksReturn=active?.result.expected!==null&&active?.result.expected!==undefined;
  const checksConsole=activeCase?.expectedConsoleOutput!==undefined;
  if(error)return <div className="panel-empty run-error" role="status"><strong>実行できませんでした</strong><pre>{error}</pre><p>コードを確認して、もう一度実行してください。</p></div>;
  if(!results.length)return <div className="panel-empty">「実行・テスト」で結果を確認できます。</div>;
  return <div className="test-results">
    <div className="test-summary" data-tone={passed===results.length?'success':'failure'}>
      <span role="status"><strong>{passed} / {results.length}</strong> 成功<span className="summary-detail">失敗 {results.length-passed}</span></span>
      <div className="test-filters" aria-label="テスト結果の絞り込み">
        <button aria-pressed={!onlyFailed} onClick={()=>setOnlyFailed(false)}>すべて</button>
        <button aria-pressed={onlyFailed} onClick={()=>setOnlyFailed(true)}>失敗のみ</button>
      </div>
    </div>
    <div className="test-inspector">
      <ul className="test-list" aria-label="テストケース">
        {rows.map(({result,index},rowIndex)=><li key={index}><button data-testcase={index} aria-pressed={active?.index===index} aria-controls="case-details"
          onClick={()=>setSelected(index)} onKeyDown={event=>{
            if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
            event.preventDefault();const next=rows[(rowIndex+(event.key==='ArrowDown'?1:rows.length-1))%rows.length];
            setSelected(next.index);document.querySelector<HTMLButtonElement>(`[data-testcase="${next.index}"]`)?.focus();
          }}>
          <span className={`case-state ${result.passed?'pass':'fail'}`}><Icon name={result.passed?'check':'close'}/>{result.passed?'PASS':'FAIL'}</span>
          <span className="case-number">Case {index+1}</span><span className="case-name">{testCases[index]?.description||`${typeof result.input==='string'?'実行':'引数'}: ${formatValue(result.input,false)}`}</span>
        </button></li>)}
        {!rows.length&&<li className="panel-empty">失敗したケースはありません。</li>}
      </ul>
      <section className="case-details" id="case-details" aria-label="選択したケースの詳細" tabIndex={0}>
        {active?<>
          <div className="case-detail-title"><strong>Case {active.index+1}</strong><span>{activeCase?.description||(checksReturn?'関数の戻り値を確認':checksConsole?'console.log の出力を確認':'エラーなく実行できるか確認')}</span></div>
          {active.result.error&&<div className="case-error"><strong>実行時エラー</strong><pre>{active.result.error}</pre></div>}
          <div className="test-values">
            <ValueField label={typeof active.result.input==='string'?'実行するコード':'入力（関数に渡す引数）'} value={active.result.input}/>
            {checksReturn?<ValueField label="期待する戻り値" value={active.result.expected}/>:checksConsole?<ConsoleField label="期待する出力" value={activeCase?.expectedConsoleOutput}/>:<div className="value-field"><span className="value-label">期待する結果</span><p>エラーなく実行できること</p></div>}
            {checksReturn?(active.result.error?<div className="value-field"><span className="value-label">実際の戻り値</span><p className="muted">エラーのため取得できません</p></div>:<ValueField label="実際の戻り値" value={active.result.actual}/>):checksConsole?<ConsoleField label="実際の出力" value={active.result.consoleOutput}/>:<div className="value-field"><span className="value-label">実際の結果</span><p>{active.result.error?'実行時エラー':'エラーなし'}</p></div>}
          </div>
          {checksConsole&&checksReturn&&<div className="console-comparison"><ConsoleField label="期待する出力" value={activeCase?.expectedConsoleOutput}/><ConsoleField label="実際の出力" value={active.result.consoleOutput}/></div>}
          {checksConsole&&<p className="case-check-note">{checksReturn?'PASS は戻り値の一致を示します。':'PASS はエラーなく実行できたことを示します。'}出力の一致は、期待する出力と見比べて確認してください。</p>}
        </>:<p className="panel-empty">ケースを選択すると詳細を確認できます。</p>}
      </section>
    </div>
  </div>;
}

function ConsoleField({label,value}:{label:string;value:string|undefined}) {
  return <div className="value-field console-value"><span className="value-label">{label}</span>{value?<pre>{value}</pre>:<p className="muted">出力なし</p>}</div>;
}
