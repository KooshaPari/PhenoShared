import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { readFile } from 'node:fs/promises';
const ajv = new Ajv({strict:false, allErrors:true});
addFormats(ajv);
export const validators = {};
for (const name of ['WatchCreate','WatchPatch','Watch','WatchPage','Error','CaptureRequest','Capture','Wallet','WalletPage','WalletCreate','WalletPatch','RevealRequest','RevealedSecret','Operation','Preferences','PreferencesPatch','RetailerPage','Retailer','FollowRequest','RetailerOfferPage','Alert','AlertPage','OutboundRequest','OutboundRoute']) {
  const schema = JSON.parse(await readFile(new URL(`../../../specification/contracts/v1/${name}.schema.json`, import.meta.url)));
  validators[name] = ajv.compile(schema);
}

