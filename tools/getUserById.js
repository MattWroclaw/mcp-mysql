import mysql from 'mysql2/promise';

export function getUserByIdTool(dbConfig) {
  return {
    name: 'getUserById',
    description: 'Fetch a single user by ID from myhr_laravel.users table',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'number', description: 'User ID' }
      },
      required: ['id']
    },
    run: async ({ id }) => {
      let conn;
      try {
        conn = await mysql.createConnection(dbConfig);
        const [rows] = await conn.execute(
          'SELECT id, name, surname, email FROM users WHERE id = ?',
          [Number(id)]
        );
        return rows.length > 0 ? rows[0] : { message: `User with id ${id} not found` };
      } catch (err) {
        console.error('getUserById error:', err.message);
        throw err;
      } finally {
        if (conn) await conn.end();
      }
    }
  };
}