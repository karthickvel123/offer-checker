export type EvidenceRow<T> = {
  case_id: string;
  order_id: string;
  attempt_created_at: string;
  updated_at: string;
  evidence: T;
};
// Attempt time takes precedence over verification time: rechecking an older
// order must never replace a later checkout. IDs break equal timestamp ties.
export function latestEvidence<T>(rows: EvidenceRow<T>[]): Record<string, T> {
  const sorted = [...rows].sort(
    (a, b) =>
      Date.parse(b.attempt_created_at) - Date.parse(a.attempt_created_at) ||
      b.order_id.localeCompare(a.order_id) ||
      Number((b.evidence as any).paymentCreatedAt ?? 0) -
        Number((a.evidence as any).paymentCreatedAt ?? 0) ||
      Date.parse(b.updated_at) - Date.parse(a.updated_at),
  );
  const result: Record<string, T> = {};
  for (const row of sorted)
    if (!(row.case_id in result)) result[row.case_id] = row.evidence;
  return result;
}
