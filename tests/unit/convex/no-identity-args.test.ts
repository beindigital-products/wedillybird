// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * Garde-fou SEC-001 : l'identité de l'appelant vient de `ctx.auth`
 * (`convex/lib/identity.ts`), jamais d'un argument.
 *
 * Une fonction PUBLIQUE (`query` / `mutation` / `action`) ne déclare donc aucun
 * argument nommé `userId`, `requesterId`, `adminId`, `ownerId`, `actorId`,
 * `reporterId` ou `callerId`. Un argument qui désigne une cible garde un nom
 * explicite (`targetUserId`, `newOwnerUserId`, `memberId`…).
 *
 * Exceptions admises :
 * - les ponts système, protégés par `webhookSecret` (le serveur Next y passe un
 *   identifiant de confiance tiré de la métadonnée Stripe) ;
 * - les aides de test `_e2e*`, qui ciblent un compte précis.
 * Les fonctions `internal*` ne sont pas concernées (jamais appelables du client).
 */
const IDENTITY_ARG_NAMES = new Set([
  'userId',
  'requesterId',
  'adminId',
  'ownerId',
  'actorId',
  'reporterId',
  'callerId',
]);
const PUBLIC_BUILDERS = new Set(['query', 'mutation', 'action']);

export interface Violation {
  fn: string;
  arg: string;
}

export function findIdentityArgViolations(source: string, fileName = 'x.ts'): Violation[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const found: Violation[] = [];
  sf.forEachChild((node) => {
    if (!ts.isVariableStatement(node)) return;
    if (!node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return;
    for (const decl of node.declarationList.declarations) {
      const init = decl.initializer;
      if (!init || !ts.isCallExpression(init)) continue;
      if (!PUBLIC_BUILDERS.has(init.expression.getText())) continue;
      const options = init.arguments[0];
      if (!options || !ts.isObjectLiteralExpression(options)) continue;
      const argsProp = options.properties.find(
        (p): p is ts.PropertyAssignment =>
          ts.isPropertyAssignment(p) && p.name.getText() === 'args',
      );
      if (!argsProp || !ts.isObjectLiteralExpression(argsProp.initializer)) continue;
      const names = argsProp.initializer.properties
        .filter(ts.isPropertyAssignment)
        .map((p) => p.name.getText());
      const fn = decl.name.getText();
      if (names.includes('webhookSecret') || fn.startsWith('_e2e')) continue;
      for (const name of names) {
        if (IDENTITY_ARG_NAMES.has(name)) found.push({ fn, arg: name });
      }
    }
  });
  return found;
}

describe('convex — aucun argument d’identité sur les fonctions publiques', () => {
  const dir = join(process.cwd(), 'convex');
  const files = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'));

  it('le scan trouve bien des fonctions Convex', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it.each(files)('%s', (file) => {
    const violations = findIdentityArgViolations(readFileSync(join(dir, file), 'utf8'), file);
    expect(violations).toEqual([]);
  });

  it('détecte un argument d’identité réintroduit', () => {
    const bad = `export const f = mutation({ args: { requesterId: v.id('users'), eventId: v.id('events') }, handler: async () => null });`;
    expect(findIdentityArgViolations(bad)).toEqual([{ fn: 'f', arg: 'requesterId' }]);
  });

  it('tolère une cible nommée, un pont webhook et une fonction interne', () => {
    const ok = `
      export const a = mutation({ args: { targetUserId: v.id('users') }, handler: async () => null });
      export const b = mutation({ args: { webhookSecret: v.string(), requesterId: v.id('users') }, handler: async () => null });
      export const c = internalMutation({ args: { userId: v.id('users') }, handler: async () => null });
    `;
    expect(findIdentityArgViolations(ok)).toEqual([]);
  });
});
