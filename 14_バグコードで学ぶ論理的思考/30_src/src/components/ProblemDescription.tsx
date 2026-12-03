import {useState} from 'react';
import type {Problem} from '../types';
import {Tabs} from './Tabs';
import {ValueField} from './ValueField';

export function ProblemDescription({problem}:{problem:Problem}) {
  const [tab,setTab]=useState<'description'|'testcases'>('description');
  return <div className="problem-details-tabbed">
    <Tabs id="problem" label="問題の情報" items={[{value:'description',label:'問題'},{value:'testcases',label:'テストケース'}]} value={tab} onChange={setTab}/>
    <div className="problem-tab-content" role="tabpanel" id="problem-panel-description" aria-labelledby="problem-tab-description" hidden={tab!=='description'} tabIndex={0}>
      <div className="document-kicker">PROBLEM</div><h3 className="document-title">{problem.title}</h3><div className="description-text">{problem.description}</div>
    </div>
    <div className="problem-tab-content" role="tabpanel" id="problem-panel-testcases" aria-labelledby="problem-tab-testcases" hidden={tab!=='testcases'} tabIndex={0}>
      {problem.testCases.map((item,index)=><section className="test-case-item" key={index}>
        <h3>Case {index+1}</h3>{item.description&&<p>{item.description}</p>}
        <ValueField label={typeof item.input==='string'?'実行するコード':'入力（関数に渡す引数）'} value={item.input}/>
        {item.expectedOutput!==null&&item.expectedOutput!==undefined&&<ValueField label="期待する戻り値" value={item.expectedOutput}/>}
        {item.expectedConsoleOutput!==undefined&&<div className="value-field"><span className="value-label">期待する出力</span><pre>{item.expectedConsoleOutput||'出力なし'}</pre></div>}
        {item.expectedOutput==null&&item.expectedConsoleOutput===undefined&&<div className="value-field"><span className="value-label">期待する結果</span><p>エラーなく実行できること</p></div>}
      </section>)}
    </div>
  </div>;
}
