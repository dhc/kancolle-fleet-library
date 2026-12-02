export function questPeriod(primary, secondary) {
  const fromCode = code => /^[A-G][dwmqy]\d+$/.test(code ?? '') ? ({ d: 'daily', w: 'weekly', m: 'monthly', q: 'quarterly', y: 'yearly' })[code[1]] : 'unknown';
  const a = fromCode(primary?.code);
  const b = fromCode(secondary?.code);
  if (primary && secondary && a !== b) return 'unknown';
  return primary ? a : b;
}
export function expeditionClass(mission) {
  const explicitCombat = /交戦遠征/.test(mission.api_details ?? '');
  const explicitMonthly = /月一回実施可能/.test(mission.api_details ?? '');
  return {
    combat: [1, 2].includes(mission.api_damage_type) && explicitCombat ? 'combat' : mission.api_damage_type === 0 && !explicitCombat ? 'normal' : 'unknown',
    cycle: mission.api_reset_type === 1 && explicitMonthly ? 'monthly' : mission.api_reset_type === 0 && !explicitMonthly ? 'regular' : 'unknown',
  };
}
