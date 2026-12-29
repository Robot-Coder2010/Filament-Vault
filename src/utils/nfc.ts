import type { Spool, UidBinding } from '../types/filament';

export function normalizeRfidUids(...groups: Array<string | string[] | null | undefined>): string[] {
  const normalized = new Set<string>();
  for (const group of groups) {
    const values = Array.isArray(group) ? group : group ? [group] : [];
    for (const value of values) {
      const uid = value.trim().toUpperCase();
      if (uid) normalized.add(uid);
    }
  }
  return [...normalized];
}

export function getSpoolForUid(
  uid: string,
  spools: Spool[],
  bindings: UidBinding[],
): Spool | null {
  const normalizedUid = uid.trim().toUpperCase();
  if (!normalizedUid) return null;

  const spoolByUid = spools.find((spool) =>
    normalizeRfidUids(spool.rfidUid, spool.rfidUids).includes(normalizedUid),
  );
  if (spoolByUid) return spoolByUid;

  const binding = bindings.find((item) => item.uid.trim().toUpperCase() === normalizedUid);
  if (!binding) return null;

  return spools.find((spool) => spool.id === binding.spoolId) ?? null;
}
