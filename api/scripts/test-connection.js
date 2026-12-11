const db = require('../db');

async function checkConnection() {
  try {
    const [tables] = await db.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);
    
    console.log("--- 🟢 Connection Successful! ---");
    console.log("PostgreSQL tables:");
    
    tables.forEach(row => {
      console.log(`- ${row.table_name}`);
    });

  } catch (error) {
    console.error("--- 🔴 Connection Failed! ---");
    console.error("Error details:", error.message);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

checkConnection();
