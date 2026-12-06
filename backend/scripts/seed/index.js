// seed 入口：npm run seed（本機）、npm run seed:neon（正式環境）。
// 依序執行 base → tours → departures，後面的步驟會用到前面建立的資料（產品要有地區、梯次要有產品）。
// 每個步驟都可以重複執行。
//
// tours 會覆蓋和刪除產品資料，所以連到本機以外的資料庫時預設跳過；
// 確定要執行請加上 --allow-remote，例如 npm run seed:neon -- --allow-remote
require('dotenv').config();
const config = require('../../config');
const { dataSource } = require('../../db/data-source');
const base = require('./base');
const tours = require('./tours');
const departures = require('./departures');

const LOCAL_DB_HOSTS = ['localhost', '127.0.0.1', 'postgres'];

async function seed() {
  const dbHost = config.get('db.host');
  const isLocal = LOCAL_DB_HOSTS.includes(dbHost);
  const allowRemote = process.argv.includes('--allow-remote');
  console.log(`資料庫：${dbHost}`);

  await dataSource.initialize();
  try {
    console.log('\n[1/3] 基本資料');
    await base.run(dataSource);

    console.log('\n[2/3] 產品');
    if (isLocal || allowRemote) {
      await tours.run(dataSource);
    } else {
      console.log(
        '! 略過：資料庫不是本機，產品資料會被覆蓋或刪除。確定要執行請加上 --allow-remote',
      );
    }

    console.log('\n[3/3] 梯次');
    await departures.run(dataSource);
  } finally {
    await dataSource.destroy();
  }
  console.log('\nSeed 完成');
}

seed().catch((err) => {
  console.error('Seed 失敗', err);
  process.exit(1);
});
