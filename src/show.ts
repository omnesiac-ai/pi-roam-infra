import type { StackPlan } from 'alchemy/Alchemist';

export function showPlan(diff: StackPlan<unknown>) {
  for (const r of diff.resources) {
    const policy = diff.native.resources[r.fqn]?.resource.RemovalPolicy;
    console.log(
      `${r.action} ${r.logicalId} (${r.resourceType})${policy === 'protect' ? ' [protected]' : ''}`,
    );
  }
}
