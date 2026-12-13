// Hand-labelled clustering cases for the offline eval scorecard.
// Each case: requests (+ expectedBug ground truth), bugs, truth clusters.
export const CASES = [
  {
    name: 'invoice-timeout',
    requests: [
      { key: 'INVREQ-1', summary: 'Invoice generation timeout for large exports', description: 'Invoice PDF generation times out on large exports', org: 'Acme', area: 'billing', expectedBug: 'INV-1' },
      { key: 'INVREQ-2', summary: 'Generating an invoice times out when exporting', description: 'Invoice generation timeout export large customers', org: 'Globex', area: 'billing', expectedBug: 'INV-1' },
      { key: 'INVREQ-3', summary: 'Printer on floor 3 is jammed', description: 'office printer paper jam tray', org: 'Acme', area: 'facilities', expectedBug: null },
    ],
    bugs: [
      { key: 'INV-1', summary: 'Invoice generation timeout on large exports', description: 'PDF invoice generation timeout slow export queries', area: 'billing', assignee: 'sam', commenters: [] },
    ],
    truthClusters: [['INVREQ-1', 'INVREQ-2'], ['INVREQ-3']],
  },
  {
    name: 'auth-lockout',
    requests: [
      { key: 'AUTHREQ-1', summary: 'Account locked after password change', description: 'Users locked out account after changing password login fails', org: 'Acme', area: 'identity', expectedBug: 'AUTH-7' },
      { key: 'AUTHREQ-2', summary: 'Locked out, cannot login after password change', description: 'account locked login password change', org: 'Globex', area: 'identity', expectedBug: 'AUTH-7' },
      { key: 'AUTHREQ-3', summary: 'Password reset email not arriving', description: 'reset mail missing account recovery inbox', org: 'Acme', area: 'identity', expectedBug: 'AUTH-3' },
    ],
    bugs: [
      { key: 'AUTH-7', summary: 'Account locked after password change', description: 'login lockout password change policy', area: 'identity', assignee: 'kim', commenters: [] },
      { key: 'AUTH-3', summary: 'Password reset mail delayed in queue', description: 'reset email queue delay missing mail', area: 'identity', assignee: 'lee', commenters: [] },
    ],
    truthClusters: [['AUTHREQ-1', 'AUTHREQ-2'], ['AUTHREQ-3']],
  },
  {
    name: 'vague-and-weak',
    requests: [
      { key: 'VAGUE-1', summary: 'App feels laggy', description: 'everything feels laggy today in the app', org: 'Acme', area: 'general', expectedBug: null },
      { key: 'VAGUE-2', summary: 'Dashboard loads very slowly', description: 'dashboard slow loading charts lag', org: 'Globex', area: 'dashboard', expectedBug: 'PERF-1' },
    ],
    bugs: [
      { key: 'PERF-1', summary: 'Dashboard charts slow to load', description: 'dashboard charts loading performance slow queries', area: 'dashboard', assignee: 'sam', commenters: [] },
    ],
    truthClusters: [['VAGUE-1'], ['VAGUE-2']],
  },
  {
    name: 'stale-duplicates',
    requests: [
      { key: 'PAYREQ-1', summary: 'Payment page white screen on Safari', description: 'Safari payment page blank white screen checkout', org: 'Globex', area: 'checkout', expectedBug: 'PAY-9' },
      { key: 'PAYREQ-2', summary: 'White screen when paying on Safari browser', description: 'payment safari blank screen checkout page', org: 'Acme', area: 'checkout', expectedBug: 'PAY-9' },
      { key: 'EXPREQ-1', summary: 'Export CSV column order changed', description: 'csv export columns order spreadsheet layout', org: 'Acme', area: 'billing', expectedBug: 'EXP-2' },
    ],
    bugs: [
      { key: 'PAY-9', summary: 'Safari payment page blank white screen', description: 'checkout payment safari white screen browser', area: 'checkout', assignee: 'maya', commenters: [] },
      { key: 'EXP-2', summary: 'CSV export column order changed in release', description: 'csv export columns reordered spreadsheet', area: 'billing', assignee: 'lee', commenters: [] },
    ],
    truthClusters: [['PAYREQ-1', 'PAYREQ-2'], ['EXPREQ-1']],
  },
];
