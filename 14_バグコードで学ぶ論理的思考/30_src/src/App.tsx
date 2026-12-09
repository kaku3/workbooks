import { useState, useEffect, useRef } from 'react';
import Markdown from 'react-markdown';
import {Tabs} from './components/Tabs';
import {Icon} from './components/Icon';
import {getRunFeedback} from './utils/runFeedback';
import {rewardTownCoin} from './utils/townCoins';

// Types
import type { Level } from './types';

// Hooks
import { useProblems } from './hooks/useProblems';
import { useLearningLog } from './hooks/useLearningLog';
import { useCodeRunner } from './hooks/useCodeRunner';

// Components
import { Header } from './components/Header';
import { ProblemSelector } from './components/ProblemSelector';
import { ProblemDescription } from './components/ProblemDescription';
import { CodeEditor } from './components/CodeEditor';
import { TestResults } from './components/TestResults';
import { ExecutionLog } from './components/ExecutionLog';
import { LearningStats } from './components/LearningStats';
import { SplashScreen } from './components/SplashScreen';
import { HowToPlay } from './components/HowToPlay';
import { useHowToPlay } from './hooks/useHowToPlay';

function App() {
  // カスタムフック
  const { problems, loading } = useProblems();
  const { learningLog, initProblemLog, updateLog, exportLog } = useLearningLog();
  const { output, results, syntaxHint, executionError, runCode, resetResults, clearOutput } = useCodeRunner();
  const { isOpen: isHowToPlayOpen, open: openHowToPlay, close: closeHowToPlay } = useHowToPlay();

  // ローカルステート
  const [currentProblemIndex, setCurrentProblemIndex] = useState(0);
  const [showSplash, setShowSplash] = useState(true);
  const [code, setCode] = useState<string|null>(null);
  const [selectedLevel, setSelectedLevel] = useState<Level>('beginner');
  const [activeCodeTab, setActiveCodeTab] = useState<'code' | 'hint' | 'explanation'>('code');
  const [screenWidth, setScreenWidth] = useState(window.innerWidth);
  const [panelOpen,setPanelOpen]=useState(true);
  const [panelTab,setPanelTab]=useState<'tests'|'output'>('tests');
  const [runRevision,setRunRevision]=useState(0);
  const [lastRun,setLastRun]=useState<{problemId:string;code:string}|null>(null);
  const initialized=useRef(false);
  const initialCoinClaims=useRef(false);
  const isLoadingExiting=!loading&&showSplash&&problems.length>0;
  useEffect(()=>{
    if(initialCoinClaims.current)return;initialCoinClaims.current=true;
    for(const log of Object.values(learningLog))if(log.cleared)rewardTownCoin(log.problemId);
  },[learningLog]);

  // 画面幅の監視
  useEffect(() => {
    const handleResize = () => {
      setScreenWidth(window.innerWidth);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ローディング終了時のフェードアウトアニメーション
  useEffect(() => {
    if (!loading && showSplash && problems.length > 0) {
      const timer = setTimeout(() => {
        setShowSplash(false);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [loading, showSplash, problems.length]);

  // 初期表示で最初の問題を自動実行
  useEffect(() => {
    if (problems.length > 0 && !initialized.current) {
      initialized.current=true;
      setTimeout(() => {
        document.querySelector<HTMLButtonElement>('[data-run-button]')?.click();
      }, 100);
    }
  }, [problems]);

  // コード実行ハンドラー
  const handleRun = () => {
    const problem = problems[currentProblemIndex];
    if (!problem) return;
    setLastRun({problemId:problem.id,code:code??problem.initialCode});

    // 学習ログを更新（試行回数カウント）
    const currentLog = learningLog[problem.id] || {
      problemId: problem.id,
      attempts: 0,
      hintUsed: false,
      cleared: false,
      startTime: Date.now(),
      lastAttemptTime: Date.now()
    };

    const updatedLog = {
      ...currentLog,
      attempts: currentLog.attempts + 1,
      lastAttemptTime: Date.now()
    };

    setPanelOpen(true);setPanelTab('tests');setRunRevision(value=>value+1);
    // コード実行
    const testResults=runCode(code??problem.initialCode, problem, () => {
      // 全テストクリア時のコールバック
      updatedLog.cleared = true;
      if (!currentLog.cleared) {
        updatedLog.clearTime = Date.now();
        setActiveCodeTab('explanation'); // 初クリア時は解説タブを自動表示
      }
    });

    // 学習ログを更新
    if(code!==null&&code!==problem.initialCode&&testResults.length===problem.testCases.length&&testResults.length>0&&testResults.every(result=>result.passed)){
      rewardTownCoin(problem.id);
    }
    updateLog(problem.id, updatedLog);
  };

  // 問題選択ハンドラー
  const handleSelectProblem = (index: number) => {
    setCurrentProblemIndex(index);
    setCode(problems[index].initialCode);
    resetResults();
    setLastRun(null);
    setActiveCodeTab('code');
    initProblemLog(problems[index].id);

    // 問題のレベルに合わせてアコーディオンを更新
    const problemLevel = problems[index].level;
    if (problemLevel !== selectedLevel) {
      setSelectedLevel(problemLevel);
    }

    setTimeout(() => {
      document.querySelector<HTMLButtonElement>('[data-run-button]')?.click();
    }, 50);
  };

  // 難易度選択ハンドラー
  const handleSelectLevel = (level: Level) => {
    setSelectedLevel(level);

    const levelProblems = problems.filter(p => p.level === level);
    const firstUnclearedProblem = levelProblems.find(p => !learningLog[p.id]?.cleared);
    const targetProblem = firstUnclearedProblem || levelProblems[0];

    if (targetProblem) {
      const globalIdx = problems.indexOf(targetProblem);
      handleSelectProblem(globalIdx);
    }
  };

  // 次の問題へ
  const goToNextProblem = () => {
    if (currentProblemIndex < problems.length - 1) {
      handleSelectProblem(currentProblemIndex + 1);
    }
  };

  const currentProblem = problems[currentProblemIndex];
  const stale=Boolean(lastRun&&(lastRun.problemId!==currentProblem?.id||lastRun.code!==(code??currentProblem?.initialCode)));
  const feedback=getRunFeedback({hasRun:lastRun!==null,stale,executionError,results});
  const allTestsPassed = !stale&&!executionError&&results.length > 0 && results.every(r => r.passed);

  // タブ切り替えハンドラー（ヒント使用を記録）
  const handleTabChange = (tab: 'code' | 'hint' | 'explanation') => {
    setActiveCodeTab(tab);
    if (tab === 'hint' && currentProblem) {
      const currentLog = learningLog[currentProblem.id];
      if (currentLog && !currentLog.hintUsed) {
        updateLog(currentProblem.id, { hintUsed: true });
      }
    }
  };

  // 画面幅チェック（これだけは早期return）
  if (screenWidth < 1280) return <SplashScreen message="" />;

  // 問題が読み込まれていない場合はスプラッシュのみ表示
  if (!currentProblem) {
    return <SplashScreen message="Loading..." />;
  }

  return <>
    <div className="app-container">
      <Header onExportLog={exportLog}/>
      <main className="main-content">
        <aside className="sidebar-pane" aria-label="問題一覧">
          <div className="sidebar-heading">EXPLORER / 問題一覧</div>
          <ProblemSelector problems={problems} currentProblemIndex={currentProblemIndex} selectedLevel={selectedLevel} learningLog={learningLog} onSelectLevel={handleSelectLevel} onSelectProblem={handleSelectProblem}/>
          <button className="how-to-play-button" onClick={openHowToPlay}><Icon name="help"/>プレイ方法</button>
        </aside>
        <div className="center-pane">
          <div className="center-header">
            <h2 className="problem-header">{currentProblem.title}</h2>
            <div className="header-buttons">
              <button className="panel-toggle" onClick={()=>setPanelOpen(value=>!value)} aria-label={panelOpen?'検証パネルを閉じる':'検証パネルを開く'} title={panelOpen?'検証パネルを閉じる':'検証パネルを開く'} aria-expanded={panelOpen} aria-controls="verification-content"><Icon name="panel"/></button>
              {allTestsPassed&&currentProblemIndex<problems.length-1&&<button onClick={goToNextProblem} className="next-button">次の問題へ</button>}
              <button onClick={handleRun} data-run-button className="run-button"><Icon name="play"/>実行・テスト</button>
            </div>
          </div>
          <div className="center-split">
            <section className="center-left" aria-label="問題の内容"><ProblemDescription problem={currentProblem}/></section>
            <section className="center-right" aria-label="コードの編集">
              <div className="code-editor-wrapper">
                <Tabs id="editor" label="コードと解説" items={[{value:'code',label:'コード'},{value:'hint',label:'ヒント'},{value:'explanation',label:'解説'}]} value={activeCodeTab} onChange={handleTabChange}/>
                <div className="code-tab-content" role="tabpanel" id="editor-panel-code" aria-labelledby="editor-tab-code" hidden={activeCodeTab!=='code'}><CodeEditor value={code??currentProblem.initialCode} onChange={setCode}/></div>
                <div className="hint-content" role="tabpanel" id="editor-panel-hint" aria-labelledby="editor-tab-hint" hidden={activeCodeTab!=='hint'} tabIndex={0}>
                  <strong>ヒント</strong><p>{currentProblem.hint}</p>
                  {syntaxHint&&<div className="syntax-hint-detail"><strong>構文の確認</strong><pre className="syntax-hint-code">{syntaxHint}</pre></div>}
                </div>
                <div className="explanation-content" role="tabpanel" id="editor-panel-explanation" aria-labelledby="editor-tab-explanation" hidden={activeCodeTab!=='explanation'} tabIndex={0}><strong>解説</strong><div className="explanation-body"><Markdown>{currentProblem.explanation}</Markdown></div></div>
              </div>
            </section>
          </div>
          <section className={`results-panel ${panelOpen?'':'collapsed'}`} aria-label="検証パネル">
            <div className="panel-toolbar">
              <Tabs id="verification" label="検証内容" items={[{value:'tests',label:`テスト${results.length?` ${results.filter(result=>result.passed).length}/${results.length}`:''}`,tone:feedback.tone,status:feedback.testStatus},{value:'output',label:'出力',tone:feedback.outputTone,status:feedback.outputStatus}]} value={panelTab} onChange={tab=>{setPanelTab(tab);setPanelOpen(true);}}/>
              <div className="run-outcome" data-tone={feedback.tone} role="status" aria-atomic="true" key={runRevision} title={`${feedback.title}。${feedback.detail}`}>
                <Icon name={feedback.tone==='success'?'check':feedback.tone==='failure'||feedback.tone==='error'?'close':'help'}/><strong>{feedback.title}</strong><span>{feedback.detail}</span>
              </div>
              <button className="panel-close" onClick={()=>setPanelOpen(value=>!value)} title={panelOpen?'パネルを閉じる':'パネルを開く'} aria-label={panelOpen?'パネルを閉じる':'パネルを開く'} aria-expanded={panelOpen}><Icon name={panelOpen?'close':'panel'}/></button>
            </div>
            <div className="panel-content" id="verification-content" hidden={!panelOpen}>
              <div className="panel-content verification-tab-panel" role="tabpanel" id="verification-panel-tests" aria-labelledby="verification-tab-tests" hidden={panelTab!=='tests'}>
                <TestResults key={`${currentProblem.id}:${runRevision}`} results={results} testCases={currentProblem.testCases} error={executionError}/>
              </div>
              <div className="panel-content verification-tab-panel" role="tabpanel" id="verification-panel-output" aria-labelledby="verification-tab-output" hidden={panelTab!=='output'}><ExecutionLog output={output} onClear={clearOutput}/></div>
            </div>
          </section>
        </div>
      </main>
      <footer className="status-bar"><LearningStats log={learningLog[currentProblem.id]}/><a className="town-link" href="https://kaku3.github.io/workbooks/town/?from=think-lab-from-buggy-code">WORKBOOKS TOWN ↗</a></footer>
      <HowToPlay isOpen={isHowToPlayOpen} onClose={closeHowToPlay}/>
    </div>
    {(loading||showSplash)&&<SplashScreen message="Loading..." isExiting={isLoadingExiting}/>}
  </>;
}

export default App;
