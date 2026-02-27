import mysql from 'mysql2/promise';

export function createUserTool(dbConfig) {
  return {
    name: 'createUser',
    description: 'Create a new user in myhr_laravel.users table',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'User first name' },
        surname: { type: 'string', description: 'User surname' },
        email: { type: 'string', description: 'User email address' }
      },
      required: ['name', 'surname', 'email']
    },
    run: async ({ name, surname, email }) => {
      let conn;
      try {
        conn = await mysql.createConnection(dbConfig);
        const [result] = await conn.execute(
          'INSERT INTO users (name, surname, email) VALUES (?, ?, ?)',
          [name, surname, email]
        );
        return { id: result.insertId, name, surname, email };
      } catch (err) {
        console.error('createUser error:', err.message);
        throw err;
      } finally {
        if (conn) await conn.end();
      }
    }
  };
}