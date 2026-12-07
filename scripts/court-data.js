'use strict';
require('dotenv').config();
const {createCourtDataClient} = require('../services/courtDataClient');
async function main() {
  const [command, cnr, ...extra] = process.argv.slice(2);
  const commands = {get:'getCase', refresh:'requestRefresh', status:'getRefreshStatus'};
  if (!Object.prototype.hasOwnProperty.call(commands,command) || !cnr || extra.length) {
    console.error('Usage: node scripts/court-data.js <get|refresh|status> <CNR>');
    process.exitCode = 1;
    return;
  }
  try {
    const result = await createCourtDataClient()[commands[command]](cnr);
    process.stdout.write(JSON.stringify(result,null,2)+'\n');
  } catch(err) {
    console.error((err.code || 'ERROR') + ': ' + err.message);
    process.exitCode = 1;
  }
}
if (require.main === module) main();
