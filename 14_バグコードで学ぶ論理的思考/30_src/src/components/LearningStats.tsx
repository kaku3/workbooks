import type {ProblemLog} from '../types';
import {formatDuration} from '../utils/formatDuration';

export function LearningStats({log}:{log?:ProblemLog}) {
  return <div className="learning-stats" aria-label="学習記録">
    <span className={`learning-state ${log?.cleared?'is-cleared':''}`}>{log?.cleared?'クリア済み':'未クリア'}</span>
    <span>試行 <b>{log?.attempts??0}回</b></span>
    <span>ヒント <b>{log?.hintUsed?'使用':'未使用'}</b></span>
    {log?.cleared&&log.clearTime!==undefined&&<span>クリア時間 <b>{formatDuration(log.clearTime-log.startTime)}</b></span>}
  </div>;
}
