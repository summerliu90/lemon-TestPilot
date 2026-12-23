export const routesBySkill = new Map([
  ['lemon-bug-analyser', 'bug_analysis'],
  ['lemon-testcase', 'testcase_gen'],
  ['lemon-test-data-engine', 'test_data'],
  ['lemon-test-report', 'test_report'],
]);

export function requestedSkill(data) {
  return data.skill || String(data.text || '').trim().match(/^\/(lemon-[\w-]+)(?:\s|$)/)?.[1];
}
