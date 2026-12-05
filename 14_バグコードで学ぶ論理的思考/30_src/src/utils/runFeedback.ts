export type FeedbackTone='neutral'|'success'|'failure'|'error'|'info';
interface RunFeedbackInput {
  hasRun: boolean;
  stale: boolean;
  executionError: string;
  results: readonly {passed:boolean;error?:string}[];
  needsConsoleReview: boolean;
}
interface RunFeedback {
  tone: FeedbackTone;
  outputTone: FeedbackTone;
  testStatus: string;
  outputStatus: string;
  title: string;
  detail: string;
}
export function getRunFeedback({hasRun,stale,executionError,results,needsConsoleReview}:RunFeedbackInput):RunFeedback {
  if(!hasRun)return {tone:'neutral',outputTone:'neutral',testStatus:'未実行',outputStatus:'未実行',title:'コードを実行して確かめましょう',detail:'「実行・テスト」で期待する結果と比べます。'};
  if(stale)return {tone:'neutral',outputTone:'neutral',testStatus:'未検証',outputStatus:'前回',title:'編集後は、まだ実行していません',detail:'下の内容は前回の結果です。「実行・テスト」で更新できます。'};
  if(executionError)return {tone:'error',outputTone:'error',testStatus:'実行不可',outputStatus:'エラー',title:'実行できませんでした',detail:'エラーの内容を確認し、コードを直して再実行してください。'};
  const runtimeErrors=results.filter(result=>result.error).length;
  if(runtimeErrors)return {tone:'error',outputTone:'error',testStatus:`エラー ${runtimeErrors}`,outputStatus:'エラー',title:`${runtimeErrors}件の実行時エラー`,detail:'失敗ケースのエラー内容と、出力タブの実行ログを確認してください。'};
  const failed=results.filter(result=>!result.passed).length;
  if(failed)return {tone:'failure',outputTone:'info',testStatus:`失敗 ${failed}`,outputStatus:'実行完了',title:`期待する結果と一致しないケースが${failed}件あります`,detail:'失敗ケースを選び、期待する値と実際の値を見比べましょう。'};
  if(results.length&&needsConsoleReview)return {tone:'info',outputTone:'info',testStatus:'出力要確認',outputStatus:'目視確認',title:'自動テスト成功・出力は要確認',detail:'console.logの出力一致は自動判定していません。ケース詳細で見比べましょう。'};
  if(results.length)return {tone:'success',outputTone:'info',testStatus:'成功',outputStatus:'実行完了',title:`全テスト成功！ ${results.length}/${results.length}`,detail:'期待する結果と一致しました。解説を読むか、次の問題へ進めます。'};
  return {tone:'neutral',outputTone:'info',testStatus:'結果なし',outputStatus:'実行完了',title:'テスト結果がありません',detail:'問題のテストケースと出力を確認してください。'};
}
