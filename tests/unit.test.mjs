/**
 * Unit tests — walidacja schematów narzędzi MCP (bez bazy danych)
 * Uruchamianie: node --test tests/unit.test.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { listUsersTool } from '../tools/listUsers.js';
import { getUserByIdTool } from '../tools/getUserById.js';
import { createUserTool } from '../tools/createUser.js';

// Fake dbConfig — nie łączymy się z bazą w unit testach
const fakeDbConfig = { host: 'fake', user: 'fake', password: 'fake', database: 'fake' };

const tools = [
  listUsersTool(fakeDbConfig),
  getUserByIdTool(fakeDbConfig),
  createUserTool(fakeDbConfig)
];

describe('Tool schema validation', () => {

  it('should export exactly 3 tools', () => {
    assert.equal(tools.length, 3);
  });

  for (const tool of tools) {
    describe(`Tool: ${tool.name}`, () => {

      it('should have a non-empty name', () => {
        assert.ok(tool.name, 'name is required');
        assert.equal(typeof tool.name, 'string');
      });

      it('should have a non-empty description', () => {
        assert.ok(tool.description, 'description is required');
        assert.equal(typeof tool.description, 'string');
      });

      it('should have a valid inputSchema with type "object"', () => {
        assert.ok(tool.inputSchema, 'inputSchema is required');
        assert.equal(tool.inputSchema.type, 'object');
        assert.ok(tool.inputSchema.properties, 'properties must exist');
        assert.equal(typeof tool.inputSchema.properties, 'object');
      });

      it('should have a run function', () => {
        assert.equal(typeof tool.run, 'function');
      });

      it('should have properties with type defined', () => {
        for (const [key, prop] of Object.entries(tool.inputSchema.properties)) {
          assert.ok(prop.type, `Property "${key}" must have a type`);
          assert.ok(['string', 'number', 'boolean', 'object', 'array'].includes(prop.type),
            `Property "${key}" has invalid type: ${prop.type}`);
        }
      });
    });
  }

  describe('Tool: listUsers — schema details', () => {
    const tool = tools.find(t => t.name === 'listUsers');

    it('should have optional "limit" property of type number', () => {
      assert.ok(tool.inputSchema.properties.limit);
      assert.equal(tool.inputSchema.properties.limit.type, 'number');
    });

    it('should NOT have required fields', () => {
      assert.ok(!tool.inputSchema.required, 'listUsers should have no required fields');
    });
  });

  describe('Tool: getUserById — schema details', () => {
    const tool = tools.find(t => t.name === 'getUserById');

    it('should require "id" field', () => {
      assert.ok(tool.inputSchema.required);
      assert.ok(tool.inputSchema.required.includes('id'));
    });

    it('should have "id" property of type number', () => {
      assert.equal(tool.inputSchema.properties.id.type, 'number');
    });
  });

  describe('Tool: createUser — schema details', () => {
    const tool = tools.find(t => t.name === 'createUser');

    it('should require name, surname, email', () => {
      assert.deepEqual(tool.inputSchema.required.sort(), ['email', 'name', 'surname']);
    });

    it('should have all properties of type string', () => {
      for (const key of ['name', 'surname', 'email']) {
        assert.equal(tool.inputSchema.properties[key].type, 'string');
      }
    });
  });

  describe('Tool names are unique', () => {
    it('should have no duplicate tool names', () => {
      const names = tools.map(t => t.name);
      assert.equal(new Set(names).size, names.length, 'Duplicate tool names found');
    });
  });

  describe('Security: .env is gitignored', () => {
    it('.gitignore should contain .env', async () => {
      const { readFile } = await import('node:fs/promises');
      const gitignore = await readFile(new URL('../.gitignore', import.meta.url), 'utf8');
      assert.ok(gitignore.includes('.env'), '.env should be in .gitignore');
    });
  });
});
