import {createApi} from '../server/api.mjs';
import {openBlobOrders} from '../server/blob-orders.mjs';

const sessionSecret=process.env.MA_SIGNING_SECRET;
const enabled=process.env.MA_LIVE_ORDERS==='1' && Boolean(process.env.BLOB_READ_WRITE_TOKEN&&sessionSecret&&process.env.ADMIN_PASSWORD);
export default createApi({
  mode:enabled?'live':'review',
  store:enabled?openBlobOrders(sessionSecret):null,
  sessionSecret,
  secureCookies:true,
  maxProofBytes:3*1024*1024
});
