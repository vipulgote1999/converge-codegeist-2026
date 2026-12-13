import Resolver from '@forge/resolver';

const resolver = new Resolver();

resolver.define('ping', () => ({ ok: true, app: 'baton' }));

export const handler = resolver.getDefinitions();
