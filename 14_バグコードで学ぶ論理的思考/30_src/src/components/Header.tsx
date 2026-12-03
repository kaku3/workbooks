import {Icon} from './Icon';

export function Header({onExportLog}:{onExportLog:()=>void}) {
  return <header className="header">
    <div className="header-title"><span className="app-mark"><Icon name="code"/></span><h1>ThinkLab</h1><span className="header-subtitle">from Buggy Code</span><span className="header-main-title">バグコードで学ぶ論理的思考</span></div>
    <button onClick={onExportLog} className="export-button"><Icon name="download"/>学習ログを書き出す</button>
  </header>;
}
