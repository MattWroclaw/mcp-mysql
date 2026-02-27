import mysql from 'mysql2/promise';

export function listUsersTool(dbConfig) {
  return {
    name: 'listUsers',
    description: 'Fetch a list of users from myhr_laravel.users table',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Max number of users to return (default 20)' }
      }
    },
    run: async ({ limit = 20 } = {}) => {
      let conn;
      try {
        conn = await mysql.createConnection(dbConfig);
        const safeLimit = Math.max(1, Math.min(parseInt(limit) || 20, 1000));
        const [rows] = await conn.query(
          `SELECT id, name, surname, email FROM users LIMIT ${safeLimit}`
        );
        return rows;
      } catch (err) {
        console.error('listUsers error:', err.message);
        throw err;
      } finally {
        if (conn) await conn.end();
      }
    }
  };
}